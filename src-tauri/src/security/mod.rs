//! Window and webview protections: browser features off, and later screen
//! capture protection, clipboard and locking (docs/04-armazenamento-e-seguranca.md).

pub mod clipboard;

use tauri::{App, AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

// Crashpad is WebView2's (Windows); the tests run everywhere.
#[cfg(any(windows, test))]
pub mod crash_dumps;

/// Process-wide protections, applied once at startup before any window.
pub fn harden_process() {
    #[cfg(windows)]
    {
        windows_error_reporting::exclude_this_app();
        block_webview_crash_dumps();
    }
}

/// Last step before the process ends: remove any dump that got through.
pub fn on_exit() {
    #[cfg(windows)]
    if let Some(dir) = webview_crashpad_dir() {
        let _ = crash_dumps::clean(&dir);
    }
}

/// WebView2 keeps its data in `%LOCALAPPDATA%\<identifier>` (Tauri default).
#[cfg(windows)]
fn webview_crashpad_dir() -> Option<std::path::PathBuf> {
    let local = std::env::var_os("LOCALAPPDATA")?;
    Some(crash_dumps::crashpad_dir(
        &std::path::Path::new(&local).join("com.donote.desktop"),
    ))
}

/// Z6: fail closed. If dumps cannot be blocked, the app does not open.
#[cfg(windows)]
fn block_webview_crash_dumps() {
    let Some(dir) = webview_crashpad_dir() else {
        panic!("LOCALAPPDATA is not set; cannot protect crash dumps");
    };
    // Another DoNote window may already be running with the block in place;
    // its browser holds files in the folder, so only clean in that case.
    if !crash_dumps::is_blocked(&dir) {
        crash_dumps::block(&dir).expect("could not block WebView2 crash dumps");
    }
    let _ = crash_dumps::clean(&dir);
    assert!(
        crash_dumps::is_blocked(&dir),
        "WebView2 crash dumps are not blocked"
    );
}

#[cfg(windows)]
mod windows_error_reporting {
    use windows::Win32::System::ErrorReporting::WerAddExcludedApplication;
    use windows_core::HSTRING;

    /// Z6: Windows Error Reporting must not collect crash reports (which can
    /// carry memory) for DoNote. Per-user list in HKCU; no administrator
    /// rights needed. The list entry holds only the program name.
    pub fn exclude_this_app() {
        let Some(name) = std::env::current_exe()
            .ok()
            .and_then(|p| p.file_name().map(|n| n.to_string_lossy().into_owned()))
        else {
            return;
        };
        // SAFETY: plain Win32 call with a valid, NUL-terminated wide string.
        // Failure is not fatal: the WebView2 flags and the canary still apply,
        // and it is reported by the canary's registry check.
        let _ = unsafe { WerAddExcludedApplication(&HSTRING::from(name), false) };
    }
}

/// The start of every window the app opens besides the main one: title always
/// "DoNote" (rule 6), anonymous (Z2, Z15) and with the main window's browser
/// switches (rule 2: no SmartScreen, crash reports or background traffic).
/// WebView2 also refuses a second window whose switches differ from the first
/// one's. Call `harden_webview` on the window it builds.
pub fn window_builder<'a>(
    app: &'a AppHandle,
    label: &str,
    url: WebviewUrl,
) -> Option<WebviewWindowBuilder<'a, tauri::Wry, AppHandle>> {
    let main = main_window_config(app.config())?;
    let mut builder = WebviewWindowBuilder::new(app, label, url)
        .title("DoNote")
        .incognito(true)
        .zoom_hotkeys_enabled(main.zoom_hotkeys_enabled);
    if let Some(args) = &main.additional_browser_args {
        builder = builder.additional_browser_args(args);
    }
    Some(builder)
}

fn main_window_config(config: &tauri::Config) -> Option<&tauri::utils::config::WindowConfig> {
    config
        .app
        .windows
        .iter()
        .find(|w| w.label == crate::MAIN_WINDOW)
}

/// Applies the native webview settings that the config file cannot express,
/// to every window that exists at startup.
pub fn harden_webviews(app: &App) -> tauri::Result<()> {
    for window in app.webview_windows().values() {
        harden_webview(window)?;
    }
    Ok(())
}

/// Must be called for every webview window the app creates.
///
/// Fails closed: if a protection cannot be applied, the app stops instead of
/// running with the browser features on.
pub fn harden_webview(window: &WebviewWindow) -> tauri::Result<()> {
    #[cfg(windows)]
    windows_webview2::harden(window)?;

    // macOS (WKWebView): the default context menu is suppressed by the frontend
    // guard, the app menu has no print or save-page item, and DevTools exist
    // only in debug builds. Nothing native to switch off yet.
    #[cfg(not(windows))]
    let _ = window;

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extra_windows_take_the_main_window_browser_switches() {
        let config: tauri::Config =
            serde_json::from_str(include_str!("../../tauri.conf.json")).unwrap();
        let main = main_window_config(&config).expect("main window in tauri.conf.json");
        let args = main.additional_browser_args.as_deref().unwrap_or_default();
        assert!(args.contains("msSmartScreenProtection"));
        assert!(args.contains("--disable-crash-reporter"));
        assert!(args.contains("--disable-background-networking"));
    }
}

#[cfg(windows)]
mod windows_webview2 {
    use tauri::WebviewWindow;
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2Settings, ICoreWebView2Settings3, ICoreWebView2Settings4,
        ICoreWebView2Settings6, ICoreWebView2Settings8,
    };
    use windows_core::Interface;

    pub fn harden(window: &WebviewWindow) -> tauri::Result<()> {
        window.with_webview(|platform| {
            // SAFETY: the controller comes from Tauri and is alive while this
            // callback runs on the UI thread; we only call WebView2 setters.
            let result = unsafe { apply(platform.controller()) };
            if let Err(error) = result {
                // Fail closed (see harden_webview). No content in this message.
                panic!("could not apply WebView2 protections: {error}");
            }
        })
    }

    unsafe fn apply(
        controller: webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Controller,
    ) -> windows_core::Result<()> {
        // SAFETY: COM calls on valid interfaces obtained from the controller.
        unsafe {
            let settings: ICoreWebView2Settings = controller.CoreWebView2()?.Settings()?;

            // Z10: no default context menu ("Add to dictionary" writes to disk).
            settings.SetAreDefaultContextMenusEnabled(false)?;
            settings.SetIsStatusBarEnabled(false)?;
            // DevTools only while developing (0.1-01).
            settings.SetAreDevToolsEnabled(cfg!(debug_assertions))?;

            // D46: print, save page, reload, browser find, zoom and DevTools keys off.
            // Copy, paste, undo and text navigation keep working.
            settings
                .cast::<ICoreWebView2Settings3>()?
                .SetAreBrowserAcceleratorKeysEnabled(false)?;

            // Z1: the WebView must not store form data or passwords on disk.
            let s4 = settings.cast::<ICoreWebView2Settings4>()?;
            s4.SetIsGeneralAutofillEnabled(false)?;
            s4.SetIsPasswordAutosaveEnabled(false)?;

            // No back/forward by touchpad swipe.
            settings
                .cast::<ICoreWebView2Settings6>()?
                .SetIsSwipeNavigationEnabled(false)?;

            // Rule 2: no SmartScreen lookups sent to Microsoft (also off by
            // the browser flag; this is the API switch).
            settings
                .cast::<ICoreWebView2Settings8>()?
                .SetIsReputationCheckingRequired(false)?;
        }
        Ok(())
    }
}

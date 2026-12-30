//! DoNote core. Owns the data, the network and the disk; the webview only shows
//! what the core sends it (docs/03-arquitetura.md).

mod auth;
#[cfg(feature = "canary")]
mod canary;
mod commands;
mod net;
mod notes;
mod security;
mod settings;
mod store;
mod sync;
#[cfg(test)]
mod test_support;
mod webdav;

use tauri::Manager;

/// Label of the window in `tauri.conf.json`.
const MAIN_WINDOW: &str = "main";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    security::harden_process();

    let specta = commands::specta_builder();

    let builder = tauri::Builder::default()
        .manage(security::clipboard::ClipboardState::default())
        .manage(auth::AuthState::default())
        .setup(|app| {
            security::harden_webviews(app)?;
            let dir = app.path().app_config_dir()?;
            app.manage(settings::SettingsState::open(dir));
            // The local copy of the notes (docs/04, D66).
            let notes_dir = app.path().app_data_dir()?.join("notas");
            let copy = store::LocalCopy::open(notes_dir)?;
            app.manage(commands::CopyState(tokio::sync::Mutex::new(copy)));
            #[cfg(feature = "canary")]
            canary::start(app.handle());
            Ok(())
        })
        .on_window_event(|window, event| {
            // The settings and login windows never outlive the main one.
            if window.label() == MAIN_WINDOW && matches!(event, tauri::WindowEvent::Destroyed) {
                for (label, other) in window.app_handle().webview_windows() {
                    if label != MAIN_WINDOW {
                        let _ = other.destroy();
                    }
                }
            }
        });

    // The canary build adds its test commands to the shipped ones.
    #[cfg(feature = "canary")]
    let builder = builder.invoke_handler(tauri::generate_handler![
        commands::clipboard_copy_text,
        canary::canary_note_text,
        canary::canary_report_edit
    ]);
    #[cfg(not(feature = "canary"))]
    let builder = builder.invoke_handler(specta.invoke_handler());
    #[cfg(feature = "canary")]
    drop(specta);

    builder
        .build(tauri::generate_context!())
        .expect("error while building DoNote")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                auth::on_exit(&app.state::<auth::AuthState>());
                security::on_exit();
            }
        });
}

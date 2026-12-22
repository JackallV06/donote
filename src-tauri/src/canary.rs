//! Canary build (story 0.1-02, docs/04-armazenamento-e-seguranca.md "Teste do canário").
//!
//! Compiled only with the `canary` feature; shipped builds do not contain it.
//! The test runner (`tests/canary/run.mjs`) starts the app with a random canary
//! in the `DONOTE_CANARY` environment variable (memory only, never a file). The
//! app shows a provisional note containing the canary, the webview edits it and
//! reports back, and the core announces progress on stdout with fixed markers
//! that never contain the canary. The runner scans the disk while the app is
//! open, sends `quit` on stdin and scans again after it exits.

use std::io::{BufRead, Write};
use std::sync::Mutex;

use tauri::{AppHandle, Manager, State};

pub const ENV_VAR: &str = "DONOTE_CANARY";
pub const EDIT_SUFFIX: &str = " editado";

/// Markers printed on stdout for the runner.
pub const MARK_READY: &str = "DONOTE_CANARY_READY";
pub const MARK_EDITED: &str = "DONOTE_CANARY_EDITED";
pub const MARK_ERROR: &str = "DONOTE_CANARY_ERROR";

/// Exit codes understood by the runner.
pub const EXIT_OK: i32 = 0;
pub const EXIT_BAD_CANARY: i32 = 2;
pub const EXIT_NOT_EDITED: i32 = 3;

/// A canary is `canario-` followed by exactly 16 lowercase hex digits.
pub fn is_valid_canary(value: &str) -> bool {
    value.strip_prefix("canario-").is_some_and(|hex| {
        hex.len() == 16 && hex.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
    })
}

/// The provisional note: the canary in the places a real note has text
/// (title, body, tag and notebook name), as in the canary script of docs/04.
pub fn canary_note(canary: &str) -> String {
    format!(
        "---\ntitle: Nota {canary}\ntags: [{canary}]\nnotebook: Caderno {canary}\n---\n\
         # Nota {canary}\n\nTexto de teste com o canário {canary} no corpo.\n"
    )
}

/// The edit the webview must send back: the original note plus the suffix.
pub fn is_expected_edit(canary: &str, text: &str) -> bool {
    text == format!("{}{EDIT_SUFFIX}", canary_note(canary))
}

pub struct CanaryState {
    canary: String,
    edited: Mutex<bool>,
}

impl CanaryState {
    pub fn from_env() -> Option<Self> {
        let canary = std::env::var(ENV_VAR).ok()?;
        Some(Self {
            canary,
            edited: Mutex::new(false),
        })
    }
}

fn mark(line: &str) {
    let mut out = std::io::stdout().lock();
    let _ = writeln!(out, "{line}");
    let _ = out.flush();
}

#[tauri::command]
pub fn canary_note_text(state: State<'_, CanaryState>) -> String {
    canary_note(&state.canary)
}

#[tauri::command]
pub fn canary_report_edit(state: State<'_, CanaryState>, text: String) -> Result<(), String> {
    if !is_expected_edit(&state.canary, &text) {
        mark(MARK_ERROR);
        return Err("unexpected edit".into());
    }
    *state.edited.lock().map_err(|_| "state poisoned")? = true;
    mark(MARK_EDITED);
    Ok(())
}

#[cfg_attr(not(windows), allow(dead_code))] // The crash test runs on Windows.
pub const MARK_CRASHED: &str = "DONOTE_CANARY_CRASH_REQUESTED";

#[cfg(windows)]
fn crash_renderer(handle: &AppHandle) {
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2;
    let Some(window) = handle.get_webview_window("main") else {
        mark(MARK_ERROR);
        return;
    };
    let result = window.with_webview(|platform| {
        // SAFETY: valid controller on the UI thread; a single Navigate call.
        let navigated = unsafe {
            platform
                .controller()
                .CoreWebView2()
                .and_then(|core: ICoreWebView2| core.Navigate(windows_core::w!("edge://crash")))
        };
        mark(if navigated.is_ok() {
            MARK_CRASHED
        } else {
            MARK_ERROR
        });
    });
    if result.is_err() {
        mark(MARK_ERROR);
    }
}

#[cfg(not(windows))]
fn crash_renderer(_handle: &AppHandle) {
    // No equivalent internal page in WKWebView; the crash test runs on Windows.
    mark(MARK_ERROR);
}

/// Called from `setup`. Validates the canary, then waits for `quit` or
/// `crash` on stdin.
pub fn start(app: &AppHandle) {
    // Before the event loop runs, so exit the process directly.
    let Some(state) = CanaryState::from_env() else {
        mark(MARK_ERROR);
        std::process::exit(EXIT_BAD_CANARY);
    };
    if !is_valid_canary(&state.canary) {
        mark(MARK_ERROR);
        std::process::exit(EXIT_BAD_CANARY);
    }
    app.manage(state);
    mark(MARK_READY);

    let handle = app.clone();
    std::thread::spawn(move || {
        let stdin = std::io::stdin();
        for line in stdin.lock().lines() {
            let Ok(line) = line else { break };
            match line.trim() {
                "quit" => break,
                // Story 0.1-03: crash the page process on purpose, with the
                // canary in its memory, to see whether a memory dump reaches
                // the disk (rule Z6).
                "crash" => crash_renderer(&handle),
                _ => {}
            }
        }
        let edited = handle
            .try_state::<CanaryState>()
            .and_then(|s| s.edited.lock().ok().map(|e| *e))
            .unwrap_or(false);
        handle.exit(if edited { EXIT_OK } else { EXIT_NOT_EDITED });
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    const C: &str = "canario-7f3a9c2e51d84b06";

    #[test]
    fn accepts_only_well_formed_canaries() {
        assert!(is_valid_canary(C));
        assert!(!is_valid_canary("canario-7f3a9c2e51d84b0"));
        assert!(!is_valid_canary("canario-7f3a9c2e51d84b066"));
        assert!(!is_valid_canary("canario-7F3A9C2E51D84B06"));
        assert!(!is_valid_canary("canario-7f3a9c2e51d84b0g"));
        assert!(!is_valid_canary("7f3a9c2e51d84b06"));
        assert!(!is_valid_canary(""));
    }

    #[test]
    fn note_has_canary_in_title_body_tag_and_notebook() {
        let note = canary_note(C);
        assert!(note.contains(&format!("title: Nota {C}")));
        assert!(note.contains(&format!("tags: [{C}]")));
        assert!(note.contains(&format!("notebook: Caderno {C}")));
        assert!(note.contains(&format!("canário {C} no corpo")));
    }

    #[test]
    fn only_the_exact_edit_is_accepted() {
        let note = canary_note(C);
        assert!(is_expected_edit(C, &format!("{note}{EDIT_SUFFIX}")));
        assert!(!is_expected_edit(C, &note));
        assert!(!is_expected_edit(C, &format!("{note} outro")));
        assert!(!is_expected_edit(
            "canario-0000000000000000",
            &format!("{note}{EDIT_SUFFIX}")
        ));
    }

    #[test]
    fn markers_never_contain_canary_text() {
        for m in [MARK_READY, MARK_EDITED, MARK_ERROR, MARK_CRASHED] {
            assert!(!m.contains("canario-"));
        }
    }
}

//! Rule Z6 on Windows: WebView2's Crashpad writes a memory dump of the page
//! process when it crashes, and the dump holds note text (measured by the
//! canary's forced-crash test in story 0.1-03). WebView2 has no API to turn
//! Crashpad off, and the Chromium flags `--disable-crash-reporter` and
//! `--disable-breakpad` do not stop it.
//!
//! Two layers:
//! 1. Block: before the browser starts, delete the Crashpad folder and put a
//!    regular *file* where Crashpad creates its `reports` folder, so its
//!    database cannot be created and no dump can be written.
//! 2. Clean: delete any dump file found at startup and at exit.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

/// Crashpad's subfolders that would receive dumps or their attachments.
const DUMP_SUBFOLDERS: [&str; 2] = ["reports", "attachments"];

/// `<webview data>/EBWebView/Crashpad` for this app.
pub fn crashpad_dir(webview_data_dir: &Path) -> PathBuf {
    webview_data_dir.join("EBWebView").join("Crashpad")
}

/// Deletes the Crashpad folder (with any old dump) and plants blocker files
/// where Crashpad's dump folders go. Idempotent.
pub fn block(crashpad: &Path) -> io::Result<()> {
    if crashpad.exists() {
        remove_all(crashpad)?;
    }
    fs::create_dir_all(crashpad)?;
    for name in DUMP_SUBFOLDERS {
        // A file, not a folder: Crashpad cannot create its folder here.
        fs::write(crashpad.join(name), b"")?;
    }
    Ok(())
}

/// True when every dump folder is a blocker file (nothing can be written).
pub fn is_blocked(crashpad: &Path) -> bool {
    DUMP_SUBFOLDERS
        .iter()
        .all(|name| crashpad.join(name).is_file())
}

/// Deletes any dump left anywhere under the Crashpad folder. Returns how many
/// files were removed.
pub fn clean(crashpad: &Path) -> io::Result<usize> {
    let mut removed = 0;
    if !crashpad.exists() {
        return Ok(0);
    }
    for entry in walk(crashpad)? {
        let is_dump = entry
            .extension()
            .is_some_and(|e| e.eq_ignore_ascii_case("dmp"));
        if is_dump {
            fs::remove_file(&entry)?;
            removed += 1;
        }
    }
    Ok(removed)
}

fn walk(dir: &Path) -> io::Result<Vec<PathBuf>> {
    let mut out = Vec::new();
    let mut stack = vec![dir.to_path_buf()];
    while let Some(d) = stack.pop() {
        for entry in fs::read_dir(&d)? {
            let entry = entry?;
            let ty = entry.file_type()?;
            if ty.is_dir() {
                stack.push(entry.path());
            } else if ty.is_file() {
                out.push(entry.path());
            }
        }
    }
    Ok(out)
}

fn remove_all(path: &Path) -> io::Result<()> {
    match fs::remove_dir_all(path) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(e),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A folder of its own for each test (tests run in parallel).
    fn temp() -> PathBuf {
        use std::sync::atomic::{AtomicU32, Ordering};
        static NEXT: AtomicU32 = AtomicU32::new(0);
        let dir = std::env::temp_dir().join(format!(
            "donote-crashpad-test-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn block_removes_old_dumps_and_plants_files_where_folders_go() {
        let base = temp();
        let crashpad = crashpad_dir(&base);
        fs::create_dir_all(crashpad.join("reports")).unwrap();
        fs::write(crashpad.join("reports").join("old.dmp"), b"memory").unwrap();

        block(&crashpad).unwrap();

        assert!(is_blocked(&crashpad));
        assert!(!crashpad.join("reports").join("old.dmp").exists());
        // Crashpad cannot create its folder where a file is.
        assert!(fs::create_dir(crashpad.join("reports")).is_err());
        assert!(fs::write(crashpad.join("reports").join("new.dmp"), b"x").is_err());
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn block_is_idempotent() {
        let base = temp();
        let crashpad = crashpad_dir(&base);
        block(&crashpad).unwrap();
        block(&crashpad).unwrap();
        assert!(is_blocked(&crashpad));
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn clean_removes_every_dump_and_nothing_else() {
        let base = temp();
        let crashpad = crashpad_dir(&base);
        fs::create_dir_all(crashpad.join("x").join("y")).unwrap();
        fs::write(crashpad.join("a.dmp"), b"1").unwrap();
        fs::write(crashpad.join("x").join("y").join("b.DMP"), b"2").unwrap();
        fs::write(crashpad.join("settings.dat"), b"3").unwrap();

        assert_eq!(clean(&crashpad).unwrap(), 2);
        assert!(crashpad.join("settings.dat").exists());
        assert_eq!(clean(&crashpad).unwrap(), 0);
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn clean_without_folder_is_fine() {
        let base = temp();
        assert_eq!(clean(&crashpad_dir(&base)).unwrap(), 0);
        fs::remove_dir_all(&base).unwrap();
    }
}

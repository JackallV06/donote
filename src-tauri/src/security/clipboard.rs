//! Protected clipboard (rule Z9, docs/04-armazenamento-e-seguranca.md).
//!
//! Every copy from the app goes through the core, which marks the data so the
//! system does not keep it:
//! - Windows: `ExcludeClipboardContentFromMonitorProcessing`, and
//!   `CanIncludeInClipboardHistory` / `CanUploadToCloudClipboard` set to 0, so
//!   the text stays out of the clipboard history (Win+V) and of the cloud
//!   clipboard.
//! - macOS: `org.nspasteboard.ConcealedType`, the convention password managers
//!   use so clipboard managers do not record the text.
//!
//! The core remembers the clipboard's change counter after each copy, so that
//! locking (story 0.2-05) can clear the clipboard only if it still holds what
//! DoNote copied.

use std::sync::Mutex;

#[derive(Default)]
pub struct ClipboardState {
    /// Clipboard change counter right after DoNote's last copy.
    last_copy: Mutex<Option<u64>>,
}

impl ClipboardState {
    /// Copies `text` with the protection markers.
    pub fn copy(&self, text: &str) -> Result<(), ClipboardError> {
        let counter = platform::copy_protected(text)?;
        *self.last_copy.lock().map_err(|_| ClipboardError::State)? = Some(counter);
        Ok(())
    }

    /// Clears the clipboard if it still holds DoNote's last copy. Returns
    /// whether it cleared. No caller since the vault left the scope (D65);
    /// kept because the Z9 test covers it.
    #[allow(dead_code)]
    pub fn clear_if_ours(&self) -> Result<bool, ClipboardError> {
        let mut last = self.last_copy.lock().map_err(|_| ClipboardError::State)?;
        let Some(counter) = *last else {
            return Ok(false);
        };
        if platform::change_counter() != counter {
            *last = None;
            return Ok(false);
        }
        platform::clear()?;
        *last = None;
        Ok(true)
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum ClipboardError {
    /// The clipboard is busy or refused the data. No text in this error.
    Unavailable,
    State,
}

impl std::fmt::Display for ClipboardError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Unavailable => f.write_str("clipboard unavailable"),
            Self::State => f.write_str("clipboard state unavailable"),
        }
    }
}

#[cfg(windows)]
pub(crate) mod platform {
    use super::ClipboardError;
    use windows::Win32::Foundation::{HANDLE, HGLOBAL};
    use windows::Win32::System::DataExchange::{
        CloseClipboard, EmptyClipboard, GetClipboardSequenceNumber, OpenClipboard,
        RegisterClipboardFormatW, SetClipboardData,
    };
    use windows::Win32::System::Memory::{GMEM_MOVEABLE, GlobalAlloc, GlobalLock, GlobalUnlock};
    use windows::Win32::System::Ole::CF_UNICODETEXT;
    use windows_core::w;

    /// Opens the clipboard, retrying briefly: another program may hold it.
    struct Open;

    impl Open {
        fn new() -> Result<Self, ClipboardError> {
            for _ in 0..10 {
                // SAFETY: no owner window; closed in Drop.
                if unsafe { OpenClipboard(None) }.is_ok() {
                    return Ok(Open);
                }
                std::thread::sleep(std::time::Duration::from_millis(20));
            }
            Err(ClipboardError::Unavailable)
        }
    }

    impl Drop for Open {
        fn drop(&mut self) {
            // SAFETY: the clipboard was opened by this thread in `new`.
            let _ = unsafe { CloseClipboard() };
        }
    }

    /// Copies `bytes` into a movable global block owned by the clipboard
    /// once SetClipboardData succeeds.
    fn set(format: u32, bytes: &[u8]) -> Result<(), ClipboardError> {
        // SAFETY: allocate, copy and hand the block to the clipboard, which
        // owns it after a successful SetClipboardData.
        unsafe {
            let block: HGLOBAL = GlobalAlloc(GMEM_MOVEABLE, bytes.len().max(1))
                .map_err(|_| ClipboardError::Unavailable)?;
            let ptr = GlobalLock(block) as *mut u8;
            if ptr.is_null() {
                return Err(ClipboardError::Unavailable);
            }
            std::ptr::copy_nonoverlapping(bytes.as_ptr(), ptr, bytes.len());
            let _ = GlobalUnlock(block);
            SetClipboardData(format, Some(HANDLE(block.0)))
                .map(|_| ())
                .map_err(|_| ClipboardError::Unavailable)
        }
    }

    fn format(name: windows_core::PCWSTR) -> Result<u32, ClipboardError> {
        // SAFETY: registering a named format with a static wide string.
        match unsafe { RegisterClipboardFormatW(name) } {
            0 => Err(ClipboardError::Unavailable),
            id => Ok(id),
        }
    }

    pub fn copy_protected(text: &str) -> Result<u64, ClipboardError> {
        let mut wide: Vec<u16> = text.encode_utf16().collect();
        wide.push(0);
        let wide_bytes: Vec<u8> = wide.iter().flat_map(|c| c.to_le_bytes()).collect();
        let zero = 0u32.to_le_bytes();

        let exclude = format(w!("ExcludeClipboardContentFromMonitorProcessing"))?;
        let history = format(w!("CanIncludeInClipboardHistory"))?;
        let cloud = format(w!("CanUploadToCloudClipboard"))?;

        let _open = Open::new()?;
        // SAFETY: the clipboard is open (guard above).
        unsafe { EmptyClipboard() }.map_err(|_| ClipboardError::Unavailable)?;
        // Markers first, then the text.
        set(exclude, &zero)?;
        set(history, &zero)?;
        set(cloud, &zero)?;
        set(u32::from(CF_UNICODETEXT.0), &wide_bytes)?;
        drop(_open);
        Ok(change_counter())
    }

    /// Test helper: a copy without DoNote's markers, as another program makes.
    #[cfg(test)]
    pub fn copy_unmarked_for_tests(text: &str) {
        let mut wide: Vec<u16> = text.encode_utf16().collect();
        wide.push(0);
        let bytes: Vec<u8> = wide.iter().flat_map(|c| c.to_le_bytes()).collect();
        let _open = Open::new().expect("open clipboard");
        // SAFETY: the clipboard is open (guard above).
        unsafe { EmptyClipboard() }.expect("empty");
        set(u32::from(CF_UNICODETEXT.0), &bytes).expect("set");
    }

    pub fn clear() -> Result<(), ClipboardError> {
        let _open = Open::new()?;
        // SAFETY: the clipboard is open (guard above).
        unsafe { EmptyClipboard() }.map_err(|_| ClipboardError::Unavailable)
    }

    pub fn change_counter() -> u64 {
        // SAFETY: no arguments; reads a counter.
        u64::from(unsafe { GetClipboardSequenceNumber() })
    }
}

#[cfg(target_os = "macos")]
pub(crate) mod platform {
    use super::ClipboardError;
    use objc2_app_kit::{NSPasteboard, NSPasteboardTypeString};
    use objc2_foundation::{NSData, NSString};

    const CONCEALED: &str = "org.nspasteboard.ConcealedType";

    pub fn copy_protected(text: &str) -> Result<u64, ClipboardError> {
        let board = NSPasteboard::generalPasteboard();
        board.clearContents();
        // SAFETY: reading an AppKit constant.
        let string_type = unsafe { NSPasteboardTypeString };
        let ok_text = board.setString_forType(&NSString::from_str(text), string_type);
        let ok_concealed =
            board.setData_forType(Some(&NSData::new()), &NSString::from_str(CONCEALED));
        if !(ok_text && ok_concealed) {
            board.clearContents();
            return Err(ClipboardError::Unavailable);
        }
        Ok(change_counter())
    }

    pub fn clear() -> Result<(), ClipboardError> {
        NSPasteboard::generalPasteboard().clearContents();
        Ok(())
    }

    pub fn change_counter() -> u64 {
        NSPasteboard::generalPasteboard().changeCount() as u64
    }
}

/// These tests use the real system clipboard, so they are ignored by default
/// (they would overwrite what the developer copied). CI runs them with
/// `cargo test -- --ignored clipboard` on Windows and macOS.
#[cfg(all(test, any(windows, target_os = "macos")))]
mod tests {
    use super::*;

    const TEXT: &str = "Texto de teste da área de transferência ✓";

    /// One test, not several: the system clipboard is shared, and AppKit
    /// crashes when test threads use it at the same time. In the app the copy
    /// command always runs on the main thread.
    #[test]
    #[ignore = "uses the real clipboard; run in CI with --ignored"]
    fn clipboard_protected_copy_and_clear() {
        #[cfg(target_os = "macos")]
        objc2::rc::autoreleasepool(|_| {
            copy_is_marked_and_readable();
            clear_if_ours_only_clears_our_copy();
        });
        #[cfg(windows)]
        {
            copy_is_marked_and_readable();
            clear_if_ours_only_clears_our_copy();
        }
    }

    fn copy_is_marked_and_readable() {
        let state = ClipboardState::default();
        state.copy(TEXT).expect("copy");
        let read = read::text().expect("text on the clipboard");
        assert_eq!(read, TEXT);
        assert_eq!(read::protection_markers_missing(), Vec::<&str>::new());
    }

    fn clear_if_ours_only_clears_our_copy() {
        let state = ClipboardState::default();
        state.copy(TEXT).expect("copy");
        assert!(state.clear_if_ours().expect("clear"));
        assert_eq!(read::text(), None);

        // Someone else copies after DoNote: it must not be cleared.
        state.copy(TEXT).expect("copy");
        read::copy_plain("outro programa");
        assert!(!state.clear_if_ours().expect("clear"));
        assert_eq!(read::text().as_deref(), Some("outro programa"));
        platform::clear().expect("cleanup");
    }

    #[cfg(windows)]
    mod read {
        use windows::Win32::Foundation::HGLOBAL;
        use windows::Win32::System::DataExchange::{
            CloseClipboard, GetClipboardData, IsClipboardFormatAvailable, OpenClipboard,
            RegisterClipboardFormatW,
        };
        use windows::Win32::System::Memory::{GlobalLock, GlobalUnlock};
        use windows::Win32::System::Ole::CF_UNICODETEXT;
        use windows_core::{PCWSTR, w};

        pub fn text() -> Option<String> {
            // SAFETY: test helper; open, read a UTF-16 block, close.
            unsafe {
                OpenClipboard(None).ok()?;
                let result = (|| {
                    let handle = GetClipboardData(u32::from(CF_UNICODETEXT.0)).ok()?;
                    let block = HGLOBAL(handle.0);
                    let ptr = GlobalLock(block) as *const u16;
                    if ptr.is_null() {
                        return None;
                    }
                    let mut len = 0;
                    while *ptr.add(len) != 0 {
                        len += 1;
                    }
                    let s = String::from_utf16_lossy(std::slice::from_raw_parts(ptr, len));
                    let _ = GlobalUnlock(block);
                    Some(s)
                })();
                let _ = CloseClipboard();
                result
            }
        }

        pub fn protection_markers_missing() -> Vec<&'static str> {
            let names: [(&str, PCWSTR); 3] = [
                (
                    "ExcludeClipboardContentFromMonitorProcessing",
                    w!("ExcludeClipboardContentFromMonitorProcessing"),
                ),
                (
                    "CanIncludeInClipboardHistory",
                    w!("CanIncludeInClipboardHistory"),
                ),
                ("CanUploadToCloudClipboard", w!("CanUploadToCloudClipboard")),
            ];
            names
                .into_iter()
                .filter(|(_, name)| {
                    // SAFETY: registering/looking up a named format.
                    let id = unsafe { RegisterClipboardFormatW(*name) };
                    unsafe { IsClipboardFormatAvailable(id) }.is_err()
                })
                .map(|(label, _)| label)
                .collect()
        }

        pub fn copy_plain(text: &str) {
            // A copy without DoNote's markers, as another program would make.
            super::super::platform::copy_unmarked_for_tests(text);
        }
    }

    #[cfg(target_os = "macos")]
    mod read {
        use objc2_app_kit::{NSPasteboard, NSPasteboardTypeString};
        use objc2_foundation::NSString;

        pub fn text() -> Option<String> {
            // SAFETY: reading an AppKit constant.
            let t = unsafe { NSPasteboardTypeString };
            NSPasteboard::generalPasteboard()
                .stringForType(t)
                .map(|s| s.to_string())
        }

        pub fn protection_markers_missing() -> Vec<&'static str> {
            let board = NSPasteboard::generalPasteboard();
            let concealed = NSString::from_str("org.nspasteboard.ConcealedType");
            if board.dataForType(&concealed).is_some() {
                vec![]
            } else {
                vec!["org.nspasteboard.ConcealedType"]
            }
        }

        pub fn copy_plain(text: &str) {
            let board = NSPasteboard::generalPasteboard();
            board.clearContents();
            // SAFETY: reading an AppKit constant.
            let t = unsafe { NSPasteboardTypeString };
            board.setString_forType(&NSString::from_str(text), t);
        }
    }
}

#[cfg(not(any(windows, target_os = "macos")))]
pub(crate) mod platform {
    //! Linux is not a target; only here so the crate builds for CI checks.
    use super::ClipboardError;

    pub fn copy_protected(_text: &str) -> Result<u64, ClipboardError> {
        Err(ClipboardError::Unavailable)
    }

    pub fn clear() -> Result<(), ClipboardError> {
        Ok(())
    }

    pub fn change_counter() -> u64 {
        0
    }
}

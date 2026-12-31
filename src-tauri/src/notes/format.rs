//! The version of the notes folder format (docs/14, sections 1 and 4; D76).
//!
//! `.donote.json`, at the root of the notes folder, holds only
//! `format_version`. A folder without it is in the first format: an Obsidian
//! folder, or one no DoNote wrote in yet. An older app must not write in a
//! folder a newer one changed, so anything it cannot read counts as newer.

use serde::Deserialize;

pub const CONTROL_FILE: &str = ".donote.json";
/// The version this app writes.
pub const CURRENT: u32 = 1;
/// The oldest version this app reads.
const OLDEST: u32 = 1;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FolderFormat {
    /// A version this app reads and writes.
    Known(u32),
    /// Made by a newer DoNote, or unreadable: never write in this folder.
    Newer,
}

#[derive(Deserialize)]
struct Control {
    format_version: u32,
}

/// The format said by the control file; `None` when the folder has none.
pub fn read(control: Option<&[u8]>) -> FolderFormat {
    let Some(bytes) = control else {
        return FolderFormat::Known(OLDEST);
    };
    match serde_json::from_slice::<Control>(bytes) {
        Ok(c) if (OLDEST..=CURRENT).contains(&c.format_version) => {
            FolderFormat::Known(c.format_version)
        }
        _ => FolderFormat::Newer,
    }
}

/// The control file this app writes.
pub fn control_file() -> Vec<u8> {
    format!("{{\n  \"format_version\": {CURRENT}\n}}\n").into_bytes()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::notes::folder::read_folder;
    use std::path::Path;

    #[test]
    fn a_folder_without_the_file_is_in_the_first_format() {
        assert_eq!(read(None), FolderFormat::Known(1));
    }

    #[test]
    fn reads_what_it_writes() {
        assert_eq!(read(Some(&control_file())), FolderFormat::Known(CURRENT));
        assert_eq!(control_file(), b"{\n  \"format_version\": 1\n}\n");
    }

    #[test]
    fn a_newer_version_is_refused() {
        assert_eq!(read(Some(br#"{"format_version": 2}"#)), FolderFormat::Newer);
    }

    #[test]
    fn a_field_this_version_does_not_know_is_fine() {
        assert_eq!(
            read(Some(br#"{"format_version": 1, "outro": true}"#)),
            FolderFormat::Known(1)
        );
    }

    #[test]
    fn what_cannot_be_read_is_never_written_over() {
        for broken in [
            &b""[..],
            b"{oops",
            b"{}",
            br#"{"format_version": "1"}"#,
            br#"{"format_version": 0}"#,
            br#"{"format_version": -1}"#,
        ] {
            assert_eq!(read(Some(broken)), FolderFormat::Newer, "{broken:?}");
        }
    }

    /// Every published format keeps a sample folder that this version opens
    /// (docs/14, section 4).
    #[test]
    fn opens_the_sample_folder_of_every_format() {
        let samples = Path::new(env!("CARGO_MANIFEST_DIR")).join("../tests/fixtures");
        for version in OLDEST..=CURRENT {
            let root = samples.join(format!("pasta-v{version}"));
            let control = std::fs::read(root.join(CONTROL_FILE)).unwrap();
            assert_eq!(read(Some(&control)), FolderFormat::Known(version));
            let listing = read_folder(&root).unwrap();
            let titles: Vec<&str> = listing.notes.iter().map(|n| n.title.as_str()).collect();
            assert_eq!(titles, ["Lista de compras", "Reforma"]);
            assert!(listing.notes.iter().all(|n| n.meta.id.is_some()));
            assert!(listing.unknown.is_empty(), "the control file is known");
        }
    }
}

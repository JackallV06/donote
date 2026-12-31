//! What each entry of the notes folder is (docs/04, D69), and a read-only
//! walk of a folder on disk. The DoNote never changes what it does not
//! recognize (rule 3): unknown entries are only reported, never touched.

use std::fs;
use std::path::Path;

use super::document::{Meta, Note};
use super::file_name::title_of;
use super::format::CONTROL_FILE;

pub const ATTACHMENTS: &str = "anexos";
pub const TRASH: &str = ".lixeira";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    /// A folder: a notebook (nested notebooks are subfolders).
    Notebook,
    /// A `.md` file: a note.
    Note,
    /// `anexos/` at the root.
    Attachments,
    /// `.lixeira/` at the root.
    Trash,
    /// `.donote.json` at the root: the format of the folder (`format.rs`).
    Control,
    /// Anything else (`.obsidian/`, other files): left as it is.
    Unknown,
}

/// The kind of an entry named `name`, `at_root` when directly in the notes
/// folder.
pub fn kind_of(name: &str, is_dir: bool, at_root: bool) -> Kind {
    if is_dir {
        if at_root && name == ATTACHMENTS {
            return Kind::Attachments;
        }
        if at_root && name == TRASH {
            return Kind::Trash;
        }
        if name.starts_with('.') {
            return Kind::Unknown;
        }
        return Kind::Notebook;
    }
    if at_root && name == CONTROL_FILE {
        return Kind::Control;
    }
    if !name.starts_with('.') && title_of(name).is_some() {
        Kind::Note
    } else {
        Kind::Unknown
    }
}

/// A note found in the folder: where it is and what its front matter says.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FoundNote {
    /// Notebook path, `/`-separated; empty at the root.
    pub notebook: String,
    pub title: String,
    pub meta: Meta,
}

/// A notebook found in the folder.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FoundNotebook {
    pub path: String,
}

#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub struct Listing {
    pub notebooks: Vec<FoundNotebook>,
    pub notes: Vec<FoundNote>,
    /// Entries left alone, as paths, so the count can be shown and tested.
    pub unknown: Vec<String>,
}

/// Walks the folder and reads every note, without writing anything.
pub fn read_folder(root: &Path) -> std::io::Result<Listing> {
    let mut listing = Listing::default();
    walk(root, "", &mut listing)?;
    listing.notebooks.sort_by_key(|n| n.path.to_lowercase());
    listing
        .notes
        .sort_by_key(|n| (n.notebook.to_lowercase(), n.title.to_lowercase()));
    listing.unknown.sort();
    Ok(listing)
}

fn walk(dir: &Path, notebook: &str, listing: &mut Listing) -> std::io::Result<()> {
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let Ok(name) = entry.file_name().into_string() else {
            listing.unknown.push(join(notebook, "?"));
            continue;
        };
        let file_type = entry.file_type()?;
        let path = join(notebook, &name);
        match kind_of(&name, file_type.is_dir(), notebook.is_empty()) {
            Kind::Notebook => {
                listing.notebooks.push(FoundNotebook { path: path.clone() });
                walk(&entry.path(), &path, listing)?;
            }
            Kind::Note => {
                let text = fs::read(entry.path())?;
                let note = Note::parse(&String::from_utf8_lossy(&text));
                listing.notes.push(FoundNote {
                    notebook: notebook.to_string(),
                    title: title_of(&name).unwrap_or(&name).to_string(),
                    meta: note.meta(),
                });
            }
            Kind::Attachments | Kind::Trash | Kind::Control => {}
            Kind::Unknown => listing.unknown.push(path),
        }
    }
    Ok(())
}

fn join(parent: &str, name: &str) -> String {
    if parent.is_empty() {
        name.to_string()
    } else {
        format!("{parent}/{name}")
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::BTreeMap;
    use std::path::PathBuf;

    fn fixture() -> PathBuf {
        Path::new(env!("CARGO_MANIFEST_DIR")).join("../tests/fixtures/obsidian")
    }

    /// Every file under `dir` with its bytes and modification time.
    fn snapshot(dir: &Path) -> BTreeMap<PathBuf, (Vec<u8>, std::time::SystemTime)> {
        let mut out = BTreeMap::new();
        for entry in fs::read_dir(dir).unwrap() {
            let entry = entry.unwrap();
            let path = entry.path();
            if entry.file_type().unwrap().is_dir() {
                out.extend(snapshot(&path));
            } else {
                let modified = entry.metadata().unwrap().modified().unwrap();
                out.insert(path.clone(), (fs::read(&path).unwrap(), modified));
            }
        }
        out
    }

    #[test]
    fn kinds_of_entries() {
        assert_eq!(kind_of("Projetos", true, true), Kind::Notebook);
        assert_eq!(kind_of("anexos", true, true), Kind::Attachments);
        assert_eq!(kind_of("anexos", true, false), Kind::Notebook);
        assert_eq!(kind_of(".lixeira", true, true), Kind::Trash);
        assert_eq!(kind_of(".obsidian", true, true), Kind::Unknown);
        assert_eq!(kind_of("Reforma.md", false, false), Kind::Note);
        assert_eq!(kind_of("foto.png", false, false), Kind::Unknown);
        assert_eq!(kind_of(".DS_Store", false, true), Kind::Unknown);
        assert_eq!(kind_of(".donote.json", false, true), Kind::Control);
        assert_eq!(kind_of(".donote.json", false, false), Kind::Unknown);
        assert_eq!(kind_of(".donote.json", true, true), Kind::Unknown);
    }

    #[test]
    fn reads_an_obsidian_folder_without_changing_any_file() {
        let root = fixture();
        let before = snapshot(&root);
        let listing = read_folder(&root).unwrap();
        assert_eq!(snapshot(&root), before, "a file changed while reading");

        let notebooks: Vec<&str> = listing.notebooks.iter().map(|n| n.path.as_str()).collect();
        assert_eq!(notebooks, ["Notas", "Projetos", "Projetos/Casa"]);
        let notes: Vec<(&str, &str)> = listing
            .notes
            .iter()
            .map(|n| (n.notebook.as_str(), n.title.as_str()))
            .collect();
        assert_eq!(
            notes,
            [
                ("", "Bem-vindo"),
                ("Notas", "Ideias para o DoNote"),
                ("Notas", "Sem front matter"),
                ("Projetos/Casa", "Reforma"),
            ]
        );
        let ideias = &listing.notes[1];
        assert!(ideias.meta.id.is_some());
        assert_eq!(ideias.meta.tags, ["ideias", "projeto"]);
        assert_eq!(listing.unknown, [".obsidian", "Notas/rascunho.txt"]);
    }
}

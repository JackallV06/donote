//! The local copy of the notes folder (docs/04, "Cópia local"; D66).
//!
//! `com.donote.desktop/notas/` mirrors the folder in the Nextcloud. Every
//! write is atomic: a temporary file in the same folder, flushed to disk, then
//! renamed over the old one, so a crash leaves the old or the new file, never
//! half of one. Temporary files left by a crash are removed when the copy
//! opens. `.donote/state.json` records, for each file of the Nextcloud, its
//! name here and the ETag last downloaded. Note titles live only in this
//! folder and in the Nextcloud (rule 1, Z1).

// First user: the download of story 0.2-04 and the list of 0.2-05.
#![allow(dead_code)]

pub mod notebooks;

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::io::{self, Write};
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

use serde::{Deserialize, Serialize};

use crate::notes::document::Note;
use crate::notes::snippet::snippet_of;

use notebooks::Pending;

const STATE_DIR: &str = ".donote";
const STATE_FILE: &str = "state.json";
const TEMP_PREFIX: &str = ".donote-tmp-";
const STATE_VERSION: u32 = 1;

/// Characters some system refuses in a name (docs/04, "Nome do arquivo").
const REFUSED: &[char] = &['/', '\\', ':', '*', '?', '"', '<', '>', '|'];
/// Names Windows reserves, with or without extension.
const RESERVED: &[&str] = &[
    "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8",
    "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
];

static TEMP_COUNTER: AtomicU64 = AtomicU64::new(0);

/// One file of the Nextcloud folder as the local copy knows it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Tracked {
    /// Its path in the local copy (differs from the Nextcloud path only when
    /// that name cannot exist on this system).
    pub local: String,
    /// The ETag of the version in the local copy.
    pub etag: Option<String>,
    /// When the file last changed, as the Nextcloud says it (HTTP date).
    #[serde(default)]
    pub modified: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct State {
    v: u32,
    /// By path in the Nextcloud folder.
    pub files: BTreeMap<String, Tracked>,
    /// Notebooks of the Nextcloud folder, empty ones included.
    #[serde(default)]
    pub notebooks: BTreeSet<String>,
    /// Which folder this is a copy of (server, user and folder).
    #[serde(default)]
    pub source: Option<String>,
    /// Changes the Nextcloud does not have yet, oldest first.
    #[serde(default)]
    pub pending: Vec<Pending>,
    /// Manual order of the notebooks inside each one (`""` is the top), by
    /// name; one that is not here comes last. Only of this computer (docs/04).
    #[serde(default)]
    pub order: BTreeMap<String, Vec<String>>,
}

impl Default for State {
    fn default() -> Self {
        Self {
            v: STATE_VERSION,
            files: BTreeMap::new(),
            notebooks: BTreeSet::new(),
            source: None,
            pending: Vec::new(),
            order: BTreeMap::new(),
        }
    }
}

impl State {
    /// The local path for a file of the Nextcloud: its own name when this
    /// system accepts it, otherwise an adapted one that no other file uses.
    pub fn local_path_for(&self, remote: &str) -> String {
        if let Some(t) = self.files.get(remote) {
            return t.local.clone();
        }
        let wanted: Vec<String> = remote.split('/').map(safe_segment).collect();
        let wanted = wanted.join("/");
        let taken = |candidate: &str| {
            self.files
                .iter()
                .any(|(r, t)| r != remote && t.local.to_lowercase() == candidate.to_lowercase())
        };
        if !taken(&wanted) {
            return wanted;
        }
        let (stem, extension) = match wanted.rfind('.') {
            Some(i) if i > wanted.rfind('/').map_or(0, |s| s + 1) => wanted.split_at(i),
            _ => (wanted.as_str(), ""),
        };
        (2..)
            .map(|n| format!("{stem} {n}{extension}"))
            .find(|c| !taken(c))
            .unwrap_or(wanted.clone())
    }
}

/// A name every system accepts: refused characters become `-`, trailing dots
/// and spaces go, and a reserved Windows name gets a `-`.
pub fn safe_segment(name: &str) -> String {
    let replaced: String = name
        .chars()
        .map(|c| {
            if REFUSED.contains(&c) || c.is_control() {
                '-'
            } else {
                c
            }
        })
        .collect();
    let trimmed = replaced.trim_end_matches(['.', ' ']);
    let mut safe = if trimmed.is_empty() {
        "-".to_string()
    } else {
        trimmed.to_string()
    };
    let base = safe.split('.').next().unwrap_or("").to_uppercase();
    if RESERVED.contains(&base.as_str()) {
        safe.insert(base.len(), '-');
    }
    safe
}

/// A note of the local copy, as the list shows it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct ListedNote {
    /// Path in the Nextcloud folder: what identifies the note on the screen.
    pub path: String,
    /// Notebook path in the Nextcloud folder; empty at the root.
    pub notebook: String,
    pub title: String,
    pub tags: Vec<String>,
    /// The start of the text, without the syntax.
    pub snippet: String,
    /// `updated` of the front matter, as written there.
    pub updated: Option<String>,
    /// Last change of the file according to the Nextcloud (HTTP date): newer
    /// than `updated` when another app edited the note.
    pub modified: Option<String>,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct Listing {
    pub notebooks: Vec<String>,
    pub notes: Vec<ListedNote>,
    /// Manual order inside each notebook, by name (`State::order`).
    pub order: BTreeMap<String, Vec<String>>,
    /// Changes waiting to be sent.
    pub pending: u32,
}

pub struct LocalCopy {
    root: PathBuf,
}

impl LocalCopy {
    /// Opens (or creates) the local copy and removes the temporary files a
    /// crash may have left.
    pub fn open(root: impl Into<PathBuf>) -> io::Result<Self> {
        let root = root.into();
        fs::create_dir_all(&root)?;
        remove_temporaries(&root)?;
        Ok(Self { root })
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    /// The absolute path of `relative`, refused if it could leave the copy.
    pub fn path(&self, relative: &str) -> io::Result<PathBuf> {
        let rel = Path::new(relative);
        let inside =
            !relative.is_empty() && rel.components().all(|c| matches!(c, Component::Normal(_)));
        if !inside {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "path outside the copy",
            ));
        }
        Ok(self.root.join(rel))
    }

    pub fn read(&self, relative: &str) -> io::Result<Vec<u8>> {
        fs::read(self.path(relative)?)
    }

    pub fn exists(&self, relative: &str) -> bool {
        self.path(relative).is_ok_and(|p| p.is_file())
    }

    /// Writes atomically, creating the notebook folders as needed.
    pub fn write(&self, relative: &str, bytes: &[u8]) -> io::Result<()> {
        write_atomic(&self.path(relative)?, bytes)
    }

    /// Removes a file; one that is already gone is not an error. Notebook
    /// folders left empty go too.
    pub fn remove(&self, relative: &str) -> io::Result<()> {
        let path = self.path(relative)?;
        match fs::remove_file(&path) {
            Ok(()) => {}
            Err(e) if e.kind() == io::ErrorKind::NotFound => {}
            Err(e) => return Err(e),
        }
        let mut dir = path.parent();
        while let Some(d) = dir {
            if d == self.root || fs::remove_dir(d).is_err() {
                break;
            }
            dir = d.parent();
        }
        Ok(())
    }

    /// Erases everything in the local copy ("Sair da conta" with the notes of
    /// this computer, docs/04). The Nextcloud is not touched. The copy stays
    /// usable, empty.
    pub fn erase(&self) -> io::Result<()> {
        // The state goes first: if this stops halfway, the next download does
        // not take erased notes for notes already here.
        match fs::remove_dir_all(self.root.join(STATE_DIR)) {
            Err(e) if e.kind() != io::ErrorKind::NotFound => return Err(e),
            _ => {}
        }
        for entry in fs::read_dir(&self.root)? {
            let entry = entry?;
            // `file_type` does not follow links, so nothing outside goes.
            if entry.file_type()?.is_dir() {
                fs::remove_dir_all(entry.path())?;
            } else {
                fs::remove_file(entry.path())?;
            }
        }
        Ok(())
    }

    /// Notebooks and notes of the copy, with the names of the Nextcloud,
    /// read from disk only (no network): what the app shows at once.
    pub fn list(&self) -> Listing {
        let state = self.state();
        let mut notes: Vec<ListedNote> = state
            .files
            .iter()
            .filter_map(|(remote, tracked)| {
                let (notebook, name) = remote.rsplit_once('/').unwrap_or(("", remote));
                let title = crate::notes::file_name::title_of(name)?.to_string();
                let text = self.read(&tracked.local).ok()?;
                let note = Note::parse(&String::from_utf8_lossy(&text));
                let meta = note.meta();
                Some(ListedNote {
                    path: remote.clone(),
                    notebook: notebook.to_string(),
                    title,
                    tags: meta.tags,
                    snippet: snippet_of(note.body()),
                    updated: meta.updated,
                    modified: tracked.modified.clone(),
                })
            })
            .collect();
        notes.sort_by_key(|n| (n.notebook.to_lowercase(), n.title.to_lowercase()));
        Listing {
            notebooks: state.notebooks.into_iter().collect(),
            notes,
            order: state.order,
            pending: u32::try_from(state.pending.len()).unwrap_or(u32::MAX),
        }
    }

    /// The text of a note of the copy, by its path in the Nextcloud folder,
    /// without the front matter.
    pub fn note_body(&self, remote: &str) -> io::Result<String> {
        let state = self.state();
        let tracked = state.files.get(remote).ok_or(io::ErrorKind::NotFound)?;
        let text = self.read(&tracked.local)?;
        Ok(Note::parse(&String::from_utf8_lossy(&text))
            .body()
            .to_string())
    }

    /// The state; a missing or unreadable one means "nothing downloaded yet".
    pub fn state(&self) -> State {
        fs::read(self.root.join(STATE_DIR).join(STATE_FILE))
            .ok()
            .and_then(|b| serde_json::from_slice::<State>(&b).ok())
            .filter(|s| s.v == STATE_VERSION)
            .unwrap_or_default()
    }

    pub fn save_state(&self, state: &State) -> io::Result<()> {
        let json = serde_json::to_vec(state).map_err(io::Error::other)?;
        write_atomic(&self.root.join(STATE_DIR).join(STATE_FILE), &json)
    }
}

fn write_atomic(path: &Path, bytes: &[u8]) -> io::Result<()> {
    let dir = path
        .parent()
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "no folder"))?;
    fs::create_dir_all(dir)?;
    let n = TEMP_COUNTER.fetch_add(1, Ordering::Relaxed);
    let temp = dir.join(format!("{TEMP_PREFIX}{}-{n}", std::process::id()));
    let result = (|| {
        let mut file = fs::File::create(&temp)?;
        file.write_all(bytes)?;
        file.sync_all()?;
        drop(file);
        fs::rename(&temp, path)
    })();
    if result.is_err() {
        let _ = fs::remove_file(&temp);
    }
    result
}

fn remove_temporaries(dir: &Path) -> io::Result<()> {
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let name = entry.file_name();
        if entry.file_type()?.is_dir() {
            remove_temporaries(&entry.path())?;
        } else if name.to_string_lossy().starts_with(TEMP_PREFIX) {
            fs::remove_file(entry.path())?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_root(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("donote-store-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        dir
    }

    #[test]
    fn writes_reads_and_removes() {
        let root = temp_root("basic");
        let copy = LocalCopy::open(&root).unwrap();
        copy.write("Projetos/Casa/Reforma.md", b"pintar").unwrap();
        assert_eq!(copy.read("Projetos/Casa/Reforma.md").unwrap(), b"pintar");
        copy.write("Projetos/Casa/Reforma.md", b"pintar a sala")
            .unwrap();
        assert_eq!(
            copy.read("Projetos/Casa/Reforma.md").unwrap(),
            b"pintar a sala"
        );
        copy.remove("Projetos/Casa/Reforma.md").unwrap();
        assert!(!root.join("Projetos").exists(), "empty notebooks go too");
        copy.remove("Projetos/Casa/Reforma.md").unwrap();
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn erasing_leaves_no_note_and_the_copy_still_works() {
        let root = temp_root("erase");
        let copy = LocalCopy::open(&root).unwrap();
        copy.write("Projetos/Casa/Reforma.md", b"pintar").unwrap();
        // A note the state does not know (e.g. after a broken state) goes too.
        copy.write("solta.md", b"texto").unwrap();
        let state = State {
            source: Some("servidor/ana/Notas".into()),
            ..State::default()
        };
        copy.save_state(&state).unwrap();
        copy.erase().unwrap();
        assert_eq!(fs::read_dir(&root).unwrap().count(), 0);
        assert_eq!(copy.state(), State::default());
        assert_eq!(copy.list(), Listing::default());
        copy.erase().unwrap();
        copy.write("Notas/nova.md", b"x").unwrap();
        assert!(copy.exists("Notas/nova.md"));
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn refuses_paths_that_leave_the_copy() {
        let copy = LocalCopy::open(temp_root("outside")).unwrap();
        for bad in ["../fora.md", "/etc/passwd", "", "a/../../b"] {
            assert!(copy.write(bad, b"x").is_err(), "{bad}");
        }
        fs::remove_dir_all(copy.root()).unwrap();
    }

    #[test]
    fn leftovers_of_a_crash_are_removed_and_files_stay_whole() {
        let root = temp_root("leftover");
        let copy = LocalCopy::open(&root).unwrap();
        copy.write("Notas/Ideias.md", b"versao inteira").unwrap();
        fs::write(
            root.join("Notas").join(format!("{TEMP_PREFIX}99-0")),
            b"vers",
        )
        .unwrap();
        let copy = LocalCopy::open(&root).unwrap();
        let names: Vec<_> = fs::read_dir(root.join("Notas"))
            .unwrap()
            .map(|e| e.unwrap().file_name())
            .collect();
        assert_eq!(names, ["Ideias.md"]);
        assert_eq!(copy.read("Notas/Ideias.md").unwrap(), b"versao inteira");
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn state_round_trips_and_a_broken_one_starts_over() {
        let root = temp_root("state");
        let copy = LocalCopy::open(&root).unwrap();
        assert_eq!(copy.state(), State::default());
        let mut state = State::default();
        state.files.insert(
            "Notas/a.md".into(),
            Tracked {
                local: "Notas/a.md".into(),
                etag: Some("\"e1\"".into()),
                modified: None,
            },
        );
        copy.save_state(&state).unwrap();
        assert_eq!(copy.state(), state);
        fs::write(root.join(STATE_DIR).join(STATE_FILE), b"{oops").unwrap();
        assert_eq!(copy.state(), State::default());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn names_this_system_refuses_get_a_local_name() {
        assert_eq!(safe_segment("Reunião: 9h?.md"), "Reunião- 9h-.md");
        assert_eq!(safe_segment("Fim. "), "Fim");
        assert_eq!(safe_segment("con.md"), "con-.md");
        assert_eq!(safe_segment("Console.md"), "Console.md");
        let mut state = State::default();
        let first = state.local_path_for("Notas/a:b.md");
        assert_eq!(first, "Notas/a-b.md");
        state.files.insert(
            "Notas/a:b.md".into(),
            Tracked {
                local: first,
                etag: None,
                modified: None,
            },
        );
        assert_eq!(state.local_path_for("Notas/a?b.md"), "Notas/a-b 2.md");
        assert_eq!(state.local_path_for("Notas/a:b.md"), "Notas/a-b.md");
    }

    #[test]
    fn the_list_and_the_text_of_a_note() {
        let root = temp_root("list");
        let copy = LocalCopy::open(&root).unwrap();
        copy.write(
            "Casa/Reforma- 1.md",
            b"---\nupdated: 2026-12-15T17:20:40-03:00\n---\n# Sala\n\nPintar de **branco**.\n",
        )
        .unwrap();
        copy.write("Casa/solta.md", b"fora do estado").unwrap();
        let mut state = State::default();
        state.files.insert(
            "Casa/Reforma: 1.md".into(),
            Tracked {
                local: "Casa/Reforma- 1.md".into(),
                etag: None,
                modified: Some("Wed, 16 Dec 2026 17:00:00 GMT".into()),
            },
        );
        copy.save_state(&state).unwrap();
        assert_eq!(
            copy.list().notes,
            [ListedNote {
                path: "Casa/Reforma: 1.md".into(),
                notebook: "Casa".into(),
                title: "Reforma: 1".into(),
                tags: vec![],
                snippet: "Sala Pintar de branco.".into(),
                updated: Some("2026-12-15T17:20:40-03:00".into()),
                modified: Some("Wed, 16 Dec 2026 17:00:00 GMT".into()),
            }]
        );
        assert_eq!(
            copy.note_body("Casa/Reforma: 1.md").unwrap(),
            "# Sala\n\nPintar de **branco**.\n"
        );
        // Only notes of the state: the screen cannot ask for any file.
        for bad in ["Casa/solta.md", "../settings.json", ".donote/state.json"] {
            assert!(copy.note_body(bad).is_err(), "{bad}");
        }
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn a_state_from_the_previous_version_still_opens() {
        let root = temp_root("state-0.2");
        let copy = LocalCopy::open(&root).unwrap();
        let old = br#"{"v":1,"files":{"a.md":{"local":"a.md","etag":"e1"}},"notebooks":["Casa"],"source":"x"}"#;
        write_atomic(&root.join(STATE_DIR).join(STATE_FILE), old).unwrap();
        assert_eq!(copy.state().files["a.md"].modified, None);
        assert!(copy.state().notebooks.contains("Casa"));
        fs::remove_dir_all(root).unwrap();
    }

    /// Child side of the crash test: keeps replacing one file until killed.
    #[test]
    #[ignore = "run by crash_in_the_middle_of_a_write_never_corrupts"]
    fn crash_child_writer() {
        let Some(dir) = std::env::var_os("DONOTE_CRASH_DIR") else {
            return;
        };
        let copy = LocalCopy::open(PathBuf::from(dir)).unwrap();
        let versions = [vec![b'a'; CRASH_SIZE], vec![b'b'; CRASH_SIZE]];
        copy.write("Notas/vivo.md", b"o filho rodou").unwrap();
        for version in versions.iter().cycle() {
            copy.write("Notas/grande.md", version).unwrap();
        }
    }

    const CRASH_SIZE: usize = 4 * 1024 * 1024;

    #[test]
    fn crash_in_the_middle_of_a_write_never_corrupts() {
        let root = temp_root("crash");
        let copy = LocalCopy::open(&root).unwrap();
        copy.write("Notas/grande.md", &vec![b'a'; CRASH_SIZE])
            .unwrap();
        for round in 0..3u64 {
            let mut child = std::process::Command::new(std::env::current_exe().unwrap())
                .args([
                    "--exact",
                    "store::tests::crash_child_writer",
                    "--ignored",
                    "--nocapture",
                ])
                .env("DONOTE_CRASH_DIR", &root)
                .stdout(std::process::Stdio::null())
                .stderr(std::process::Stdio::null())
                .spawn()
                .unwrap();
            // A busy machine takes a while to start it; only then does the
            // moment of the crash count.
            let started = std::time::Instant::now();
            while !copy.exists("Notas/vivo.md") && started.elapsed().as_secs() < 30 {
                std::thread::sleep(std::time::Duration::from_millis(10));
            }
            std::thread::sleep(std::time::Duration::from_millis(100 + 150 * round));
            child.kill().unwrap();
            child.wait().unwrap();
            let copy = LocalCopy::open(&root).unwrap();
            assert!(copy.exists("Notas/vivo.md"), "the writer never ran");
            copy.remove("Notas/vivo.md").unwrap();
            let bytes = copy.read("Notas/grande.md").unwrap();
            assert_eq!(bytes.len(), CRASH_SIZE, "round {round}: half a file");
            assert!(
                bytes.iter().all(|b| *b == b'a') || bytes.iter().all(|b| *b == b'b'),
                "round {round}: mixed versions"
            );
        }
        fs::remove_dir_all(root).unwrap();
    }
}

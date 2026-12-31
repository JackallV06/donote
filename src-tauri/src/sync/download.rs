//! First part of the sync (story 0.2-04): bring the notes folder of the
//! Nextcloud into the local copy (docs/03, "Abrir o app", steps 3 and 4).
//!
//! Notebooks and notes are walked with PROPFIND (`Depth: 1`, folder by
//! folder); a note whose ETag matches the local copy is not downloaded again;
//! 8 downloads run at a time. What the DoNote does not recognize stays only in
//! the Nextcloud (rule 3). A note gone from the Nextcloud leaves the local copy.
//! Runs only with nothing pending (`push` goes first), so it never undoes or
//! loses a change made here (rule 5).

use std::collections::BTreeSet;
use std::future::Future;

use futures_util::stream::{self, StreamExt};

use crate::notes::folder::{Kind, kind_of};
use crate::notes::format::{self, CONTROL_FILE, FolderFormat};
use crate::store::{LocalCopy, Tracked};
use crate::webdav::{Client, DavError, DavPath, Depth, Download, Entry, Put};

/// Downloads at a time (docs/03).
pub const PARALLEL: usize = 8;
/// The state is saved every this many notes, so a stop keeps most of the work.
const SAVE_EVERY: usize = 50;

/// What the download needs from the Nextcloud; the WebDAV client in the app,
/// a fake in the tests.
pub trait Remote {
    fn list(&self, path: &DavPath) -> impl Future<Output = Result<Vec<Entry>, DavError>>;
    fn fetch(&self, path: &DavPath) -> impl Future<Output = Result<Download, DavError>>;
    /// Creates a file; one already there is `PreconditionFailed`.
    fn create(&self, path: &DavPath, body: Vec<u8>) -> impl Future<Output = Result<(), DavError>>;
}

impl Remote for Client {
    async fn list(&self, path: &DavPath) -> Result<Vec<Entry>, DavError> {
        self.propfind(path, Depth::One).await
    }

    async fn fetch(&self, path: &DavPath) -> Result<Download, DavError> {
        self.get(path).await
    }

    async fn create(&self, path: &DavPath, body: Vec<u8>) -> Result<(), DavError> {
        self.put(path, body, Put::Create).await.map(|_| ())
    }
}

/// "Baixando 120 de 312 notas…" (docs/07, "Tempo de espera").
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, specta::Type)]
pub struct Progress {
    pub done: u32,
    pub total: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct Summary {
    pub downloaded: usize,
    pub unchanged: usize,
    pub removed: usize,
}

#[derive(Debug)]
pub enum DownloadError {
    Remote(DavError),
    /// A newer DoNote changed the folder (docs/14, section 4).
    NewerFormat,
    /// The copy has changes to send to another folder: it is not emptied
    /// (rule 5).
    OtherFolder,
    Disk,
}

impl From<DavError> for DownloadError {
    fn from(e: DavError) -> Self {
        Self::Remote(e)
    }
}

#[derive(Default)]
struct Walk {
    notes: Vec<RemoteNote>,
    notebooks: BTreeSet<String>,
    /// The control file, when the folder has one.
    control: Option<Vec<u8>>,
}

struct RemoteNote {
    path: DavPath,
    key: String,
    etag: Option<String>,
    modified: Option<String>,
}

/// Brings the folder `source` (server, user and folder) into `copy`,
/// reporting progress as notes arrive. A copy of another folder is emptied
/// first; a folder a newer DoNote changed is not brought (docs/14, section 4).
pub async fn download_all(
    remote: &impl Remote,
    copy: &LocalCopy,
    source: &str,
    mut progress: impl FnMut(Progress),
) -> Result<Summary, DownloadError> {
    let Walk {
        notes,
        notebooks,
        control,
    } = walk(remote).await?;
    let mut state = copy.state();
    if state.source.as_deref() != Some(source) {
        if !state.pending.is_empty() {
            return Err(DownloadError::OtherFolder);
        }
        for tracked in std::mem::take(&mut state.files).into_values() {
            copy.remove(&tracked.local)
                .map_err(|_| DownloadError::Disk)?;
        }
        state.notebooks.clear();
        state.order.clear();
        state.source = Some(source.to_string());
        copy.save_state(&state).map_err(|_| DownloadError::Disk)?;
    }
    // A folder of a newer version is left alone, and so is what is here of it.
    check_format(control.as_deref())?;
    state.notebooks = notebooks;
    let mut summary = Summary::default();
    let total = u32::try_from(notes.len()).unwrap_or(u32::MAX);
    let mut done = 0u32;
    progress(Progress { done, total });

    let seen: BTreeSet<String> = notes.iter().map(|n| n.key.clone()).collect();
    let mut to_fetch = Vec::new();
    for note in notes {
        let known = state.files.get_mut(&note.key);
        let unchanged = note.etag.is_some()
            && known.is_some_and(|t| {
                // A copy made by v0.2 has no dates yet.
                t.modified.clone_from(&note.modified);
                t.etag == note.etag && copy.exists(&t.local)
            });
        if unchanged {
            summary.unchanged += 1;
            done += 1;
        } else {
            to_fetch.push(note);
        }
    }
    progress(Progress { done, total });

    let mut fetched = stream::iter(to_fetch)
        .map(|note| async move {
            let result = remote.fetch(&note.path).await;
            (note, result)
        })
        .buffer_unordered(PARALLEL);
    while let Some((note, result)) = fetched.next().await {
        let download = result?;
        let local = state.local_path_for(&note.key);
        copy.write(&local, &download.body)
            .map_err(|_| DownloadError::Disk)?;
        let etag = download.etag.map(|e| e.as_str().to_string()).or(note.etag);
        let modified = note.modified;
        state.files.insert(
            note.key,
            Tracked {
                local,
                etag,
                modified,
            },
        );
        summary.downloaded += 1;
        done += 1;
        progress(Progress { done, total });
        if summary.downloaded % SAVE_EVERY == 0 {
            copy.save_state(&state).map_err(|_| DownloadError::Disk)?;
        }
    }

    let gone: Vec<String> = state
        .files
        .keys()
        .filter(|k| !seen.contains(*k))
        .cloned()
        .collect();
    for key in gone {
        if let Some(tracked) = state.files.remove(&key) {
            copy.remove(&tracked.local)
                .map_err(|_| DownloadError::Disk)?;
            summary.removed += 1;
        }
    }
    copy.save_state(&state).map_err(|_| DownloadError::Disk)?;
    Ok(summary)
}

/// Before the first write in the folder: makes sure it says its format, and
/// refuses one a newer DoNote changed. An existing control file is never
/// replaced.
pub async fn ensure_format(remote: &impl Remote) -> Result<(), DownloadError> {
    let path = DavPath::parse(CONTROL_FILE).map_err(|_| DavError::Unexpected)?;
    let found = match remote.fetch(&path).await {
        Ok(download) => download,
        Err(DavError::NotFound) => match remote.create(&path, format::control_file()).await {
            Ok(()) => return Ok(()),
            // Another computer wrote it in the meantime: what it says counts.
            Err(DavError::PreconditionFailed) => remote.fetch(&path).await?,
            Err(e) => return Err(e.into()),
        },
        Err(e) => return Err(e.into()),
    };
    check_format(Some(&found.body))
}

fn check_format(control: Option<&[u8]>) -> Result<(), DownloadError> {
    match format::read(control) {
        FolderFormat::Known(_) => Ok(()),
        FolderFormat::Newer => Err(DownloadError::NewerFormat),
    }
}

/// Every note of the folder, notebook by notebook.
async fn walk(remote: &impl Remote) -> Result<Walk, DavError> {
    let mut found = Walk::default();
    let mut folders = vec![DavPath::root()];
    while let Some(folder) = folders.pop() {
        for entry in remote.list(&folder).await? {
            if entry.path == folder {
                continue;
            }
            let Some(name) = entry.path.name() else {
                continue;
            };
            match kind_of(name, entry.is_collection, folder.is_root()) {
                Kind::Notebook => {
                    found.notebooks.insert(entry.path.segments().join("/"));
                    folders.push(entry.path);
                }
                Kind::Note => found.notes.push(RemoteNote {
                    key: entry.path.segments().join("/"),
                    etag: entry.etag.map(|e| e.as_str().to_string()),
                    modified: entry.last_modified,
                    path: entry.path,
                }),
                Kind::Control => match remote.fetch(&entry.path).await {
                    Ok(download) => found.control = Some(download.body),
                    // Deleted since the listing.
                    Err(DavError::NotFound) => {}
                    Err(e) => return Err(e),
                },
                Kind::Attachments | Kind::Trash | Kind::Unknown => {}
            }
        }
    }
    Ok(found)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::webdav::Etag;
    use std::cell::RefCell;
    use std::collections::BTreeMap;
    use std::path::PathBuf;

    /// A Nextcloud folder in memory: path → (is folder, ETag, body).
    #[derive(Default)]
    struct Fake {
        items: BTreeMap<String, (bool, String, Vec<u8>)>,
        created: RefCell<BTreeMap<String, Vec<u8>>>,
        /// What another computer creates just before this one.
        first: Option<Vec<u8>>,
        fetched: RefCell<Vec<String>>,
        fail: Option<DavError>,
    }

    impl Fake {
        fn folder(mut self, path: &str) -> Self {
            self.items
                .insert(path.into(), (true, "\"d\"".into(), vec![]));
            self
        }
        fn file(mut self, path: &str, etag: &str, body: &str) -> Self {
            self.items
                .insert(path.into(), (false, format!("\"{etag}\""), body.into()));
            self
        }
        fn entry(path: &str, (is_dir, etag, _): &(bool, String, Vec<u8>)) -> Entry {
            Entry {
                path: DavPath::parse(path).unwrap(),
                is_collection: *is_dir,
                etag: Etag::new(etag),
                last_modified: None,
                size: None,
                file_id: None,
                shared: false,
            }
        }
    }

    impl Remote for Fake {
        async fn list(&self, path: &DavPath) -> Result<Vec<Entry>, DavError> {
            if let Some(e) = self.fail {
                return Err(e);
            }
            let parent = path.segments().join("/");
            let mut out = vec![Entry {
                path: path.clone(),
                is_collection: true,
                etag: None,
                last_modified: None,
                size: None,
                file_id: None,
                shared: false,
            }];
            for (p, item) in &self.items {
                let (dir, _) = p.rsplit_once('/').unwrap_or(("", p));
                if dir == parent {
                    out.push(Self::entry(p, item));
                }
            }
            Ok(out)
        }

        async fn fetch(&self, path: &DavPath) -> Result<Download, DavError> {
            let key = path.segments().join("/");
            self.fetched.borrow_mut().push(key.clone());
            if let Some(body) = self.created.borrow().get(&key) {
                return Ok(Download {
                    body: body.clone(),
                    etag: None,
                });
            }
            let (_, etag, body) = self.items.get(&key).ok_or(DavError::NotFound)?;
            Ok(Download {
                body: body.clone(),
                etag: Etag::new(etag),
            })
        }

        async fn create(&self, path: &DavPath, body: Vec<u8>) -> Result<(), DavError> {
            if let Some(e) = self.fail {
                return Err(e);
            }
            let key = path.segments().join("/");
            let mut created = self.created.borrow_mut();
            if let Some(other) = &self.first {
                created.insert(key.clone(), other.clone());
            }
            if created.contains_key(&key) || self.items.contains_key(&key) {
                return Err(DavError::PreconditionFailed);
            }
            created.insert(key, body);
            Ok(())
        }
    }

    const SOURCE: &str = "https://nuvem.exemplo.com.br/ana/Notas";

    #[test]
    fn a_copy_of_another_folder_is_emptied_first() {
        let copy = temp_copy("source");
        run(&obsidian_like(), &copy);
        let other = Fake::default().file("Outra.md", "o", "outra");
        let mut seen = Vec::new();
        tokio_test_block_on(download_all(&other, &copy, "outra/pasta", |p| seen.push(p))).unwrap();
        assert!(!copy.exists("Notas/Ideias.md"));
        assert_eq!(copy.read("Outra.md").unwrap(), b"outra");
        std::fs::remove_dir_all(copy.root()).unwrap();
    }

    fn temp_copy(name: &str) -> LocalCopy {
        let dir: PathBuf =
            std::env::temp_dir().join(format!("donote-download-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        LocalCopy::open(dir).unwrap()
    }

    fn run(remote: &Fake, copy: &LocalCopy) -> (Summary, Vec<Progress>) {
        let mut seen = Vec::new();
        let summary =
            tokio_test_block_on(download_all(remote, copy, SOURCE, |p| seen.push(p))).unwrap();
        (summary, seen)
    }

    fn tokio_test_block_on<F: Future>(f: F) -> F::Output {
        tokio::runtime::Builder::new_current_thread()
            .build()
            .unwrap()
            .block_on(f)
    }

    fn obsidian_like() -> Fake {
        Fake::default()
            .folder(".obsidian")
            .file(".obsidian/app.json", "o1", "{}")
            .file("Bem-vindo.md", "b1", "# Bem-vindo")
            .folder("Notas")
            .file("Notas/Ideias.md", "i1", "ideias")
            .file("Notas/rascunho.txt", "r1", "fora do formato")
            .folder("Projetos")
            .folder("Projetos/Casa")
            .file("Projetos/Casa/Reforma.md", "c1", "pintar")
            .folder("anexos")
            .file("anexos/foto.png", "f1", "png")
    }

    #[test]
    fn brings_notes_and_notebooks_and_nothing_else() {
        let remote = obsidian_like();
        let copy = temp_copy("first");
        let (summary, progress) = run(&remote, &copy);
        assert_eq!(summary.downloaded, 3);
        assert_eq!(copy.read("Projetos/Casa/Reforma.md").unwrap(), b"pintar");
        assert!(!copy.exists("Notas/rascunho.txt"));
        assert!(!copy.exists(".obsidian/app.json"));
        let notebooks: Vec<String> = copy.state().notebooks.into_iter().collect();
        assert_eq!(notebooks, ["Notas", "Projetos", "Projetos/Casa"]);
        assert_eq!(progress.first(), Some(&Progress { done: 0, total: 3 }));
        assert_eq!(progress.last(), Some(&Progress { done: 3, total: 3 }));
        std::fs::remove_dir_all(copy.root()).unwrap();
    }

    #[test]
    fn downloads_again_only_what_changed_and_drops_what_is_gone() {
        let copy = temp_copy("again");
        run(&obsidian_like(), &copy);
        let changed = obsidian_like()
            .file("Notas/Ideias.md", "i2", "ideias novas")
            .file("Projetos/Casa/Reforma.md", "c1", "");
        let mut changed = changed;
        changed.items.remove("Bem-vindo.md");
        let (summary, _) = run(&changed, &copy);
        assert_eq!(changed.fetched.borrow().as_slice(), ["Notas/Ideias.md"]);
        assert_eq!(summary.unchanged, 1);
        assert_eq!(summary.removed, 1);
        assert_eq!(copy.read("Notas/Ideias.md").unwrap(), b"ideias novas");
        assert!(!copy.exists("Bem-vindo.md"));
        std::fs::remove_dir_all(copy.root()).unwrap();
    }

    #[test]
    fn a_folder_of_a_newer_version_leaves_the_copy_as_it_is() {
        let copy = temp_copy("newer");
        run(&obsidian_like(), &copy);
        let before = copy.state();
        let newer = Fake::default()
            .file(CONTROL_FILE, "f2", r#"{"format_version": 2}"#)
            .file("Notas.md", "n", "outro formato");
        let result = tokio_test_block_on(download_all(&newer, &copy, SOURCE, |_| {}));
        assert!(matches!(result, Err(DownloadError::NewerFormat)));
        assert_eq!(copy.state(), before);
        assert_eq!(copy.read("Notas/Ideias.md").unwrap(), b"ideias");
        assert!(!copy.exists("Notas.md"));
        std::fs::remove_dir_all(copy.root()).unwrap();
    }

    #[test]
    fn a_newer_folder_never_shows_the_notes_of_the_previous_one() {
        let copy = temp_copy("newer-other");
        run(&obsidian_like(), &copy);
        let newer = Fake::default().file(CONTROL_FILE, "f2", r#"{"format_version": 2}"#);
        let result = tokio_test_block_on(download_all(&newer, &copy, "outra/pasta", |_| {}));
        assert!(matches!(result, Err(DownloadError::NewerFormat)));
        assert!(copy.list().notes.is_empty());
        assert!(copy.list().notebooks.is_empty());
        std::fs::remove_dir_all(copy.root()).unwrap();
    }

    #[test]
    fn a_folder_of_this_version_comes_down_without_the_control_file() {
        let copy = temp_copy("v1");
        let mut remote = obsidian_like();
        remote = remote.file(CONTROL_FILE, "f1", r#"{"format_version": 1}"#);
        let (summary, _) = run(&remote, &copy);
        assert_eq!(summary.downloaded, 3);
        assert!(!copy.exists(CONTROL_FILE));
        std::fs::remove_dir_all(copy.root()).unwrap();
    }

    #[test]
    fn the_first_write_says_the_format_once() {
        let remote = obsidian_like();
        tokio_test_block_on(ensure_format(&remote)).unwrap();
        assert_eq!(
            remote.created.borrow().get(CONTROL_FILE),
            Some(&format::control_file())
        );
        tokio_test_block_on(ensure_format(&remote)).unwrap();
        assert_eq!(remote.created.borrow().len(), 1);
    }

    #[test]
    fn never_writes_in_a_folder_of_a_newer_version() {
        let newer = Fake::default().file(CONTROL_FILE, "f2", r#"{"format_version": 2}"#);
        let result = tokio_test_block_on(ensure_format(&newer));
        assert!(matches!(result, Err(DownloadError::NewerFormat)));
        assert!(newer.created.borrow().is_empty());
    }

    #[test]
    fn two_computers_writing_first_at_the_same_time() {
        for (other, ok) in [(1, true), (2, false)] {
            let remote = Fake {
                first: Some(format!(r#"{{"format_version": {other}}}"#).into_bytes()),
                ..Fake::default()
            };
            let result = tokio_test_block_on(ensure_format(&remote));
            assert_eq!(result.is_ok(), ok, "the other computer wrote {other}");
        }
    }

    #[test]
    fn without_connection_the_format_stays_unknown() {
        let offline = Fake {
            fail: Some(DavError::NoConnection),
            ..Fake::default()
        };
        assert!(matches!(
            tokio_test_block_on(ensure_format(&offline)),
            Err(DownloadError::Remote(DavError::NoConnection))
        ));
    }

    #[test]
    fn a_name_this_system_refuses_gets_a_local_one() {
        let remote = Fake::default()
            .folder("Notas")
            .file("Notas/Reunião: 9h?.md", "x", "pauta");
        let copy = temp_copy("names");
        run(&remote, &copy);
        assert_eq!(copy.read("Notas/Reunião- 9h-.md").unwrap(), b"pauta");
        let state = copy.state();
        assert_eq!(
            state.files["Notas/Reunião: 9h?.md"].local,
            "Notas/Reunião- 9h-.md"
        );
        std::fs::remove_dir_all(copy.root()).unwrap();
    }

    #[test]
    fn without_connection_the_local_copy_stays() {
        let copy = temp_copy("offline");
        run(&obsidian_like(), &copy);
        let offline = Fake {
            fail: Some(DavError::NoConnection),
            ..Fake::default()
        };
        let result = tokio_test_block_on(download_all(&offline, &copy, SOURCE, |_| {}));
        assert!(matches!(
            result,
            Err(DownloadError::Remote(DavError::NoConnection))
        ));
        assert_eq!(copy.read("Notas/Ideias.md").unwrap(), b"ideias");
        std::fs::remove_dir_all(copy.root()).unwrap();
    }
}

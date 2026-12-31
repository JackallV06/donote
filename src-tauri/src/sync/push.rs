//! Sends to the Nextcloud what changed here (docs/03, "Salvar"), in order.
//!
//! A change leaves the queue only after the Nextcloud has it. Each one can be
//! sent again: when the app stopped between the answer and the queue, the
//! second try finds the work done.

use std::future::Future;

use futures_util::stream::{self, StreamExt, TryStreamExt};

use super::download::{DownloadError, PARALLEL, Remote, ensure_format};
use crate::notes::document::Note;
use crate::notes::folder::{Kind, kind_of};
use crate::store::LocalCopy;
use crate::store::notebooks::{NotebookError, Pending};
use crate::webdav::{Client, DavError, DavPath, Depth, Etag, Put};

/// What sending needs besides reading.
pub trait RemoteFolder: Remote {
    fn make_folder(&self, path: &DavPath) -> impl Future<Output = Result<(), DavError>>;
    /// Never over something else: that is `PreconditionFailed`.
    fn relocate(&self, from: &DavPath, to: &DavPath) -> impl Future<Output = Result<(), DavError>>;
    /// Replaces the version `etag`; another one is `PreconditionFailed`.
    fn replace(
        &self,
        path: &DavPath,
        body: Vec<u8>,
        etag: &Etag,
    ) -> impl Future<Output = Result<(), DavError>>;
    fn exists(&self, path: &DavPath) -> impl Future<Output = Result<bool, DavError>>;
}

impl RemoteFolder for Client {
    async fn make_folder(&self, path: &DavPath) -> Result<(), DavError> {
        self.mkcol(path).await
    }

    async fn relocate(&self, from: &DavPath, to: &DavPath) -> Result<(), DavError> {
        self.rename(from, to).await
    }

    async fn replace(&self, path: &DavPath, body: Vec<u8>, etag: &Etag) -> Result<(), DavError> {
        self.put(path, body, Put::Replace(etag)).await.map(|_| ())
    }

    async fn exists(&self, path: &DavPath) -> Result<bool, DavError> {
        match self.propfind(path, Depth::Zero).await {
            Ok(_) => Ok(true),
            Err(DavError::NotFound) => Ok(false),
            Err(e) => Err(e),
        }
    }
}

fn parse(path: &str) -> Result<DavPath, DownloadError> {
    DavPath::parse(path).map_err(|_| DavError::Unexpected.into())
}

fn local(e: NotebookError) -> DownloadError {
    debug_assert_eq!(e, NotebookError::Disk);
    DownloadError::Disk
}

/// Sends every pending change of the folder `source`. `changing` guards the
/// copy and is held only while it is written, never during a request, so the
/// user keeps working.
pub async fn send_pending(
    remote: &impl RemoteFolder,
    copy: &LocalCopy,
    changing: &tokio::sync::Mutex<()>,
    source: &str,
) -> Result<(), DownloadError> {
    let mut format_checked = false;
    loop {
        let state = copy.state();
        let Some(change) = state.pending.first() else {
            return Ok(());
        };
        if state.source.as_deref() != Some(source) {
            return Err(DownloadError::OtherFolder);
        }
        if !format_checked {
            ensure_format(remote).await?;
            format_checked = true;
        }
        let sent = send(remote, change).await?;
        // The first one is still the same: only this function takes from the
        // queue, and new changes join at the end.
        let _changing = changing.lock().await;
        match (sent, change) {
            (Sent::Done, _) => copy.first_pending_done().map_err(|_| DownloadError::Disk)?,
            (Sent::NameTaken, Pending::TrashNotebook { .. }) => copy
                .redirect_first_trash()
                .map_err(|_| DownloadError::Disk)?,
            (Sent::NameTaken, _) => copy.rename_first_move().map_err(local)?,
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
enum Sent {
    Done,
    /// Something else has the name at the destination.
    NameTaken,
}

async fn send(remote: &impl RemoteFolder, change: &Pending) -> Result<Sent, DownloadError> {
    match change {
        Pending::CreateNotebook { path } => {
            make_folders(remote, &parse(path)?).await?;
            Ok(Sent::Done)
        }
        Pending::MoveNotebook { from, to } => {
            Ok(relocate(remote, &parse(from)?, &parse(to)?).await?)
        }
        Pending::TrashNotebook { path, into, at } => {
            let into = parse(into)?;
            let sent = relocate(remote, &parse(path)?, &into).await?;
            if sent == Sent::Done {
                date_notes(remote, into, at).await?;
            }
            Ok(sent)
        }
    }
}

/// The folder and the ones above it; what is there already stays.
async fn make_folders(remote: &impl RemoteFolder, path: &DavPath) -> Result<(), DavError> {
    let mut folder = DavPath::root();
    for name in path.segments() {
        folder = folder.child(name).map_err(|_| DavError::Unexpected)?;
        match remote.make_folder(&folder).await {
            Ok(()) | Err(DavError::AlreadyExists) => {}
            Err(e) => return Err(e),
        }
    }
    Ok(())
}

async fn relocate(
    remote: &impl RemoteFolder,
    from: &DavPath,
    to: &DavPath,
) -> Result<Sent, DavError> {
    let mut result = remote.relocate(from, to).await;
    if result == Err(DavError::ParentNotFound) {
        let above = &to.segments()[..to.segments().len().saturating_sub(1)];
        let parent = DavPath::parse(&above.join("/")).map_err(|_| DavError::Unexpected)?;
        make_folders(remote, &parent).await?;
        result = remote.relocate(from, to).await;
    }
    match result {
        Ok(()) => Ok(Sent::Done),
        // Sent before, and the answer was lost.
        Err(DavError::PreconditionFailed) if !remote.exists(from).await? => Ok(Sent::Done),
        Err(DavError::PreconditionFailed) => Ok(Sent::NameTaken),
        // Another computer renamed or deleted it first: what is there counts,
        // and the download that follows shows it.
        Err(DavError::NotFound) => Ok(Sent::Done),
        Err(e) => Err(e),
    }
}

/// Writes the date of the deletion in every note of a notebook in the trash
/// (docs/04, "Lixeira"). One that has a date keeps it; a file that is not
/// readable text stays as it is.
async fn date_notes(remote: &impl RemoteFolder, folder: DavPath, at: &str) -> Result<(), DavError> {
    let mut notes = Vec::new();
    let mut folders = vec![folder];
    while let Some(folder) = folders.pop() {
        let entries = match remote.list(&folder).await {
            Ok(entries) => entries,
            // Restored or emptied by another computer.
            Err(DavError::NotFound) => continue,
            Err(e) => return Err(e),
        };
        for entry in entries.into_iter().filter(|e| e.path != folder) {
            match entry
                .path
                .name()
                .map(|n| kind_of(n, entry.is_collection, false))
            {
                Some(Kind::Notebook) => folders.push(entry.path),
                Some(Kind::Note) => notes.push(entry.path),
                _ => {}
            }
        }
    }
    stream::iter(notes)
        .map(|path| async move {
            let found = match remote.fetch(&path).await {
                Err(DavError::NotFound) => return Ok(()),
                found => found?,
            };
            let (Ok(text), Some(etag)) = (String::from_utf8(found.body), found.etag) else {
                return Ok(());
            };
            let mut note = Note::parse(&text);
            if note.meta().deleted.is_some() {
                return Ok(());
            }
            note.set_field("deleted", at);
            remote
                .replace(&path, note.render().into_bytes(), &etag)
                .await
        })
        .buffer_unordered(PARALLEL)
        .try_collect()
        .await
}

#[cfg(test)]
pub mod tests {
    use super::*;
    use crate::store::{State, Tracked};
    use crate::sync::download::download_all;
    use crate::webdav::{Download, Entry};
    use std::cell::{Cell, RefCell};
    use std::collections::BTreeMap;

    pub const SOURCE: &str = "nuvem/ana/DoNote";
    const AT: &str = "2026-12-31T11:00:00-03:00";

    /// A Nextcloud folder in memory that changes; `None` is a folder.
    #[derive(Default)]
    pub struct Cloud {
        items: RefCell<BTreeMap<String, Option<String>>>,
        /// Requests that still work before the connection fails.
        budget: Cell<Option<u32>>,
        /// The next move happens, but its answer is lost.
        lose_answer: Cell<bool>,
        /// Listing takes an hour.
        pub slow: Cell<bool>,
    }

    impl Cloud {
        fn new(items: &[(&str, Option<&str>)]) -> Self {
            let cloud = Self::default();
            for (path, body) in items {
                cloud
                    .items
                    .borrow_mut()
                    .insert(path.to_string(), body.map(String::from));
            }
            cloud
        }
        fn spend(&self) -> Result<(), DavError> {
            match self.budget.get() {
                Some(0) => Err(DavError::NoConnection),
                Some(n) => {
                    self.budget.set(Some(n - 1));
                    Ok(())
                }
                None => Ok(()),
            }
        }
        pub fn has(&self, path: &str) -> bool {
            path.is_empty() || self.items.borrow().contains_key(path)
        }
        fn body(&self, path: &str) -> String {
            self.items.borrow()[path].clone().expect("a file")
        }
        fn paths(&self) -> Vec<String> {
            self.items.borrow().keys().cloned().collect()
        }
    }

    fn key(path: &DavPath) -> String {
        path.segments().join("/")
    }
    fn parent(path: &str) -> &str {
        path.rsplit_once('/').map_or("", |(p, _)| p)
    }
    fn etag(body: &str) -> Option<Etag> {
        Etag::new(&format!("\"{}-{}\"", body.len(), body.starts_with("---")))
    }

    impl Remote for Cloud {
        async fn list(&self, path: &DavPath) -> Result<Vec<Entry>, DavError> {
            if self.slow.get() {
                tokio::time::sleep(std::time::Duration::from_secs(3600)).await;
            }
            self.spend()?;
            let folder = key(path);
            if !self.has(&folder) {
                return Err(DavError::NotFound);
            }
            let items = self.items.borrow();
            Ok(items
                .iter()
                .filter(|(p, _)| parent(p) == folder)
                .map(|(p, body)| Entry {
                    path: DavPath::parse(p).unwrap(),
                    is_collection: body.is_none(),
                    etag: body.as_deref().and_then(etag),
                    last_modified: None,
                    size: None,
                    file_id: None,
                    shared: false,
                })
                .collect())
        }
        async fn fetch(&self, path: &DavPath) -> Result<Download, DavError> {
            self.spend()?;
            let items = self.items.borrow();
            let body = items.get(&key(path)).ok_or(DavError::NotFound)?;
            let body = body.clone().ok_or(DavError::Unexpected)?;
            Ok(Download {
                etag: etag(&body),
                body: body.into_bytes(),
            })
        }
        async fn create(&self, path: &DavPath, body: Vec<u8>) -> Result<(), DavError> {
            self.spend()?;
            if self.has(&key(path)) {
                return Err(DavError::PreconditionFailed);
            }
            let body = String::from_utf8(body).unwrap();
            self.items.borrow_mut().insert(key(path), Some(body));
            Ok(())
        }
    }

    impl RemoteFolder for Cloud {
        async fn make_folder(&self, path: &DavPath) -> Result<(), DavError> {
            self.spend()?;
            let path = key(path);
            if self.has(&path) {
                return Err(DavError::AlreadyExists);
            }
            if !self.has(parent(&path)) {
                return Err(DavError::ParentNotFound);
            }
            self.items.borrow_mut().insert(path, None);
            Ok(())
        }
        // The order of the checks is the Nextcloud's: destination first.
        async fn relocate(&self, from: &DavPath, to: &DavPath) -> Result<(), DavError> {
            self.spend()?;
            let (from, to) = (key(from), key(to));
            if self.has(&to) {
                return Err(DavError::PreconditionFailed);
            }
            if !self.has(parent(&to)) {
                return Err(DavError::ParentNotFound);
            }
            if !self.has(&from) {
                return Err(DavError::NotFound);
            }
            let mut items = self.items.borrow_mut();
            *items = std::mem::take(&mut *items)
                .into_iter()
                .map(|(p, body)| match p.strip_prefix(&from) {
                    Some(rest) if rest.is_empty() || rest.starts_with('/') => {
                        (format!("{to}{rest}"), body)
                    }
                    _ => (p, body),
                })
                .collect();
            if self.lose_answer.take() {
                return Err(DavError::NoConnection);
            }
            Ok(())
        }
        async fn replace(&self, path: &DavPath, body: Vec<u8>, old: &Etag) -> Result<(), DavError> {
            self.spend()?;
            if etag(&self.body(&key(path))).as_ref() != Some(old) {
                return Err(DavError::PreconditionFailed);
            }
            let body = String::from_utf8(body).unwrap();
            self.items.borrow_mut().insert(key(path), Some(body));
            Ok(())
        }
        async fn exists(&self, path: &DavPath) -> Result<bool, DavError> {
            self.spend()?;
            Ok(self.has(&key(path)))
        }
    }

    pub fn cloud() -> Cloud {
        Cloud::new(&[
            ("Pessoal", None),
            ("Pessoal/Casa", None),
            ("Pessoal/Casa/Reforma.md", Some("pintar")),
            ("Pessoal/Casa/planta.pdf", Some("pdf")),
            ("Projetos", None),
            ("Projetos/a.md", Some("---\ntags: [x]\n---\na")),
        ])
    }

    pub async fn copy_of(cloud: &Cloud, name: &str) -> LocalCopy {
        let dir = std::env::temp_dir().join(format!("donote-push-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let copy = LocalCopy::open(dir).unwrap();
        download_all(cloud, &copy, SOURCE, |_| {}).await.unwrap();
        copy
    }

    async fn push(cloud: &Cloud, copy: &LocalCopy) -> Result<(), DownloadError> {
        send_pending(cloud, copy, &tokio::sync::Mutex::new(()), SOURCE).await
    }

    /// After sending, a download finds nothing to change.
    async fn assert_same(cloud: &Cloud, copy: &LocalCopy) {
        let before = copy.list();
        let summary = download_all(cloud, copy, SOURCE, |_| {}).await.unwrap();
        assert_eq!((summary.downloaded, summary.removed), (0, 0));
        assert_eq!(copy.list(), before);
        std::fs::remove_dir_all(copy.root()).unwrap();
    }

    #[tokio::test]
    async fn everything_done_offline_goes_up_in_order() {
        let cloud = cloud();
        let copy = copy_of(&cloud, "order").await;
        copy.create_notebook("", "Trabalho").unwrap();
        copy.move_notebook("Projetos", "Trabalho", "Projetos", None)
            .unwrap();
        copy.move_notebook("Trabalho", "", "Ofício", None).unwrap();
        copy.create_notebook("Ofício/Projetos", "Novo").unwrap();
        push(&cloud, &copy).await.unwrap();
        assert!(copy.state().pending.is_empty());
        for path in ["Ofício", "Ofício/Projetos/a.md", "Ofício/Projetos/Novo"] {
            assert!(cloud.has(path), "{path}");
        }
        assert!(!cloud.has("Projetos") && !cloud.has("Trabalho"));
        assert!(cloud.has(".donote.json"), "the format goes first (D76)");
        assert_same(&cloud, &copy).await;
    }

    #[tokio::test]
    async fn the_trash_gets_the_whole_notebook_and_the_date() {
        let cloud = cloud();
        let copy = copy_of(&cloud, "trash").await;
        copy.trash_notebook("Pessoal/Casa", AT).unwrap();
        copy.trash_notebook("Projetos", AT).unwrap();
        push(&cloud, &copy).await.unwrap();
        assert_eq!(
            cloud.body(".lixeira/Pessoal/Casa/Reforma.md"),
            format!("---\ndeleted: {AT}\n---\npintar")
        );
        assert_eq!(
            cloud.body(".lixeira/Projetos/a.md"),
            format!("---\ntags: [x]\ndeleted: {AT}\n---\na")
        );
        assert_eq!(
            cloud.body(".lixeira/Pessoal/Casa/planta.pdf"),
            "pdf",
            "what the DoNote does not know goes along, untouched (rule 3)"
        );
        assert!(cloud.has("Pessoal") && !cloud.has("Pessoal/Casa"));
        assert_same(&cloud, &copy).await;
    }

    #[tokio::test]
    async fn a_second_notebook_with_the_same_name_does_not_mix_in_the_trash() {
        let cloud = cloud();
        let copy = copy_of(&cloud, "twice").await;
        copy.trash_notebook("Projetos", AT).unwrap();
        copy.create_notebook("", "Projetos").unwrap();
        copy.trash_notebook("Projetos", AT).unwrap();
        push(&cloud, &copy).await.unwrap();
        assert!(cloud.has(".lixeira/Projetos/a.md"));
        assert!(cloud.has(".lixeira/Projetos 2"));
        assert_same(&cloud, &copy).await;
    }

    #[tokio::test]
    async fn stopping_at_any_request_and_trying_again_gives_the_same_result() {
        let run = |budget: Option<u32>| async move {
            let cloud = cloud();
            let copy = copy_of(&cloud, &format!("stop-{budget:?}")).await;
            copy.create_notebook("", "Trabalho").unwrap();
            copy.move_notebook("Projetos", "Trabalho", "P", None)
                .unwrap();
            copy.trash_notebook("Pessoal", AT).unwrap();
            cloud.budget.set(budget);
            let first = push(&cloud, &copy).await;
            cloud.budget.set(None);
            push(&cloud, &copy).await.unwrap();
            let items = cloud.items.borrow().clone();
            assert_same(&cloud, &copy).await;
            (first.is_err(), items)
        };
        let (_, whole) = run(None).await;
        let mut stops = 0;
        for budget in 0.. {
            let (stopped, items) = run(Some(budget)).await;
            assert_eq!(items, whole, "stopped after {budget} requests");
            if !stopped {
                break;
            }
            stops += 1;
        }
        assert!(stops > 5, "{stops}");
    }

    #[tokio::test]
    async fn an_answer_lost_on_the_way_is_not_a_repeated_name() {
        let cloud = cloud();
        let copy = copy_of(&cloud, "lost").await;
        copy.move_notebook("Projetos", "", "Trabalho", None)
            .unwrap();
        cloud.lose_answer.set(true);
        assert!(push(&cloud, &copy).await.is_err());
        assert_eq!(copy.state().pending.len(), 1);
        push(&cloud, &copy).await.unwrap();
        assert!(cloud.has("Trabalho/a.md") && !cloud.has("Trabalho 2"));
        assert_same(&cloud, &copy).await;
    }

    #[tokio::test]
    async fn another_computer_took_the_name_or_the_notebook() {
        let cloud = cloud();
        let copy = copy_of(&cloud, "other").await;
        copy.move_notebook("Projetos", "", "Trabalho", None)
            .unwrap();
        copy.move_notebook("Pessoal", "", "Vida", None).unwrap();
        cloud.items.borrow_mut().insert("Trabalho".into(), None);
        let pessoal = DavPath::parse("Pessoal").unwrap();
        let theirs = DavPath::parse("Dele").unwrap();
        cloud.relocate(&pessoal, &theirs).await.unwrap();
        push(&cloud, &copy).await.unwrap();
        assert!(cloud.has("Trabalho 2/a.md"), "{:?}", cloud.paths());
        download_all(&cloud, &copy, SOURCE, |_| {}).await.unwrap();
        assert_eq!(copy.note_body("Trabalho 2/a.md").unwrap(), "a");
        assert_eq!(copy.note_body("Dele/Casa/Reforma.md").unwrap(), "pintar");
        assert_same(&cloud, &copy).await;
    }

    #[tokio::test]
    async fn never_writes_in_a_newer_folder_nor_in_another_one() {
        let cloud = cloud();
        let copy = copy_of(&cloud, "newer").await;
        copy.create_notebook("", "Novo").unwrap();
        let newer = Some(r#"{"format_version": 99}"#.to_string());
        cloud
            .items
            .borrow_mut()
            .insert(".donote.json".into(), newer);
        let before = cloud.paths();
        assert!(matches!(
            push(&cloud, &copy).await,
            Err(DownloadError::NewerFormat)
        ));
        assert_eq!(cloud.paths(), before);
        assert_eq!(copy.state().pending.len(), 1, "still waiting");

        let other = Cloud::default();
        let lock = tokio::sync::Mutex::new(());
        assert!(matches!(
            send_pending(&other, &copy, &lock, "outra").await,
            Err(DownloadError::OtherFolder)
        ));
        // Nor is the copy emptied for the other folder: that would lose it.
        assert!(matches!(
            download_all(&other, &copy, "outra", |_| {}).await,
            Err(DownloadError::OtherFolder)
        ));
        assert_eq!(copy.state().pending.len(), 1);
        std::fs::remove_dir_all(copy.root()).unwrap();
    }

    #[tokio::test]
    async fn changes_follow_a_folder_renamed_in_the_nextcloud() {
        let cloud = cloud();
        let copy = copy_of(&cloud, "renamed").await;
        copy.move_notebook("Projetos", "", "Trabalho", None)
            .unwrap();
        copy.belongs_to("nuvem/ana/Outro nome").unwrap();
        let lock = tokio::sync::Mutex::new(());
        send_pending(&cloud, &copy, &lock, "nuvem/ana/Outro nome")
            .await
            .unwrap();
        assert!(cloud.has("Trabalho/a.md"));
        std::fs::remove_dir_all(copy.root()).unwrap();
    }

    #[test]
    fn a_state_of_the_first_versions_has_nothing_pending() {
        let old = r#"{"v":1,"files":{"a.md":{"local":"a.md","etag":null}},"notebooks":["N"]}"#;
        let state: State = serde_json::from_str(old).unwrap();
        assert!(state.pending.is_empty() && state.order.is_empty());
        let tracked: &Tracked = &state.files["a.md"];
        assert_eq!(tracked.local, "a.md");
    }
}

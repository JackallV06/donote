//! Every WebDAV operation and every error of docs/05 against the CI's test
//! Nextcloud (tests/nextcloud/compose.yml, D55), inside `DoNote-testes` (and a
//! folder another test account shares read-only, for the 403).
//! Errors the Nextcloud cannot be made to give on demand (423, 5xx, a server
//! that never answers) come from a tiny fake server on this computer.
//! Run with:
//!   cargo test --features integration --lib integration -- --test-threads=1

use std::time::Duration;

use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;

use super::{Client, DavError, DavPath, Depth, Etag, Put, credentials};
use crate::net;
use crate::test_support::{admin_password, random_password};

const BASE: &str = "http://127.0.0.1:8080";
const USER: &str = "donote-test";
const TEST_FOLDER: &str = "DoNote-testes";

fn path(p: &str) -> DavPath {
    DavPath::parse(p).unwrap()
}

/// A client on `DoNote-testes`, emptied first.
async fn fresh_folder(user: &str, password: &str) -> Client {
    let creds = credentials(BASE, user, password);
    let home = Client::connect(net::client(), &creds, &DavPath::root())
        .await
        .expect("connect");
    let folder = path(TEST_FOLDER);
    // The client never deletes folders (and the Nextcloud refuses `If-Match`
    // on a folder DELETE with 412), so the cleanup goes around it.
    let status = net::client()
        .delete(home.url(&folder))
        .basic_auth(user, Some(password))
        .send()
        .await
        .expect("clean test folder")
        .status()
        .as_u16();
    assert!(matches!(status, 204 | 404), "clean test folder: {status}");
    home.mkcol(&folder).await.expect("create test folder");
    Client::connect(net::client(), &creds, &folder)
        .await
        .expect("connect to test folder")
}

async fn folder_etag(client: &Client, p: &DavPath) -> Etag {
    client.propfind(p, Depth::Zero).await.expect("propfind")[0]
        .etag
        .clone()
        .expect("folder etag")
}

#[tokio::test]
async fn integration_webdav_every_operation() {
    let folder = fresh_folder(USER, &admin_password()).await;
    let notes = path("notes");

    // MKCOL, and MKCOL of what exists.
    folder.mkcol(&notes).await.expect("mkcol");
    assert_eq!(folder.mkcol(&notes).await, Err(DavError::AlreadyExists));

    // PUT create; a second create of the same name is refused (412).
    let file = path("notes/0f8fad5b-d9cb-469f-a165-70867728950e.md");
    let first = vec![1u8, 2, 3, 250];
    let etag1 = folder
        .put(&file, first.clone(), Put::Create)
        .await
        .expect("create")
        .expect("etag after create");
    assert_eq!(
        folder.put(&file, vec![9], Put::Create).await,
        Err(DavError::PreconditionFailed)
    );

    // GET returns the same bytes and ETag.
    let download = folder.get(&file).await.expect("get");
    assert_eq!(download.body, first);
    assert_eq!(download.etag.as_ref(), Some(&etag1));

    // PROPFIND Depth 0 on the file and Depth 1 on the folder.
    let entry = &folder
        .propfind(&file, Depth::Zero)
        .await
        .expect("propfind 0")[0];
    assert_eq!(entry.path, file);
    assert!(!entry.is_collection);
    assert_eq!(entry.etag.as_ref(), Some(&etag1));
    assert_eq!(entry.size, Some(4));
    assert!(entry.file_id.is_some() && entry.last_modified.is_some());
    let listing = folder
        .propfind(&notes, Depth::One)
        .await
        .expect("propfind 1");
    assert_eq!(listing.len(), 2);
    assert_eq!(listing[0].path, notes);
    assert!(listing[0].is_collection);
    assert_eq!(listing[1].path, file);

    // The folder ETag changes when a file inside changes (docs/09, 0.1-06),
    // also for the notes folder above it.
    let notes_before = folder_etag(&folder, &notes).await;
    let folder_before = folder_etag(&folder, &DavPath::root()).await;

    // PUT replace with the right ETag; with the old one it is a conflict.
    let etag2 = folder
        .put(&file, vec![4, 5, 6], Put::Replace(&etag1))
        .await
        .expect("replace")
        .expect("etag after replace");
    assert_ne!(etag1, etag2);
    assert_eq!(
        folder.put(&file, vec![7], Put::Replace(&etag1)).await,
        Err(DavError::PreconditionFailed)
    );
    assert_ne!(folder_etag(&folder, &notes).await, notes_before);
    assert_ne!(folder_etag(&folder, &DavPath::root()).await, folder_before);

    // DELETE with the old ETag is a conflict; with the current one it goes.
    assert_eq!(
        folder.delete(&file, &etag1).await,
        Err(DavError::PreconditionFailed)
    );
    folder.delete(&file, &etag2).await.expect("delete");
    assert_eq!(folder.get(&file).await, Err(DavError::NotFound));
    assert_eq!(
        folder.propfind(&file, Depth::Zero).await,
        Err(DavError::NotFound)
    );

    // A folder that should hold the item is missing: the Nextcloud answers
    // 409 to MKCOL and 404 to PUT; for the sync both mean "folder gone" (D63).
    assert_eq!(
        folder.mkcol(&path("nada/dentro")).await,
        Err(DavError::ParentNotFound)
    );
    assert_eq!(
        folder
            .put(&path("anexos/x.png"), vec![1], Put::Create)
            .await,
        Err(DavError::NotFound)
    );
    // The app never deletes the notes folder itself.
    assert_eq!(
        folder.delete(&DavPath::root(), &etag2).await,
        Err(DavError::Forbidden)
    );
}

#[tokio::test]
async fn integration_webdav_names_are_encoded() {
    let folder = fresh_folder(USER, &admin_password()).await;
    let odd = path("pasta com espaço/ação #1 ?%.md");
    folder
        .mkcol(&path("pasta com espaço"))
        .await
        .expect("mkcol");
    folder
        .put(&odd, vec![42], Put::Create)
        .await
        .expect("put odd name");
    let listing = folder
        .propfind(&path("pasta com espaço"), Depth::One)
        .await
        .expect("propfind");
    assert_eq!(listing[1].path, odd);
}

/// The control file of the folder format (docs/14, section 4; D76).
#[tokio::test]
async fn integration_sync_folder_format() {
    use crate::notes::format::{self, CONTROL_FILE};
    use crate::sync::download::{DownloadError, ensure_format};
    let folder = fresh_folder(USER, &admin_password()).await;
    let control = path(CONTROL_FILE);
    for _ in 0..2 {
        ensure_format(&folder).await.expect("ensure format");
        let found = folder.get(&control).await.expect("control file");
        assert_eq!(found.body, format::control_file());
    }

    let folder = fresh_folder(USER, &admin_password()).await;
    let newer = br#"{"format_version": 99}"#.to_vec();
    folder
        .put(&control, newer.clone(), Put::Create)
        .await
        .expect("newer control file");
    assert!(matches!(
        ensure_format(&folder).await,
        Err(DownloadError::NewerFormat)
    ));
    assert_eq!(folder.get(&control).await.expect("still there").body, newer);
}

/// Story 0.3-02: notebooks changed here arrive in a real Nextcloud, and the
/// download that follows agrees with them.
#[tokio::test]
async fn integration_sync_notebooks() {
    use crate::store::LocalCopy;
    use crate::sync::SharedCopy;
    const SOURCE: &str = "teste";
    let folder = fresh_folder(USER, &admin_password()).await;
    for p in ["Pessoal", "Pessoal/Casa", "Projetos", "Trabalho"] {
        folder.mkcol(&path(p)).await.expect("mkcol");
    }
    for p in ["Pessoal/Casa/Reforma.md", "Projetos/a.md"] {
        folder
            .put(&path(p), b"texto".to_vec(), Put::Create)
            .await
            .expect("note");
    }
    let dir = std::env::temp_dir().join(format!("donote-it-notebooks-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    let copy = SharedCopy::new(LocalCopy::open(&dir).unwrap());
    copy.exchange(&folder, SOURCE, |_| {}).await.expect("first");

    copy.change(|c| {
        c.create_notebook("Pessoal", "Viagens").unwrap();
        c.move_notebook("Projetos", "Pessoal/Viagens", "Projetos", None)
            .unwrap();
        c.move_notebook("Pessoal/Viagens", "", "Passeios & mais", None)
            .unwrap();
        c.trash_notebook("Pessoal/Casa", "2026-12-31T11:00:00-03:00")
            .unwrap();
        c.trash_notebook("Trabalho", "2026-12-31T11:00:00-03:00")
            .unwrap();
    })
    .await;
    // Another computer takes the name in the meantime.
    folder.mkcol(&path("Passeios & mais")).await.expect("mkcol");
    copy.exchange(&folder, SOURCE, |_| {})
        .await
        .expect("second");
    folder
        .get(&path("Passeios & mais 2/Projetos/a.md"))
        .await
        .expect("moved note");
    let trashed = folder
        .get(&path(".lixeira/Pessoal/Casa/Reforma.md"))
        .await
        .expect("trashed note");
    assert_eq!(
        String::from_utf8(trashed.body).unwrap(),
        "---\ndeleted: 2026-12-31T11:00:00-03:00\n---\ntexto"
    );
    let listing = copy.copy().list();
    assert_eq!(
        listing.notebooks,
        [
            "Passeios & mais",
            "Passeios & mais 2",
            "Passeios & mais 2/Projetos",
            "Pessoal"
        ]
    );
    assert_eq!((listing.notes.len(), listing.pending), (1, 0));

    // A move sent twice (the first answer was lost): 412, as the fake says.
    let (from, to) = (path("Pessoal"), path("Vida"));
    folder.rename(&from, &to).await.expect("move");
    assert_eq!(
        folder.rename(&from, &to).await,
        Err(DavError::PreconditionFailed)
    );
    assert_eq!(
        folder.rename(&from, &path("Livre")).await,
        Err(DavError::NotFound)
    );
    assert_eq!(
        folder.rename(&to, &path("Nada/Vida")).await,
        Err(DavError::ParentNotFound)
    );
    std::fs::remove_dir_all(dir).unwrap();
}

#[tokio::test]
async fn integration_webdav_unauthorized() {
    let creds = credentials(BASE, USER, &random_password());
    let client = Client::new(net::client(), &creds, USER, &path(TEST_FOLDER)).unwrap();
    assert_eq!(
        client.propfind(&DavPath::root(), Depth::Zero).await,
        Err(DavError::Unauthorized)
    );
    assert_eq!(
        Client::connect(net::client(), &creds, &DavPath::root())
            .await
            .err(),
        Some(DavError::Unauthorized)
    );
}

/// Creates an account (the test user is an admin of the test Nextcloud).
async fn create_user(user: &str, password: &str) {
    let created = net::client()
        .post(format!("{BASE}/ocs/v1.php/cloud/users"))
        .basic_auth(USER, Some(admin_password()))
        .header("OCS-APIREQUEST", "true")
        .form(&[("userid", user), ("password", password)])
        .send()
        .await
        .expect("create user");
    assert!(created.status().is_success(), "create user");
}

#[tokio::test]
async fn integration_webdav_forbidden() {
    // Another account shares a folder read-only with the test user: writing
    // in it is refused with 403.
    const OWNER: &str = "donote-dona-da-pasta";
    let owner_password = random_password();
    const SHARED: &str = "Somente-leitura-DoNote";
    create_user(OWNER, &owner_password).await;
    let owner = Client::connect(
        net::client(),
        &credentials(BASE, OWNER, &owner_password),
        &DavPath::root(),
    )
    .await
    .expect("connect owner");
    match owner.mkcol(&path(SHARED)).await {
        Ok(()) | Err(DavError::AlreadyExists) => {}
        Err(e) => panic!("mkcol shared: {e}"),
    }
    let share = net::client()
        .post(format!(
            "{BASE}/ocs/v2.php/apps/files_sharing/api/v1/shares"
        ))
        .basic_auth(OWNER, Some(&owner_password))
        .header("OCS-APIREQUEST", "true")
        .form(&[
            ("path", format!("/{SHARED}").as_str()),
            ("shareType", "0"),
            ("shareWith", USER),
            ("permissions", "1"),
        ])
        .send()
        .await
        .expect("share");
    assert!(share.status().is_success(), "share: {}", share.status());

    let reader = Client::connect(
        net::client(),
        &credentials(BASE, USER, &admin_password()),
        &path(SHARED),
    )
    .await
    .expect("connect to the shared folder");
    assert!(
        reader.propfind(&DavPath::root(), Depth::Zero).await.is_ok(),
        "the share is visible"
    );
    assert_eq!(
        reader.put(&path("x.md"), vec![1], Put::Create).await,
        Err(DavError::Forbidden)
    );
    assert_eq!(reader.mkcol(&path("notes")).await, Err(DavError::Forbidden));
}
#[tokio::test]
async fn integration_webdav_insufficient_storage() {
    // A second user with a 1 MB quota; created by the admin test user.
    const OTHER: &str = "donote-cota";
    let other_password = random_password();
    create_user(OTHER, &other_password).await;

    // The folder first: over its quota, the Nextcloud refuses even MKCOL
    // (507), and the new account's sample files may already fill 1 MB.
    let folder = fresh_folder(OTHER, &other_password).await;
    let quota = net::client()
        .put(format!("{BASE}/ocs/v1.php/cloud/users/{OTHER}"))
        .basic_auth(USER, Some(admin_password()))
        .header("OCS-APIREQUEST", "true")
        .form(&[("key", "quota"), ("value", "1048576")])
        .send()
        .await
        .expect("set quota");
    assert!(quota.status().is_success(), "set quota");

    assert_eq!(
        folder
            .put(&path("grande.md"), vec![0u8; 2 * 1024 * 1024], Put::Create)
            .await,
        Err(DavError::InsufficientStorage)
    );
}

/// A fake server on this computer that answers every request with `status`
/// (or never answers, with `None`).
async fn fake_server(status: Option<&'static str>) -> String {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = format!("http://{}", listener.local_addr().unwrap());
    tokio::spawn(async move {
        loop {
            let Ok((mut socket, _)) = listener.accept().await else {
                return;
            };
            tokio::spawn(async move {
                read_request(&mut socket).await;
                match status {
                    Some(status) => {
                        let answer = format!(
                            "HTTP/1.1 {status}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
                        );
                        let _ = socket.write_all(answer.as_bytes()).await;
                    }
                    None => tokio::time::sleep(Duration::from_secs(120)).await,
                }
            });
        }
    });
    address
}

/// Reads headers and body, so the client never sees a reset mid-upload.
async fn read_request(socket: &mut tokio::net::TcpStream) {
    let mut data = Vec::new();
    let mut buffer = [0u8; 4096];
    loop {
        let Ok(n) = socket.read(&mut buffer).await else {
            return;
        };
        if n == 0 {
            return;
        }
        data.extend_from_slice(&buffer[..n]);
        if let Some(end) = data.windows(4).position(|w| w == b"\r\n\r\n") {
            let headers = String::from_utf8_lossy(&data[..end]).to_ascii_lowercase();
            let length: usize = headers
                .lines()
                .find_map(|l| l.strip_prefix("content-length:"))
                .and_then(|v| v.trim().parse().ok())
                .unwrap_or(0);
            if data.len() >= end + 4 + length {
                return;
            }
        }
    }
}

fn fake_client(address: &str, http: reqwest::Client) -> Client {
    Client::new(
        http,
        &credentials(address, USER, &admin_password()),
        USER,
        &path(TEST_FOLDER),
    )
    .unwrap()
}

#[tokio::test]
async fn integration_webdav_locked_and_server_errors() {
    let locked = fake_client(&fake_server(Some("423 Locked")).await, net::client());
    assert_eq!(
        locked.put(&path("a.md"), vec![1; 1000], Put::Create).await,
        Err(DavError::Locked)
    );
    let down = fake_client(
        &fake_server(Some("503 Service Unavailable")).await,
        net::client(),
    );
    assert_eq!(down.get(&path("a.md")).await, Err(DavError::Server(503)));
    assert_eq!(
        down.propfind(&DavPath::root(), Depth::Zero).await,
        Err(DavError::Server(503))
    );
}

#[tokio::test]
async fn integration_webdav_timeout_and_no_connection() {
    let slow = net::builder()
        .timeout(Duration::from_millis(500))
        .build()
        .unwrap();
    let silent = fake_client(&fake_server(None).await, slow);
    assert_eq!(silent.get(&path("a.md")).await, Err(DavError::NoConnection));
    // Nothing listens on this port.
    let nobody = fake_client("http://127.0.0.1:9", net::client());
    assert_eq!(nobody.mkcol(&path("x")).await, Err(DavError::NoConnection));
}

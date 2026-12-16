//! Check on the owner's own Nextcloud (docs/09, 0.1-06): does the ETag of a
//! folder change when a file inside it changes? The sync layer relies on it
//! to know cheaply that something changed.
//!
//! Ignored by default; runs only by hand, and only in `DoNote-testes`
//! (docs/05). The app password comes from the system credential store, where
//! the app put it after a login with "Lembrar o login neste computador" on;
//! nothing is typed or shown. The server address and the login name come
//! from the environment:
//!   $env:DONOTE_REAL_SERVER = "..."; $env:DONOTE_REAL_LOGIN = "..."
//!   cargo test --lib real_server -- --ignored --nocapture
//! The file sent holds random bytes, never text, and is deleted at the end.

use super::{Client, DavError, DavPath, Depth, Etag, Put};
use crate::auth::keychain;
use crate::auth::login_flow::Credentials;
use crate::auth::server::ServerUrl;
use crate::net;

/// The only folder this test may touch on a real server.
const TEST_FOLDER: &str = "DoNote-testes";

fn test_folder() -> DavPath {
    let folder = DavPath::parse(TEST_FOLDER).unwrap();
    assert_eq!(folder.segments(), [TEST_FOLDER], "only the test folder");
    folder
}

async fn etag(client: &Client, path: &DavPath) -> Etag {
    client.propfind(path, Depth::Zero).await.expect("propfind")[0]
        .etag
        .clone()
        .expect("the server sends folder ETags")
}

#[tokio::test]
#[ignore = "runs by hand against the owner's server"]
async fn real_server_folder_etag_follows_its_files() {
    let server =
        ServerUrl::parse(&std::env::var("DONOTE_REAL_SERVER").expect("DONOTE_REAL_SERVER"))
            .expect("server address");
    let login_name = std::env::var("DONOTE_REAL_LOGIN").expect("DONOTE_REAL_LOGIN");
    let app_password = keychain::load(&server, &login_name)
        .expect("credential store")
        .expect("no remembered login: log in with \"Lembrar o login\" on first");
    let credentials = Credentials {
        server,
        login_name,
        app_password,
    };

    let client = Client::connect(net::client(), &credentials, &test_folder())
        .await
        .expect("connect");
    let sub = DavPath::parse("verificacao-etag").unwrap();
    match client.mkcol(&sub).await {
        Ok(()) | Err(DavError::AlreadyExists) => {}
        Err(e) => panic!("mkcol: {e}"),
    }
    let file = sub.child(&format!("{}.bin", std::process::id())).unwrap();
    let mut bytes = [0u8; 64];
    for (i, b) in bytes.iter_mut().enumerate() {
        *b = (std::process::id() as usize)
            .wrapping_mul(31)
            .wrapping_add(i * 7) as u8;
    }

    let sub0 = etag(&client, &sub).await;
    let root0 = etag(&client, &DavPath::root()).await;
    let e1 = client
        .put(&file, bytes.to_vec(), Put::Create)
        .await
        .expect("create")
        .expect("etag");
    let sub1 = etag(&client, &sub).await;
    let root1 = etag(&client, &DavPath::root()).await;
    bytes.reverse();
    let e2 = client
        .put(&file, bytes.to_vec(), Put::Replace(&e1))
        .await
        .expect("replace")
        .expect("etag");
    let sub2 = etag(&client, &sub).await;
    let root2 = etag(&client, &DavPath::root()).await;
    client.delete(&file, &e2).await.expect("delete");
    let sub3 = etag(&client, &sub).await;

    let report = [
        ("pasta muda ao criar arquivo", sub0 != sub1),
        ("pasta do cofre muda ao criar", root0 != root1),
        ("pasta muda ao alterar arquivo", sub1 != sub2),
        ("pasta do cofre muda ao alterar", root1 != root2),
        ("pasta muda ao apagar arquivo", sub2 != sub3),
    ];
    for (what, ok) in report {
        println!("{what}: {}", if ok { "sim" } else { "NÃO" });
    }
    assert!(
        report.iter().all(|(_, ok)| *ok),
        "the folder ETag does not follow its files"
    );
}

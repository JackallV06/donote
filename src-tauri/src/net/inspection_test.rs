//! Story 0.1-07 (docs/09, D18): a network that inspects HTTPS is refused.
//!
//! Runs in the CI job "rust" (Linux and Windows) with mitmproxy as the proxy
//! of the computer (`HTTPS_PROXY`) and its authority installed in the
//! system's trusted store, like a company network. A system tool (curl)
//! trusts the proxy there; the DoNote must not. The proxy logs every request
//! that reaches it, and the CI checks that none of these did: the TLS
//! handshake fails before the app password is sent.
//!
//! Ignored by default (it needs the proxy):
//!   cargo test --lib inspection -- --ignored

use secrecy::SecretString;

use super::NetError;
use crate::auth::login_flow::{self, Credentials};
use crate::auth::server::ServerUrl;
use crate::net;
use crate::webdav::{Client, DavError, DavPath, Depth};

/// Never resolved: the proxy answers for it without going anywhere.
const SERVER: &str = "https://nextcloud.donote.test";

#[tokio::test]
#[ignore = "needs an HTTPS-inspecting proxy (CI job rust)"]
async fn inspecting_proxy_is_insecure_network() {
    assert!(
        std::env::var("HTTPS_PROXY").is_ok(),
        "HTTPS_PROXY must point to the inspecting proxy"
    );
    let server = ServerUrl::parse(SERVER).unwrap();

    // Checking the address (first screen of the login).
    assert_eq!(
        login_flow::check_server(&net::client(), &server).await,
        Err(NetError::InsecureNetwork)
    );

    // Starting the login.
    assert_eq!(
        login_flow::start(&net::client(), &server).await.err(),
        Some(NetError::InsecureNetwork)
    );

    // WebDAV with an app password: refused before the password leaves.
    let credentials = Credentials {
        server,
        login_name: "donote".to_owned(),
        app_password: SecretString::from("must-never-reach-the-proxy"),
    };
    let dav = Client::new(net::client(), &credentials, "donote", &DavPath::root()).unwrap();
    assert_eq!(
        dav.propfind(&DavPath::root(), Depth::Zero).await.err(),
        Some(DavError::InsecureNetwork)
    );
}

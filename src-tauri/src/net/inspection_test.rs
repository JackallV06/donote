//! Story 0.1-07, revised by D67 (docs/09): a network that inspects HTTPS with
//! an authority installed in the system works, like in the browser.
//!
//! Runs in the CI job "rust" (Linux and Windows) with mitmproxy as the proxy
//! of the computer (`HTTPS_PROXY`) and its authority installed in the
//! system's trusted store, like a company network. A system tool (curl)
//! trusts the proxy there, and so must the DoNote: checking the address goes
//! through, and the CI checks that the request reached the proxy.
//!
//! Ignored by default (it needs the proxy):
//!   cargo test --lib inspection -- --ignored

use crate::auth::login_flow;
use crate::auth::server::ServerUrl;
use crate::net;

/// Never resolved: the proxy answers for it without going anywhere.
const SERVER: &str = "https://nextcloud.donote.test";

#[tokio::test]
#[ignore = "needs an HTTPS-inspecting proxy (CI job rust)"]
async fn inspecting_proxy_with_system_authority_works() {
    assert!(
        std::env::var("HTTPS_PROXY").is_ok(),
        "HTTPS_PROXY must point to the inspecting proxy"
    );
    let server = ServerUrl::parse(SERVER).unwrap();

    // Checking the address (first screen of the login): the proxy answers
    // like a Nextcloud's status.php.
    assert_eq!(
        login_flow::check_server(&net::client(), &server).await,
        Ok(())
    );
}

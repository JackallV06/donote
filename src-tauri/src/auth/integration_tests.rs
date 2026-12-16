//! Login Flow v2 and revocation against the CI's test Nextcloud
//! (tests/nextcloud/compose.yml, D55). Built only with the `integration`
//! feature; run with:
//!   cargo test --features integration --lib integration -- --test-threads=1
//!
//! The user's approval in the login window is simulated like a browser would
//! do it: open the login page (keeping its session cookie), then hand the
//! server an app password of the test user through the flow's `apptoken`
//! route.

use std::time::Duration;

use base64::Engine;
use secrecy::ExposeSecret;
use tokio::sync::watch;

use super::login_flow::{self, Poll};
use super::server::ServerUrl;
use crate::net;

const BASE: &str = "http://127.0.0.1:8080";
const USER: &str = "donote-test";
const PASSWORD: &str = "donote-test-only-password";

#[tokio::test]
async fn integration_login_flow_approve_use_and_revoke() {
    let server = ServerUrl::parse(BASE).expect("server");
    let client = net::client();

    login_flow::check_server(&client, &server)
        .await
        .expect("status.php");
    let flow = login_flow::start(&client, &server).await.expect("start");
    assert!(matches!(
        login_flow::poll(&client, &server, &flow)
            .await
            .expect("poll"),
        Poll::Pending
    ));

    approve_like_a_browser(flow.login_url.as_str()).await;

    let (_tx, rx) = watch::channel(false);
    let credentials = login_flow::wait_for_approval(
        || login_flow::poll(&client, &server, &flow),
        Duration::from_millis(500),
        Duration::from_secs(60),
        rx,
    )
    .await
    .expect("approved");
    assert_eq!(credentials.login_name, USER);

    assert_eq!(propfind(&credentials).await, 207, "the app password works");
    login_flow::revoke(&client, &credentials)
        .await
        .expect("revoke");
    assert_eq!(
        propfind(&credentials).await,
        401,
        "revoked password is refused"
    );
}

#[tokio::test]
async fn integration_not_a_nextcloud() {
    let server = ServerUrl::parse("http://127.0.0.1:8080/nada-aqui").expect("server");
    assert_eq!(
        login_flow::check_server(&net::client(), &server).await,
        Err(net::NetError::NotNextcloud)
    );
}

#[tokio::test]
async fn integration_no_connection() {
    // Nothing listens on this port.
    let server = ServerUrl::parse("http://127.0.0.1:9").expect("server");
    assert_eq!(
        login_flow::check_server(&net::client(), &server).await,
        Err(net::NetError::NoConnection)
    );
}

async fn propfind(credentials: &login_flow::Credentials) -> u16 {
    net::client()
        .request(
            reqwest::Method::from_bytes(b"PROPFIND").unwrap(),
            credentials
                .server
                .join(&format!("remote.php/dav/files/{}/", credentials.login_name)),
        )
        .header("Depth", "0")
        .basic_auth(
            &credentials.login_name,
            Some(credentials.app_password.expose_secret()),
        )
        .send()
        .await
        .expect("propfind")
        .status()
        .as_u16()
}

async fn approve_like_a_browser(login_url: &str) {
    let browser = reqwest::Client::builder()
        .tls_backend_preconfigured(net::tls_config())
        .cookie_store(true)
        .build()
        .unwrap();

    // An app password of the test user, as the apptoken route expects.
    let app_password: serde_json::Value = browser
        .get(format!("{BASE}/ocs/v2.php/core/getapppassword"))
        .basic_auth(USER, Some(PASSWORD))
        .header("OCS-APIREQUEST", "true")
        .header("Accept", "application/json")
        .send()
        .await
        .expect("getapppassword")
        .json()
        .await
        .expect("getapppassword json");
    let app_password = app_password["ocs"]["data"]["apppassword"]
        .as_str()
        .expect("apppassword")
        .to_string();

    let page = browser
        .get(login_url)
        .send()
        .await
        .expect("login page")
        .text()
        .await
        .expect("login page text");
    let Some(state_token) = find_state_token(&page) else {
        panic!(
            "stateToken not found in the login page ({} bytes): {}",
            page.len(),
            &page[..page.len().min(3000)]
        );
    };
    let request_token = attribute(&page, "data-requesttoken=\"").unwrap_or_default();

    let response = browser
        .post(format!("{BASE}/index.php/login/v2/apptoken"))
        .header("requesttoken", request_token)
        .form(&[
            ("stateToken", state_token.as_str()),
            ("user", USER),
            ("password", app_password.as_str()),
        ])
        .send()
        .await
        .expect("apptoken");
    assert!(
        response.status().is_success() || response.status().is_redirection(),
        "apptoken answered {}",
        response.status()
    );
}

/// The state token is in a link (`stateToken=...`) or in the page's initial
/// state (base64 JSON in `initial-state-*` inputs), depending on the version.
fn find_state_token(page: &str) -> Option<String> {
    let mut haystack = page.to_string();
    let mut rest = page;
    while let Some(i) = rest.find("id=\"initial-state-") {
        rest = &rest[i + 1..];
        if let Some(value) = attribute(rest, "value=\"")
            && let Ok(bytes) = base64::engine::general_purpose::STANDARD.decode(value)
        {
            haystack.push_str(&String::from_utf8_lossy(&bytes));
        }
    }
    let mut rest = haystack.as_str();
    while let Some(i) = rest.find("stateToken") {
        rest = &rest[i + "stateToken".len()..];
        let token: String = rest
            .chars()
            .skip_while(|c| !c.is_ascii_alphanumeric())
            .take_while(char::is_ascii_alphanumeric)
            .collect();
        let gap = rest.find(token.as_str()).unwrap_or(usize::MAX);
        if token.len() >= 20 && gap <= 8 {
            return Some(token);
        }
    }
    None
}

fn attribute(text: &str, prefix: &str) -> Option<String> {
    let start = text.find(prefix)? + prefix.len();
    let end = text[start..].find('"')? + start;
    Some(text[start..end].to_string())
}

#[test]
fn integration_finds_the_state_token_in_links_and_initial_state() {
    let token = "a".repeat(64);
    assert_eq!(
        find_state_token(&format!("<a href=\"/login/v2/grant?stateToken={token}\">")),
        Some(token.clone())
    );
    let json = format!("{{\"stateToken\":\"{token}\"}}");
    let encoded = base64::engine::general_purpose::STANDARD.encode(json);
    let page = format!(
        "<input type=\"hidden\" id=\"initial-state-core-loginFlowV2\" value=\"{encoded}\">"
    );
    assert_eq!(find_state_token(&page), Some(token));
    assert_eq!(find_state_token("<p>nada</p>"), None);
}

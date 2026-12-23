//! Nextcloud Login Flow v2 and app password revocation (docs/05, "Login").

use std::future::Future;
use std::time::Duration;

use secrecy::{ExposeSecret, SecretString};
use serde::Deserialize;
use tokio::sync::watch;
use url::Url;

use super::server::ServerUrl;
use crate::net::{self, NetError};

/// Polling interval and token lifetime (docs/05).
pub const POLL_INTERVAL: Duration = Duration::from_secs(2);
pub const FLOW_LIFETIME: Duration = Duration::from_secs(20 * 60);

/// What the app keeps after the user approves. The app password is a secret:
/// zeroed when dropped, never logged, never sent to the webview.
#[derive(Clone)]
pub struct Credentials {
    pub server: ServerUrl,
    pub login_name: String,
    pub app_password: SecretString,
}

impl std::fmt::Debug for Credentials {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Credentials")
            .field("server", &self.server)
            .field("login_name", &"[hidden]")
            .field("app_password", &"[hidden]")
            .finish()
    }
}

pub struct LoginFlow {
    /// Page where the user logs in and approves (opened in the login window).
    pub login_url: Url,
    poll_endpoint: Url,
    token: SecretString,
}

pub enum Poll {
    Pending,
    Approved(Credentials),
}

#[derive(Debug, PartialEq, Eq)]
pub enum WaitError {
    TimedOut,
    Cancelled,
    Net(NetError),
}

/// Checks that the address answers like a Nextcloud (`status.php`).
pub async fn check_server(client: &reqwest::Client, server: &ServerUrl) -> Result<(), NetError> {
    #[derive(Deserialize)]
    struct Status {
        installed: bool,
        productname: Option<String>,
        version: Option<String>,
    }
    let response = client
        .get(server.join("status.php"))
        .send()
        .await
        .map_err(|e| net::classify(&e))?;
    if !response.status().is_success() {
        return Err(NetError::NotNextcloud);
    }
    let status: Status = response.json().await.map_err(|_| NetError::NotNextcloud)?;
    if status.installed && status.version.is_some() && status.productname.is_some() {
        Ok(())
    } else {
        Err(NetError::NotNextcloud)
    }
}

/// Step 1 and 2: asks the server for a login page and a polling token.
pub async fn start(client: &reqwest::Client, server: &ServerUrl) -> Result<LoginFlow, NetError> {
    #[derive(Deserialize)]
    struct PollInfo {
        token: String,
        endpoint: String,
    }
    #[derive(Deserialize)]
    struct Start {
        poll: PollInfo,
        login: String,
    }
    let response = client
        .post(server.join("index.php/login/v2"))
        .send()
        .await
        .map_err(|e| net::classify(&e))?;
    if !response.status().is_success() {
        return Err(net::from_status(response.status().as_u16()));
    }
    let start: Start = response.json().await.map_err(|_| NetError::Unexpected)?;
    let login_url = Url::parse(&start.login).map_err(|_| NetError::Unexpected)?;
    let poll_endpoint = Url::parse(&start.poll.endpoint).map_err(|_| NetError::Unexpected)?;
    // The token only goes back to the server the user chose, over its scheme.
    if !server.same_origin(&poll_endpoint) || !server.same_origin(&login_url) {
        return Err(NetError::Unexpected);
    }
    Ok(LoginFlow {
        login_url,
        poll_endpoint,
        token: SecretString::from(start.poll.token),
    })
}

/// One poll: 404 while the user has not approved yet.
pub async fn poll(
    client: &reqwest::Client,
    server: &ServerUrl,
    flow: &LoginFlow,
) -> Result<Poll, NetError> {
    #[derive(Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Approved {
        login_name: String,
        app_password: String,
    }
    let response = client
        .post(flow.poll_endpoint.clone())
        .form(&[("token", flow.token.expose_secret())])
        .send()
        .await
        .map_err(|e| net::classify(&e))?;
    match response.status().as_u16() {
        404 => Ok(Poll::Pending),
        200 => {
            let approved: Approved = response.json().await.map_err(|_| NetError::Unexpected)?;
            Ok(Poll::Approved(Credentials {
                server: server.clone(),
                login_name: approved.login_name,
                app_password: SecretString::from(approved.app_password),
            }))
        }
        status => Err(net::from_status(status)),
    }
}

/// Polls every `interval` until approved, `lifetime` passes or `cancel` turns
/// true. A network error on one poll does not end the wait (the user may
/// still be typing the password while the network blinks); only the timeout
/// or the cancel does.
pub async fn wait_for_approval<F, Fut>(
    mut poll_once: F,
    interval: Duration,
    lifetime: Duration,
    mut cancel: watch::Receiver<bool>,
) -> Result<Credentials, WaitError>
where
    F: FnMut() -> Fut,
    Fut: Future<Output = Result<Poll, NetError>>,
{
    let deadline = tokio::time::Instant::now() + lifetime;
    loop {
        if *cancel.borrow() {
            return Err(WaitError::Cancelled);
        }
        let last_error = match poll_once().await {
            Ok(Poll::Approved(credentials)) => return Ok(credentials),
            Ok(Poll::Pending) => None,
            // Wrong answers from the server will not fix themselves.
            Err(e @ (NetError::Unexpected | NetError::Unauthorized)) => {
                return Err(WaitError::Net(e));
            }
            Err(e) => Some(e),
        };
        let now = tokio::time::Instant::now();
        if now >= deadline {
            return Err(match last_error {
                Some(e) => WaitError::Net(e),
                None => WaitError::TimedOut,
            });
        }
        let pause = interval.min(deadline - now);
        tokio::select! {
            _ = tokio::time::sleep(pause) => {}
            changed = cancel.changed() => {
                if changed.is_err() || *cancel.borrow() {
                    return Err(WaitError::Cancelled);
                }
            }
        }
    }
}

/// Revokes the app password on the server (docs/05, step 6). An app password
/// the server no longer accepts is already gone: that counts as revoked.
pub async fn revoke(client: &reqwest::Client, credentials: &Credentials) -> Result<(), NetError> {
    let response = client
        .delete(credentials.server.join("ocs/v2.php/core/apppassword"))
        .header("OCS-APIREQUEST", "true")
        .basic_auth(
            &credentials.login_name,
            Some(credentials.app_password.expose_secret()),
        )
        .send()
        .await
        .map_err(|e| net::classify(&e))?;
    match response.status().as_u16() {
        200 | 401 => Ok(()),
        status => Err(net::from_status(status)),
    }
}

#[cfg(test)]
mod tests {
    use std::cell::Cell;

    use super::*;

    fn credentials() -> Credentials {
        Credentials {
            server: ServerUrl::parse("nuvem.exemplo.com.br").unwrap(),
            login_name: "usuario".into(),
            app_password: SecretString::from("segredo"),
        }
    }

    #[test]
    fn credentials_never_print_secrets() {
        let printed = format!("{:?}", credentials());
        assert!(!printed.contains("segredo"));
        assert!(!printed.contains("usuario"));
    }

    #[tokio::test(start_paused = true)]
    async fn approval_after_some_polls_returns_credentials() {
        let (_tx, rx) = watch::channel(false);
        let calls = Cell::new(0);
        let started = tokio::time::Instant::now();
        let result = wait_for_approval(
            || {
                calls.set(calls.get() + 1);
                let n = calls.get();
                async move {
                    if n < 3 {
                        Ok(Poll::Pending)
                    } else {
                        Ok(Poll::Approved(credentials()))
                    }
                }
            },
            POLL_INTERVAL,
            FLOW_LIFETIME,
            rx,
        )
        .await;
        assert!(result.is_ok());
        assert_eq!(calls.get(), 3);
        // Two pauses of 2 s between three polls.
        assert_eq!(started.elapsed(), Duration::from_secs(4));
    }

    #[tokio::test(start_paused = true)]
    async fn gives_up_after_twenty_minutes() {
        let (_tx, rx) = watch::channel(false);
        let calls = Cell::new(0);
        let result = wait_for_approval(
            || {
                calls.set(calls.get() + 1);
                async { Ok(Poll::Pending) }
            },
            POLL_INTERVAL,
            FLOW_LIFETIME,
            rx,
        )
        .await;
        assert_eq!(result.unwrap_err(), WaitError::TimedOut);
        // One poll at 0 s and one every 2 s up to 20 min.
        assert_eq!(calls.get(), 601);
    }

    #[tokio::test(start_paused = true)]
    async fn cancel_stops_the_wait_at_once() {
        let (tx, rx) = watch::channel(false);
        let waiting = tokio::spawn(wait_for_approval(
            || async { Ok(Poll::Pending) },
            POLL_INTERVAL,
            FLOW_LIFETIME,
            rx,
        ));
        tokio::time::sleep(Duration::from_secs(5)).await;
        tx.send(true).unwrap();
        assert_eq!(waiting.await.unwrap().unwrap_err(), WaitError::Cancelled);
    }

    #[tokio::test(start_paused = true)]
    async fn network_blink_does_not_end_the_wait() {
        let (_tx, rx) = watch::channel(false);
        let calls = Cell::new(0);
        let result = wait_for_approval(
            || {
                calls.set(calls.get() + 1);
                let n = calls.get();
                async move {
                    match n {
                        1 => Err(NetError::NoConnection),
                        2 => Ok(Poll::Pending),
                        _ => Ok(Poll::Approved(credentials())),
                    }
                }
            },
            POLL_INTERVAL,
            FLOW_LIFETIME,
            rx,
        )
        .await;
        assert!(result.is_ok());
    }

    #[tokio::test(start_paused = true)]
    async fn wrong_answer_from_server_ends_the_wait() {
        let (_tx, rx) = watch::channel(false);
        let result = wait_for_approval(
            || async { Err(NetError::Unexpected) },
            POLL_INTERVAL,
            FLOW_LIFETIME,
            rx,
        )
        .await;
        assert_eq!(result.unwrap_err(), WaitError::Net(NetError::Unexpected));
    }
}

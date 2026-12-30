//! Login to the Nextcloud (story 0.1-05, docs/05 "Login").
//!
//! The login page opens in an anonymous window of the app (Z15) that has no
//! access to the app's commands. The core polls for the approval; the app
//! password stays in the core (memory, and the keychain if the user asked to
//! remember it). Logging out, or quitting without "remember", revokes it.

#[cfg(all(test, feature = "integration"))]
mod integration_tests;
pub mod keychain;
pub mod login_flow;
pub mod server;

use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use tokio::sync::watch;

use crate::net::{self, NetError};
use login_flow::{Credentials, FLOW_LIFETIME, POLL_INTERVAL, WaitError};
use server::{ServerError, ServerUrl};

const LOGIN_WINDOW: &str = "login";

/// Errors the screen can show. They carry no secret.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, specta::Type)]
#[serde(tag = "kind")]
pub enum LoginError {
    EmptyAddress,
    InvalidAddress,
    NotHttps,
    NoConnection,
    InvalidCertificate,
    NotNextcloud,
    TimedOut,
    Cancelled,
    AlreadyRunning,
    NotLoggedIn,
    Keychain,
    /// Signed out, but the local copy could not be erased.
    Disk,
    Unexpected,
}

impl From<ServerError> for LoginError {
    fn from(e: ServerError) -> Self {
        match e {
            ServerError::Empty => Self::EmptyAddress,
            ServerError::Invalid => Self::InvalidAddress,
            ServerError::NotHttps => Self::NotHttps,
        }
    }
}

impl From<NetError> for LoginError {
    fn from(e: NetError) -> Self {
        match e {
            NetError::NoConnection => Self::NoConnection,
            NetError::InvalidCertificate => Self::InvalidCertificate,
            NetError::NotNextcloud => Self::NotNextcloud,
            NetError::Unauthorized | NetError::Server(_) | NetError::Unexpected => Self::Unexpected,
        }
    }
}

/// What the screen may know about the session: no password.
#[derive(Debug, Clone, Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct LoginInfo {
    pub server: String,
    pub login_name: String,
    pub remembered: bool,
}

struct Session {
    credentials: Credentials,
    remember: bool,
}

#[derive(Default)]
pub struct AuthState {
    session: Mutex<Option<Session>>,
    cancel: Mutex<Option<Arc<watch::Sender<bool>>>>,
    /// Login page of the flow in progress, for "Abrir no navegador".
    login_url: Mutex<Option<url::Url>>,
}

impl AuthState {
    pub fn info(&self) -> Option<LoginInfo> {
        let session = self.session.lock().ok()?;
        session.as_ref().map(|s| LoginInfo {
            server: s.credentials.server.to_string(),
            login_name: s.credentials.login_name.clone(),
            remembered: s.remember,
        })
    }

    /// The session's credentials, for the WebDAV client. Stays in the core.
    pub fn credentials(&self) -> Option<Credentials> {
        let session = self.session.lock().ok()?;
        session.as_ref().map(|s| s.credentials.clone())
    }

    /// "Abrir no navegador" (docs/07, step 4): the same login page in the
    /// system browser. Only while a login waits; the page is on the address
    /// the user typed (D60).
    pub fn open_login_in_browser(&self) -> Result<(), LoginError> {
        let url = self
            .login_url
            .lock()
            .ok()
            .and_then(|u| u.clone())
            .ok_or(LoginError::NotLoggedIn)?;
        open_in_system_browser(&url).map_err(|_| LoginError::Unexpected)
    }

    pub fn cancel_login(&self) {
        if let Some(tx) = self.cancel.lock().ok().and_then(|c| c.clone()) {
            let _ = tx.send(true);
        }
    }
}

pub async fn login(
    app: &AppHandle,
    state: &AuthState,
    address: &str,
    remember: bool,
) -> Result<LoginInfo, LoginError> {
    let server = ServerUrl::parse(address)?;
    if state.info().is_some() {
        logout(state).await?;
    }
    let (tx, rx) = watch::channel(false);
    let tx = Arc::new(tx);
    {
        let mut cancel = state.cancel.lock().map_err(|_| LoginError::Unexpected)?;
        if cancel.is_some() {
            return Err(LoginError::AlreadyRunning);
        }
        *cancel = Some(tx.clone());
    }
    let result = run_login(app, state, &server, tx, rx).await;
    if let Ok(mut cancel) = state.cancel.lock() {
        *cancel = None;
    }
    if let Ok(mut url) = state.login_url.lock() {
        *url = None;
    }
    if let Some(window) = app.get_webview_window(LOGIN_WINDOW) {
        let _ = window.destroy();
    }
    let credentials = result?;

    if remember && keychain::store(&credentials).is_err() {
        // Not kept anywhere: give the access back right away.
        let _ = login_flow::revoke(&net::client(), &credentials).await;
        return Err(LoginError::Keychain);
    }
    let mut session = state.session.lock().map_err(|_| LoginError::Unexpected)?;
    *session = Some(Session {
        credentials,
        remember,
    });
    drop(session);
    state.info().ok_or(LoginError::Unexpected)
}

async fn run_login(
    app: &AppHandle,
    state: &AuthState,
    server: &ServerUrl,
    cancel_tx: Arc<watch::Sender<bool>>,
    cancel: watch::Receiver<bool>,
) -> Result<Credentials, LoginError> {
    let client = net::client();
    login_flow::check_server(&client, server).await?;
    let flow = login_flow::start(&client, server).await?;
    if let Ok(mut url) = state.login_url.lock() {
        *url = Some(flow.login_url.clone());
    }
    open_login_window(app, flow.login_url.clone(), cancel_tx)?;
    login_flow::wait_for_approval(
        || login_flow::poll(&client, server, &flow),
        POLL_INTERVAL,
        FLOW_LIFETIME,
        cancel,
    )
    .await
    .map_err(|e| match e {
        WaitError::TimedOut => LoginError::TimedOut,
        WaitError::Cancelled => LoginError::Cancelled,
        WaitError::Net(e) => e.into(),
    })
}

/// Hands an https address to the system's default browser. No shell parses
/// it: it goes as one argument.
fn open_in_system_browser(url: &url::Url) -> std::io::Result<()> {
    if url.scheme() != "https" {
        return Err(std::io::Error::other("not https"));
    }
    #[cfg(target_os = "windows")]
    let mut command = {
        let mut c = std::process::Command::new("rundll32.exe");
        c.arg("url.dll,FileProtocolHandler");
        c
    };
    #[cfg(target_os = "macos")]
    let mut command = std::process::Command::new("open");
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    let mut command = std::process::Command::new("xdg-open");
    command.arg(url.as_str()).spawn().map(|_| ())
}

/// Z15: anonymous window of the app, hardened
/// like the main one, with no access to the app's commands (the capability
/// in `capabilities/default.json` names only the main window). Closing it
/// cancels the login.
fn open_login_window(
    app: &AppHandle,
    url: url::Url,
    cancel: Arc<watch::Sender<bool>>,
) -> Result<(), LoginError> {
    if let Some(old) = app.get_webview_window(LOGIN_WINDOW) {
        let _ = old.destroy();
    }
    let main = main_window_config(app.config()).ok_or(LoginError::Unexpected)?;
    let mut builder = WebviewWindowBuilder::new(app, LOGIN_WINDOW, WebviewUrl::External(url))
        .title("DoNote")
        .inner_size(520.0, 720.0)
        .incognito(true)
        .zoom_hotkeys_enabled(main.zoom_hotkeys_enabled)
        .on_navigation(allowed_in_login_window);
    // Same browser switches as the main window (rule 2: no SmartScreen, crash
    // reports or background traffic). WebView2 also refuses a second window
    // whose switches differ from the first one's.
    if let Some(args) = &main.additional_browser_args {
        builder = builder.additional_browser_args(args);
    }
    let window = builder.build().map_err(|_| LoginError::Unexpected)?;
    crate::security::harden_webview(&window).map_err(|_| LoginError::Unexpected)?;
    window.on_window_event(move |event| {
        if matches!(
            event,
            WindowEvent::CloseRequested { .. } | WindowEvent::Destroyed
        ) {
            let _ = cancel.send(true);
        }
    });
    Ok(())
}

fn main_window_config(config: &tauri::Config) -> Option<&tauri::utils::config::WindowConfig> {
    config.app.windows.iter().find(|w| w.label == "main")
}

/// The login page may go to other HTTPS sites (single sign-on), never to
/// plain HTTP or local files.
fn allowed_in_login_window(url: &url::Url) -> bool {
    url.scheme() == "https"
        || (cfg!(feature = "integration")
            && url.scheme() == "http"
            && matches!(url.host_str(), Some("127.0.0.1" | "localhost")))
}

/// At start (docs/03, step 1): the login remembered on this computer, if the
/// keyring has it. Nothing goes on the network; a revoked password shows up
/// on the first request.
pub fn restore(state: &AuthState, server: &str, login_name: &str) -> Option<LoginInfo> {
    let server = ServerUrl::parse(server).ok()?;
    let app_password = keychain::load(&server, login_name).ok()??;
    let mut session = state.session.lock().ok()?;
    if session.is_none() {
        *session = Some(Session {
            credentials: Credentials {
                server,
                login_name: login_name.to_string(),
                app_password,
            },
            remember: true,
        });
    }
    drop(session);
    state.info()
}

/// "Sair da conta": revokes the app password and forgets it. If the server
/// cannot be reached, the session stays so the user can try again.
pub async fn logout(state: &AuthState) -> Result<(), LoginError> {
    let session = state
        .session
        .lock()
        .map_err(|_| LoginError::Unexpected)?
        .take()
        .ok_or(LoginError::NotLoggedIn)?;
    if let Err(e) = login_flow::revoke(&net::client(), &session.credentials).await {
        if let Ok(mut slot) = state.session.lock() {
            *slot = Some(session);
        }
        return Err(e.into());
    }
    if session.remember {
        let c = &session.credentials;
        keychain::delete(&c.server, &c.login_name).map_err(|_| LoginError::Keychain)?;
    }
    Ok(())
}

/// Where "Lembrar o login" keeps the password: the system's store in the app,
/// a fake in the tests.
trait CredentialStore {
    fn store(&self, credentials: &Credentials) -> Result<(), keychain::KeychainError>;
    fn delete(&self, server: &ServerUrl, login_name: &str) -> Result<(), keychain::KeychainError>;
}

struct SystemStore;

impl CredentialStore for SystemStore {
    fn store(&self, credentials: &Credentials) -> Result<(), keychain::KeychainError> {
        keychain::store(credentials)
    }
    fn delete(&self, server: &ServerUrl, login_name: &str) -> Result<(), keychain::KeychainError> {
        keychain::delete(server, login_name)
    }
}

/// "Lembrar o login" changed while the app is open (Config-27): applies at
/// once to the current session. On, the password goes to the system's store;
/// off, it leaves the store, and quitting revokes it (`on_exit`). Without a
/// session there is no password to move. On an error nothing changes.
pub fn set_remember(state: &AuthState, remember: bool) -> Result<(), LoginError> {
    set_remember_in(&SystemStore, state, remember)
}

fn set_remember_in(
    store: &impl CredentialStore,
    state: &AuthState,
    remember: bool,
) -> Result<(), LoginError> {
    let mut slot = state.session.lock().map_err(|_| LoginError::Unexpected)?;
    let Some(session) = slot.as_mut().filter(|s| s.remember != remember) else {
        return Ok(());
    };
    let c = &session.credentials;
    if remember {
        store.store(c)
    } else {
        store.delete(&c.server, &c.login_name)
    }
    .map_err(|_| LoginError::Keychain)?;
    session.remember = remember;
    Ok(())
}

/// Quitting the app without "remember": revoke, waiting a few seconds at
/// most. If it fails, the password stays valid on the server until the user
/// removes it there (docs/05); the app does not keep it to try later.
pub fn on_exit(state: &AuthState) {
    let Some(session) = state.session.lock().ok().and_then(|mut s| s.take()) else {
        return;
    };
    if session.remember {
        return;
    }
    let _ = tauri::async_runtime::block_on(async {
        tokio::time::timeout(
            Duration::from_secs(5),
            login_flow::revoke(&net::client(), &session.credentials),
        )
        .await
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn login_window_allows_only_https() {
        let ok = |s: &str| allowed_in_login_window(&url::Url::parse(s).unwrap());
        assert!(ok("https://nuvem.exemplo.com.br/login"));
        assert!(ok("https://sso.exemplo.com.br/auth"));
        assert!(!ok("http://nuvem.exemplo.com.br/login"));
        assert!(!ok("file:///C:/Windows"));
        assert!(!ok("javascript:alert(1)"));
    }

    #[test]
    fn login_window_takes_the_main_window_browser_switches() {
        let config: tauri::Config =
            serde_json::from_str(include_str!("../../tauri.conf.json")).unwrap();
        let main = main_window_config(&config).expect("main window in tauri.conf.json");
        let args = main.additional_browser_args.as_deref().unwrap_or_default();
        assert!(args.contains("msSmartScreenProtection"));
        assert!(args.contains("--disable-crash-reporter"));
        assert!(args.contains("--disable-background-networking"));
    }

    fn session(remember: bool) -> AuthState {
        let state = AuthState::default();
        *state.session.lock().unwrap() = Some(Session {
            credentials: Credentials {
                server: ServerUrl::parse("nuvem.exemplo.com.br").unwrap(),
                login_name: "usuario".into(),
                app_password: secrecy::SecretString::from("segredo"),
            },
            remember,
        });
        state
    }

    /// A credential store in memory; `broken` refuses every change.
    #[derive(Default)]
    struct FakeStore {
        kept: std::cell::Cell<bool>,
        broken: bool,
    }

    impl CredentialStore for FakeStore {
        fn store(&self, _: &Credentials) -> Result<(), keychain::KeychainError> {
            if self.broken {
                return Err(keychain::KeychainError);
            }
            self.kept.set(true);
            Ok(())
        }
        fn delete(&self, _: &ServerUrl, _: &str) -> Result<(), keychain::KeychainError> {
            if self.broken {
                return Err(keychain::KeychainError);
            }
            self.kept.set(false);
            Ok(())
        }
    }

    #[test]
    fn remember_on_keeps_the_password_and_off_removes_it() {
        let state = session(false);
        let store = FakeStore::default();
        set_remember_in(&store, &state, true).unwrap();
        assert!(store.kept.get());
        assert!(state.info().unwrap().remembered);
        // Off: gone from the store; the session goes on, and quitting now
        // revokes it (`on_exit` skips only remembered sessions).
        set_remember_in(&store, &state, false).unwrap();
        assert!(!store.kept.get());
        assert!(!state.info().unwrap().remembered);
    }

    #[test]
    fn remember_stays_as_it_was_when_the_store_refuses() {
        let store = FakeStore {
            broken: true,
            ..Default::default()
        };
        for before in [true, false] {
            let state = session(before);
            assert_eq!(
                set_remember_in(&store, &state, !before),
                Err(LoginError::Keychain)
            );
            assert_eq!(state.info().unwrap().remembered, before);
        }
    }

    #[test]
    fn remember_without_a_session_touches_no_password() {
        let store = FakeStore {
            broken: true,
            ..Default::default()
        };
        assert_eq!(set_remember_in(&store, &AuthState::default(), true), Ok(()));
    }

    #[test]
    fn errors_map_without_details() {
        assert_eq!(
            LoginError::from(NetError::Server(500)),
            LoginError::Unexpected
        );
        assert_eq!(
            LoginError::from(NetError::InvalidCertificate),
            LoginError::InvalidCertificate
        );
        assert_eq!(
            LoginError::from(ServerError::NotHttps),
            LoginError::NotHttps
        );
    }
}

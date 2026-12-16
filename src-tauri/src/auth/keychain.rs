//! "Lembrar o login neste computador": the app password in the system's
//! credential store (Keychain on macOS, Credential Manager on Windows), never
//! in a file of the app (docs/05, step 5).
//!
//! Entry: service `DoNote`, account `<server>/<loginName>`, so the store shows
//! `DoNote/<server>/<loginName>`.

use secrecy::{ExposeSecret, SecretString};

use super::login_flow::Credentials;
use super::server::ServerUrl;

const SERVICE: &str = "DoNote";

#[derive(Debug, thiserror::Error)]
#[error("credential store unavailable")]
pub struct KeychainError;

fn entry(server: &ServerUrl, login_name: &str) -> Result<keyring::Entry, KeychainError> {
    keyring::Entry::new(SERVICE, &format!("{server}/{login_name}")).map_err(|_| KeychainError)
}

pub fn store(credentials: &Credentials) -> Result<(), KeychainError> {
    entry(&credentials.server, &credentials.login_name)?
        .set_password(credentials.app_password.expose_secret())
        .map_err(|_| KeychainError)
}

/// `Ok(None)` when nothing is remembered for this account.
// Used when the app opens (v0.2); until then only by the test below.
#[cfg_attr(not(all(test, any(windows, target_os = "macos"))), allow(dead_code))]
pub fn load(server: &ServerUrl, login_name: &str) -> Result<Option<SecretString>, KeychainError> {
    match entry(server, login_name)?.get_password() {
        Ok(password) => Ok(Some(SecretString::from(password))),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(_) => Err(KeychainError),
    }
}

/// Removing what is not there is not an error.
pub fn delete(server: &ServerUrl, login_name: &str) -> Result<(), KeychainError> {
    match entry(server, login_name)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(_) => Err(KeychainError),
    }
}

/// Uses the real credential store, so it is ignored by default; CI runs it
/// with `--ignored keychain` on Windows and macOS.
#[cfg(all(test, any(windows, target_os = "macos")))]
mod tests {
    use super::*;

    #[test]
    #[ignore = "uses the real credential store; run in CI with --ignored"]
    fn keychain_store_load_delete() {
        let server = ServerUrl::parse("teste.donote.invalid").unwrap();
        let login = format!("teste-{}", std::process::id());
        let credentials = Credentials {
            server: server.clone(),
            login_name: login.clone(),
            app_password: SecretString::from("senha-de-aplicativo-de-teste"),
        };
        store(&credentials).expect("store");
        let loaded = load(&server, &login).expect("load").expect("remembered");
        assert_eq!(loaded.expose_secret(), "senha-de-aplicativo-de-teste");
        delete(&server, &login).expect("delete");
        assert!(load(&server, &login).expect("load").is_none());
        delete(&server, &login).expect("delete twice");
    }
}

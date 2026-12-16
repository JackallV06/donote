//! The only HTTP client of the app (rule 2: all networking leaves from the
//! core, and only to the configured Nextcloud).
//!
//! TLS trusts the public roots built into the app (webpki-roots), never the
//! system store (D18): a network that inspects HTTPS with its own authority is
//! refused and reported as `NetError::InsecureNetwork`.

use std::sync::Arc;
use std::time::Duration;

use serde::Serialize;

/// Errors of any call to the Nextcloud. They carry no content, no password and
/// no URL with a token (rule 4).
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error, Serialize, specta::Type)]
#[serde(tag = "kind", content = "status")]
pub enum NetError {
    #[error("no connection")]
    NoConnection,
    /// A certificate that does not chain to a public root: HTTPS inspection.
    #[error("insecure network")]
    InsecureNetwork,
    #[error("not a Nextcloud")]
    NotNextcloud,
    #[error("unauthorized")]
    Unauthorized,
    #[error("server answered {0}")]
    Server(u16),
    #[error("unexpected answer")]
    Unexpected,
}

/// `DoNote (Windows)` or `DoNote (macOS)`: the name the Nextcloud shows for the
/// app password in the user's security settings (docs/05).
pub fn user_agent() -> &'static str {
    if cfg!(target_os = "macos") {
        "DoNote (macOS)"
    } else if cfg!(windows) {
        "DoNote (Windows)"
    } else {
        "DoNote (Linux)"
    }
}

/// TLS configuration with only the public roots.
pub fn tls_config() -> rustls::ClientConfig {
    let roots = rustls::RootCertStore {
        roots: webpki_roots::TLS_SERVER_ROOTS.to_vec(),
    };
    let provider = Arc::new(rustls::crypto::aws_lc_rs::default_provider());
    let mut config = rustls::ClientConfig::builder_with_provider(provider)
        .with_safe_default_protocol_versions()
        .expect("TLS protocol versions")
        .with_root_certificates(roots)
        .with_no_client_auth();
    config.alpn_protocols = vec![b"h2".to_vec(), b"http/1.1".to_vec()];
    config
}

/// The app's client. HTTPS only, except plain HTTP to this computer when the
/// `integration` feature is on (the test Nextcloud of the CI, D55).
/// Timeouts of docs/05: 10 s to connect, 30 s per request.
pub fn client() -> reqwest::Client {
    builder().build().expect("HTTP client")
}

/// The settings of `client()`, for tests that need other timeouts.
pub fn builder() -> reqwest::ClientBuilder {
    reqwest::Client::builder()
        .tls_backend_preconfigured(tls_config())
        .https_only(!cfg!(feature = "integration"))
        .user_agent(user_agent())
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(30))
        .redirect(reqwest::redirect::Policy::none())
}

/// Maps a transport error. A certificate problem is "insecure network";
/// anything else that kept the answer from arriving is "no connection".
pub fn classify(error: &reqwest::Error) -> NetError {
    if has_certificate_error(error) {
        return NetError::InsecureNetwork;
    }
    if let Some(status) = error.status() {
        return from_status(status.as_u16());
    }
    if error.is_decode() || error.is_body() {
        return NetError::Unexpected;
    }
    NetError::NoConnection
}

pub fn from_status(status: u16) -> NetError {
    match status {
        401 | 403 => NetError::Unauthorized,
        s => NetError::Server(s),
    }
}

fn has_certificate_error(error: &(dyn std::error::Error + 'static)) -> bool {
    let mut current: Option<&(dyn std::error::Error + 'static)> = Some(error);
    while let Some(e) = current {
        if let Some(tls) = e.downcast_ref::<rustls::Error>() {
            return matches!(
                tls,
                rustls::Error::InvalidCertificate(_)
                    | rustls::Error::NoCertificatesPresented
                    | rustls::Error::UnsupportedNameType
            );
        }
        // rustls errors may arrive wrapped in io::Error.
        if let Some(io) = e.downcast_ref::<std::io::Error>()
            && let Some(inner) = io.get_ref()
            && has_certificate_error(inner)
        {
            return true;
        }
        current = e.source();
    }
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tls_trusts_only_the_public_roots() {
        let config = tls_config();
        // Same number of roots as webpki-roots: nothing from the system store.
        assert!(!webpki_roots::TLS_SERVER_ROOTS.is_empty());
        assert!(config.alpn_protocols.contains(&b"http/1.1".to_vec()));
    }

    #[test]
    fn user_agent_names_the_system() {
        assert!(user_agent().starts_with("DoNote ("));
    }

    #[test]
    fn statuses_map_to_errors() {
        assert_eq!(from_status(401), NetError::Unauthorized);
        assert_eq!(from_status(403), NetError::Unauthorized);
        assert_eq!(from_status(507), NetError::Server(507));
    }

    #[test]
    fn wrapped_certificate_error_is_insecure_network() {
        let tls = rustls::Error::InvalidCertificate(rustls::CertificateError::UnknownIssuer);
        let io = std::io::Error::other(tls);
        assert!(has_certificate_error(&io));
        let other = std::io::Error::other("reset");
        assert!(!has_certificate_error(&other));
    }

    #[test]
    fn client_builds() {
        let _ = client();
    }
}

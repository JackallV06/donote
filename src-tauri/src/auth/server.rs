//! The Nextcloud address the user typed, normalized (docs/11, Acesso-03:
//! accepts it with or without `https://`; keeps `https://host[/path]`).

use std::fmt;

use serde::Serialize;
use url::Url;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ServerUrl(Url);

#[derive(Debug, Clone, Copy, PartialEq, Eq, thiserror::Error, Serialize, specta::Type)]
pub enum ServerError {
    #[error("empty address")]
    Empty,
    #[error("invalid address")]
    Invalid,
    /// `http://` or another scheme: the app only talks HTTPS.
    #[error("not https")]
    NotHttps,
}

impl ServerUrl {
    pub fn parse(input: &str) -> Result<Self, ServerError> {
        let input = input.trim();
        if input.is_empty() {
            return Err(ServerError::Empty);
        }
        let with_scheme = if input.contains("://") {
            input.to_string()
        } else {
            format!("https://{input}")
        };
        let mut url = Url::parse(&with_scheme).map_err(|_| ServerError::Invalid)?;
        let allowed = url.scheme() == "https" || (url.scheme() == "http" && allows_http(&url));
        if !allowed {
            return Err(ServerError::NotHttps);
        }
        if url.host_str().is_none_or(str::is_empty)
            || !url.username().is_empty()
            || url.password().is_some()
        {
            return Err(ServerError::Invalid);
        }
        url.set_query(None);
        url.set_fragment(None);
        let path = url.path().trim_end_matches('/');
        let path = path.strip_suffix("/index.php").unwrap_or(path);
        let path = path.trim_end_matches('/').to_string();
        url.set_path(&path);
        Ok(Self(url))
    }

    /// `https://host[:port][/path]`, without a trailing slash.
    pub fn as_str(&self) -> &str {
        self.0.as_str().trim_end_matches('/')
    }

    /// Address of a path on this server, e.g. `index.php/login/v2`.
    pub fn join(&self, path: &str) -> String {
        format!("{}/{}", self.as_str(), path.trim_start_matches('/'))
    }

    /// True when `other` has the same scheme, host and port: the Login Flow
    /// only sends its token back to the server the user chose.
    pub fn same_origin(&self, other: &Url) -> bool {
        self.0.origin() == other.origin()
    }
}

impl fmt::Display for ServerUrl {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

/// Plain HTTP only to this computer, and only in the integration build that
/// talks to the CI's test Nextcloud (D55).
fn allows_http(url: &Url) -> bool {
    cfg!(feature = "integration")
        && matches!(url.host_str(), Some("127.0.0.1" | "localhost" | "[::1]"))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ok(input: &str) -> String {
        ServerUrl::parse(input).expect(input).to_string()
    }

    #[test]
    fn adds_https_and_drops_the_trailing_slash() {
        assert_eq!(ok("nuvem.exemplo.com.br"), "https://nuvem.exemplo.com.br");
        assert_eq!(
            ok(" https://nuvem.exemplo.com.br/ "),
            "https://nuvem.exemplo.com.br"
        );
        assert_eq!(ok("NUVEM.Exemplo.com.br"), "https://nuvem.exemplo.com.br");
    }

    #[test]
    fn keeps_a_subfolder_and_port_and_drops_index_php() {
        assert_eq!(
            ok("https://exemplo.com.br:8443/nextcloud/index.php/"),
            "https://exemplo.com.br:8443/nextcloud"
        );
        assert_eq!(
            ok("exemplo.com.br/nextcloud?x=1#y"),
            "https://exemplo.com.br/nextcloud"
        );
    }

    #[test]
    fn refuses_unsafe_or_broken_addresses() {
        assert_eq!(ServerUrl::parse("  "), Err(ServerError::Empty));
        assert_eq!(
            ServerUrl::parse("http://nuvem.exemplo.com.br"),
            Err(ServerError::NotHttps)
        );
        assert_eq!(
            ServerUrl::parse("ftp://nuvem.exemplo.com.br"),
            Err(ServerError::NotHttps)
        );
        assert_eq!(
            ServerUrl::parse("https://usuario:senha@nuvem.exemplo.com.br"),
            Err(ServerError::Invalid)
        );
        assert_eq!(ServerUrl::parse("https://"), Err(ServerError::Invalid));
    }

    #[test]
    #[cfg(not(feature = "integration"))]
    fn refuses_http_even_on_this_computer() {
        assert_eq!(
            ServerUrl::parse("http://127.0.0.1:8080"),
            Err(ServerError::NotHttps)
        );
    }

    #[test]
    fn joins_paths_and_compares_origins() {
        let s = ServerUrl::parse("nuvem.exemplo.com.br/nc").unwrap();
        assert_eq!(
            s.join("/index.php/login/v2"),
            "https://nuvem.exemplo.com.br/nc/index.php/login/v2"
        );
        assert!(
            s.same_origin(&Url::parse("https://nuvem.exemplo.com.br/nc/login/v2/poll").unwrap())
        );
        assert!(!s.same_origin(&Url::parse("https://outro.com.br/login/v2/poll").unwrap()));
        assert!(!s.same_origin(&Url::parse("http://nuvem.exemplo.com.br/login/v2/poll").unwrap()));
    }
}

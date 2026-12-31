//! WebDAV client of the Nextcloud (docs/05, story 0.1-06): PROPFIND, GET,
//! PUT with `If-Match` / `If-None-Match`, DELETE with `If-Match`, MKCOL.
//!
//! The client is bound to one notes folder; every path is relative to it
//! (`DavPath`), so nothing outside the notes folder can be named. It carries no
//! retry logic: the sync layer decides what to do with each `DavError`.
//! Bodies are the notes' plain Markdown, in the folder format of docs/04 (rule 3, D69).

// The sync layer (v0.2) is the first user; until then only the integration
// tests use all of it.
#![cfg_attr(not(all(test, feature = "integration")), allow(dead_code))]

#[cfg(all(test, feature = "integration"))]
mod integration_tests;
pub mod path;
#[cfg(all(test, any(windows, target_os = "macos")))]
mod real_server_test;
mod xml;

use reqwest::header::{ETAG, HeaderMap, HeaderValue, IF_MATCH, IF_NONE_MATCH};
use reqwest::{Method, RequestBuilder, Response, StatusCode};
use secrecy::{ExposeSecret, SecretString};
use serde::Deserialize;

use crate::auth::login_flow::Credentials;
use crate::net::{self, NetError};

pub use path::DavPath;

/// What went wrong, in the terms of docs/05, "Erros". Carries no path and no
/// content (rule 4).
#[derive(Debug, Clone, Copy, PartialEq, Eq, thiserror::Error)]
pub enum DavError {
    #[error("no connection")]
    NoConnection,
    #[error("invalid certificate")]
    InvalidCertificate,
    /// 401: app password revoked or wrong.
    #[error("unauthorized")]
    Unauthorized,
    /// 403: no permission, or a name the server refuses.
    #[error("forbidden")]
    Forbidden,
    /// 404.
    #[error("not found")]
    NotFound,
    /// 409: the folder that should hold the item does not exist.
    #[error("parent folder not found")]
    ParentNotFound,
    /// 405 on MKCOL: the folder is already there.
    #[error("already exists")]
    AlreadyExists,
    /// 412: the ETag changed (conflict), or `If-None-Match: *` found a file.
    #[error("precondition failed")]
    PreconditionFailed,
    /// 423: locked on the server.
    #[error("locked")]
    Locked,
    /// 507: no space left.
    #[error("insufficient storage")]
    InsufficientStorage,
    /// Any other status, 5xx included.
    #[error("server answered {0}")]
    Server(u16),
    /// An answer the client cannot read.
    #[error("unexpected answer")]
    Unexpected,
}

pub fn from_status(status: u16) -> DavError {
    match status {
        401 => DavError::Unauthorized,
        403 => DavError::Forbidden,
        404 => DavError::NotFound,
        409 => DavError::ParentNotFound,
        412 => DavError::PreconditionFailed,
        423 => DavError::Locked,
        507 => DavError::InsufficientStorage,
        s => DavError::Server(s),
    }
}

impl From<NetError> for DavError {
    fn from(e: NetError) -> Self {
        match e {
            NetError::NoConnection => Self::NoConnection,
            NetError::InvalidCertificate => Self::InvalidCertificate,
            NetError::Unauthorized => Self::Unauthorized,
            NetError::Server(s) => from_status(s),
            NetError::NotNextcloud | NetError::Unexpected => Self::Unexpected,
        }
    }
}

fn transport(e: &reqwest::Error) -> DavError {
    net::classify(e).into()
}

/// An ETag exactly as `If-Match` needs it (quoted).
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct Etag(String);

impl Etag {
    pub fn new(raw: &str) -> Option<Self> {
        let raw = raw.trim();
        let raw = raw.strip_prefix("W/").unwrap_or(raw);
        if raw.is_empty() || raw.contains(['\r', '\n']) {
            return None;
        }
        if raw.len() >= 2 && raw.starts_with('"') && raw.ends_with('"') {
            Some(Self(raw.to_string()))
        } else {
            Some(Self(format!("\"{}\"", raw.trim_matches('"'))))
        }
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }

    fn header(&self) -> Result<HeaderValue, DavError> {
        HeaderValue::from_str(&self.0).map_err(|_| DavError::Unexpected)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Depth {
    Zero,
    One,
}

/// One item of a PROPFIND answer.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub path: DavPath,
    pub is_collection: bool,
    pub etag: Option<Etag>,
    pub last_modified: Option<String>,
    pub size: Option<u64>,
    pub file_id: Option<String>,
    /// Shared by or with the user (docs/07, step 5).
    pub shared: bool,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Download {
    pub body: Vec<u8>,
    pub etag: Option<Etag>,
}

/// The condition of a PUT (docs/05): create only if absent, or replace only
/// the version the app knows.
#[derive(Debug, Clone, Copy)]
pub enum Put<'a> {
    Create,
    Replace(&'a Etag),
}

pub struct Client {
    http: reqwest::Client,
    login_name: String,
    password: SecretString,
    /// `<server>/remote.php/dav/files/<user id>/<folder>`, encoded, no slash.
    root_url: String,
    /// Decoded path segments of `root_url`, to map hrefs back.
    root_segments: Vec<String>,
}

impl Client {
    /// Asks the server for the user id (it may differ from the login name,
    /// e.g. when logging in with an e-mail) and binds the client to `folder`.
    pub async fn connect(
        http: reqwest::Client,
        credentials: &Credentials,
        folder: &DavPath,
    ) -> Result<Self, DavError> {
        let user_id = user_id(&http, credentials).await?;
        Self::new(http, credentials, &user_id, folder)
    }

    pub fn new(
        http: reqwest::Client,
        credentials: &Credentials,
        user_id: &str,
        folder: &DavPath,
    ) -> Result<Self, DavError> {
        let root_url = format!(
            "{}/remote.php/dav/files/{}{}{}",
            credentials.server.as_str(),
            path::encode_segment(user_id),
            if folder.is_root() { "" } else { "/" },
            folder.encoded()
        );
        let parsed = url::Url::parse(&root_url).map_err(|_| DavError::Unexpected)?;
        let root_segments = path::decoded_segments(parsed.path()).ok_or(DavError::Unexpected)?;
        Ok(Self {
            http,
            login_name: credentials.login_name.clone(),
            password: SecretString::from(credentials.app_password.expose_secret().to_owned()),
            root_url,
            root_segments,
        })
    }

    fn url(&self, path: &DavPath) -> String {
        if path.is_root() {
            self.root_url.clone()
        } else {
            format!("{}/{}", self.root_url, path.encoded())
        }
    }

    fn request(&self, method: Method, path: &DavPath) -> RequestBuilder {
        self.http
            .request(method, self.url(path))
            .basic_auth(&self.login_name, Some(self.password.expose_secret()))
    }

    async fn send(&self, request: RequestBuilder) -> Result<Response, DavError> {
        request.send().await.map_err(|e| transport(&e))
    }

    pub async fn propfind(&self, path: &DavPath, depth: Depth) -> Result<Vec<Entry>, DavError> {
        let request = self
            .request(Method::from_bytes(b"PROPFIND").expect("method"), path)
            .header(
                "Depth",
                match depth {
                    Depth::Zero => "0",
                    Depth::One => "1",
                },
            )
            .header("Content-Type", "application/xml; charset=utf-8")
            .body(xml::PROPFIND_BODY);
        let response = self.send(request).await?;
        if response.status() != StatusCode::MULTI_STATUS {
            return Err(from_status(response.status().as_u16()));
        }
        let body = response.text().await.map_err(|e| transport(&e))?;
        let raw = xml::parse_multistatus(&body).map_err(|_| DavError::Unexpected)?;
        raw.into_iter()
            .map(|r| {
                let path =
                    DavPath::from_href(&r.href, &self.root_segments).ok_or(DavError::Unexpected)?;
                Ok(Entry {
                    path,
                    is_collection: r.is_collection,
                    etag: r.etag.as_deref().and_then(Etag::new),
                    last_modified: r.last_modified,
                    size: r.content_length,
                    file_id: r.file_id,
                    shared: r.shared,
                })
            })
            .collect()
    }

    pub async fn get(&self, path: &DavPath) -> Result<Download, DavError> {
        let response = self.send(self.request(Method::GET, path)).await?;
        if response.status() != StatusCode::OK {
            return Err(from_status(response.status().as_u16()));
        }
        let etag = etag_of(response.headers());
        let body = response.bytes().await.map_err(|e| transport(&e))?.to_vec();
        Ok(Download { body, etag })
    }

    /// Returns the new ETag when the server sends it (the Nextcloud does).
    pub async fn put(
        &self,
        path: &DavPath,
        body: Vec<u8>,
        condition: Put<'_>,
    ) -> Result<Option<Etag>, DavError> {
        let request = self
            .request(Method::PUT, path)
            .header("Content-Type", "application/octet-stream");
        let request = match condition {
            Put::Create => request.header(IF_NONE_MATCH, "*"),
            Put::Replace(etag) => request.header(IF_MATCH, etag.header()?),
        };
        let response = self.send(request.body(body)).await?;
        match response.status() {
            StatusCode::CREATED | StatusCode::NO_CONTENT | StatusCode::OK => {
                Ok(etag_of(response.headers()))
            }
            s => Err(from_status(s.as_u16())),
        }
    }

    pub async fn delete(&self, path: &DavPath, etag: &Etag) -> Result<(), DavError> {
        if path.is_root() {
            // The notes folder itself is never deleted by the app.
            return Err(DavError::Forbidden);
        }
        let request = self
            .request(Method::DELETE, path)
            .header(IF_MATCH, etag.header()?);
        let response = self.send(request).await?;
        match response.status() {
            StatusCode::NO_CONTENT | StatusCode::OK => Ok(()),
            s => Err(from_status(s.as_u16())),
        }
    }

    /// Renames or moves a file or folder, never over something else (412
    /// then). Without `If-Match`: the Nextcloud refuses it on folders.
    pub async fn rename(&self, from: &DavPath, to: &DavPath) -> Result<(), DavError> {
        if from.is_root() || to.is_root() {
            return Err(DavError::Forbidden);
        }
        let request = self
            .request(Method::from_bytes(b"MOVE").expect("method"), from)
            .header("Destination", self.url(to))
            .header("Overwrite", "F");
        let response = self.send(request).await?;
        match response.status() {
            StatusCode::CREATED | StatusCode::NO_CONTENT => Ok(()),
            s => Err(from_status(s.as_u16())),
        }
    }

    /// Folders directly inside `path`, by name, without hidden ones
    /// (Acesso-05).
    pub async fn list_folders(&self, path: &DavPath) -> Result<Vec<Entry>, DavError> {
        let mut entries = self.propfind(path, Depth::One).await?;
        entries.retain(|e| {
            e.is_collection && e.path != *path && !e.path.name().is_some_and(|n| n.starts_with('.'))
        });
        entries.sort_by_key(|e| e.path.name().map(str::to_lowercase));
        Ok(entries)
    }

    pub async fn mkcol(&self, path: &DavPath) -> Result<(), DavError> {
        let request = self.request(Method::from_bytes(b"MKCOL").expect("method"), path);
        let response = self.send(request).await?;
        match response.status() {
            StatusCode::CREATED => Ok(()),
            StatusCode::METHOD_NOT_ALLOWED => Err(DavError::AlreadyExists),
            s => Err(from_status(s.as_u16())),
        }
    }
}

/// `OC-ETag` first: the Nextcloud sends it when a proxy could rewrite `ETag`.
fn etag_of(headers: &HeaderMap) -> Option<Etag> {
    headers
        .get("OC-ETag")
        .or_else(|| headers.get(ETAG))
        .and_then(|v| v.to_str().ok())
        .and_then(Etag::new)
}

/// The user id of the account (OCS `cloud/user`).
async fn user_id(http: &reqwest::Client, credentials: &Credentials) -> Result<String, DavError> {
    #[derive(Deserialize)]
    struct Answer {
        ocs: Ocs,
    }
    #[derive(Deserialize)]
    struct Ocs {
        data: Data,
    }
    #[derive(Deserialize)]
    struct Data {
        id: String,
    }
    let response = http
        .get(credentials.server.join("ocs/v2.php/cloud/user?format=json"))
        .basic_auth(
            &credentials.login_name,
            Some(credentials.app_password.expose_secret()),
        )
        .header("OCS-APIREQUEST", "true")
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|e| transport(&e))?;
    if response.status() != StatusCode::OK {
        return Err(from_status(response.status().as_u16()));
    }
    let answer: Answer = response.json().await.map_err(|_| DavError::Unexpected)?;
    if answer.ocs.data.id.is_empty() {
        return Err(DavError::Unexpected);
    }
    Ok(answer.ocs.data.id)
}

/// For tests: credentials without going through the Login Flow.
#[cfg(test)]
pub(crate) fn credentials(server: &str, login: &str, password: &str) -> Credentials {
    Credentials {
        server: crate::auth::server::ServerUrl::parse(server).expect("server"),
        login_name: login.to_string(),
        app_password: SecretString::from(password.to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn statuses_map_to_the_errors_of_docs_05() {
        assert_eq!(from_status(401), DavError::Unauthorized);
        assert_eq!(from_status(403), DavError::Forbidden);
        assert_eq!(from_status(404), DavError::NotFound);
        assert_eq!(from_status(409), DavError::ParentNotFound);
        assert_eq!(from_status(412), DavError::PreconditionFailed);
        assert_eq!(from_status(423), DavError::Locked);
        assert_eq!(from_status(507), DavError::InsufficientStorage);
        assert_eq!(from_status(503), DavError::Server(503));
        assert_eq!(
            DavError::from(NetError::InvalidCertificate),
            DavError::InvalidCertificate
        );
        assert_eq!(
            DavError::from(NetError::NoConnection),
            DavError::NoConnection
        );
        assert_eq!(
            DavError::from(NetError::Server(507)),
            DavError::InsufficientStorage
        );
    }

    #[test]
    fn etags_are_kept_quoted() {
        assert_eq!(Etag::new("\"abc\"").unwrap().as_str(), "\"abc\"");
        assert_eq!(Etag::new("abc").unwrap().as_str(), "\"abc\"");
        assert_eq!(Etag::new("W/\"abc\"").unwrap().as_str(), "\"abc\"");
        assert_eq!(Etag::new("  "), None);
        assert_eq!(Etag::new("a\nb"), None);
    }

    #[test]
    fn urls_encode_user_folder_and_path() {
        let c = credentials(
            "https://nuvem.exemplo.com.br/nc",
            "ana@exemplo.com.br",
            &crate::test_support::random_password(),
        );
        let folder = DavPath::parse("DoNote testes").unwrap();
        let client = Client::new(net::client(), &c, "ana lúcia", &folder).unwrap();
        assert_eq!(
            client.url(&DavPath::parse("notes/a b.md").unwrap()),
            "https://nuvem.exemplo.com.br/nc/remote.php/dav/files/ana%20l%C3%BAcia/DoNote%20testes/notes/a%20b.md"
        );
        assert_eq!(
            client.root_segments,
            [
                "nc",
                "remote.php",
                "dav",
                "files",
                "ana lúcia",
                "DoNote testes"
            ]
        );
        assert_eq!(
            client.url(&DavPath::root()),
            "https://nuvem.exemplo.com.br/nc/remote.php/dav/files/ana%20l%C3%BAcia/DoNote%20testes"
        );
    }

    #[test]
    fn etag_header_prefers_oc_etag() {
        let mut h = HeaderMap::new();
        h.insert(ETAG, HeaderValue::from_static("\"proxy\""));
        h.insert("OC-ETag", HeaderValue::from_static("\"nextcloud\""));
        assert_eq!(etag_of(&h).unwrap().as_str(), "\"nextcloud\"");
        h.remove("OC-ETag");
        assert_eq!(etag_of(&h).unwrap().as_str(), "\"proxy\"");
    }
}

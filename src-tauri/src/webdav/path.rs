//! Paths inside the vault folder, as plain segments. They become URLs only in
//! one place, with every segment percent-encoded (docs/05, "Endereços").

use std::fmt;

use percent_encoding::{AsciiSet, NON_ALPHANUMERIC, percent_decode_str, utf8_percent_encode};

/// Everything but the unreserved characters of RFC 3986 is encoded.
const SEGMENT: &AsciiSet = &NON_ALPHANUMERIC
    .remove(b'-')
    .remove(b'.')
    .remove(b'_')
    .remove(b'~');

#[derive(Debug, Clone, PartialEq, Eq, Hash, Default)]
pub struct DavPath(Vec<String>);

#[derive(Debug, Clone, Copy, PartialEq, Eq, thiserror::Error)]
#[error("invalid path")]
pub struct PathError;

impl DavPath {
    /// The vault folder itself.
    pub fn root() -> Self {
        Self::default()
    }

    /// `notes/<uuid>.age`; empty or `/` is the root. `.`, `..`, empty
    /// segments, backslashes and control characters are refused.
    pub fn parse(path: &str) -> Result<Self, PathError> {
        let trimmed = path.trim_matches('/');
        if trimmed.is_empty() {
            return Ok(Self::root());
        }
        let mut out = Self::root();
        for segment in trimmed.split('/') {
            out = out.child(segment)?;
        }
        Ok(out)
    }

    pub fn child(&self, name: &str) -> Result<Self, PathError> {
        let valid = !name.is_empty()
            && name != "."
            && name != ".."
            && !name.contains(['/', '\\'])
            && !name.chars().any(char::is_control);
        if !valid {
            return Err(PathError);
        }
        let mut segments = self.0.clone();
        segments.push(name.to_string());
        Ok(Self(segments))
    }

    pub fn is_root(&self) -> bool {
        self.0.is_empty()
    }

    pub fn segments(&self) -> &[String] {
        &self.0
    }

    /// Last segment; `None` for the root.
    pub fn name(&self) -> Option<&str> {
        self.0.last().map(String::as_str)
    }

    /// Percent-encoded segments joined by `/`, without leading slash.
    pub fn encoded(&self) -> String {
        self.0
            .iter()
            .map(|s| utf8_percent_encode(s, SEGMENT).to_string())
            .collect::<Vec<_>>()
            .join("/")
    }

    /// The path of `href` (absolute URL or absolute path, as a multistatus
    /// carries it) relative to the folder whose decoded path segments are
    /// `base`. `None` when the href is outside it or badly encoded.
    pub fn from_href(href: &str, base: &[String]) -> Option<Self> {
        let path = match href.find("://") {
            Some(i) => {
                let after = &href[i + 3..];
                &after[after.find('/')?..]
            }
            None => href,
        };
        let path = path.split(['?', '#']).next()?;
        let mut decoded = Vec::new();
        for raw in path.split('/').filter(|s| !s.is_empty()) {
            decoded.push(percent_decode_str(raw).decode_utf8().ok()?.into_owned());
        }
        let rest = decoded.strip_prefix(base)?;
        let mut out = Self::root();
        for segment in rest {
            out = out.child(segment).ok()?;
        }
        Some(out)
    }
}

impl fmt::Display for DavPath {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "/{}", self.0.join("/"))
    }
}

/// Decoded, non-empty segments of a URL path.
pub fn decoded_segments(path: &str) -> Option<Vec<String>> {
    path.split('/')
        .filter(|s| !s.is_empty())
        .map(|s| {
            percent_decode_str(s)
                .decode_utf8()
                .ok()
                .map(|c| c.into_owned())
        })
        .collect()
}

pub fn encode_segment(segment: &str) -> String {
    utf8_percent_encode(segment, SEGMENT).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_and_encodes_every_segment() {
        let p = DavPath::parse("/notes/café x#1?.age/").unwrap();
        assert_eq!(p.segments(), ["notes", "café x#1?.age"]);
        assert_eq!(p.encoded(), "notes/caf%C3%A9%20x%231%3F.age");
        assert_eq!(p.name(), Some("café x#1?.age"));
        assert!(DavPath::parse("").unwrap().is_root());
        assert!(DavPath::parse("/").unwrap().is_root());
        assert_eq!(DavPath::root().encoded(), "");
    }

    #[test]
    fn refuses_paths_that_could_leave_the_vault() {
        for bad in [
            "..",
            "notes/../x",
            "a//b",
            "a/./b",
            "a\\b",
            "a/\u{0}b",
            "a/b\nc",
        ] {
            assert_eq!(DavPath::parse(bad), Err(PathError), "{bad:?}");
        }
        assert!(DavPath::root().child("..").is_err());
        assert!(DavPath::root().child("").is_err());
        assert!(DavPath::root().child("a/b").is_err());
    }

    #[test]
    fn maps_hrefs_back_to_paths() {
        let base: Vec<String> = ["remote.php", "dav", "files", "ana lúcia", "DoNote-testes"]
            .map(String::from)
            .to_vec();
        let p = DavPath::from_href(
            "/remote.php/dav/files/ana%20l%C3%BAcia/DoNote-testes/notes/caf%c3%a9.age",
            &base,
        )
        .unwrap();
        assert_eq!(p.segments(), ["notes", "café.age"]);
        let root = DavPath::from_href(
            "https://nuvem.exemplo.com.br/remote.php/dav/files/ana%20l%C3%BAcia/DoNote-testes/",
            &base,
        )
        .unwrap();
        assert!(root.is_root());
        assert_eq!(
            DavPath::from_href("/remote.php/dav/files/outro/DoNote-testes/x", &base),
            None
        );
        assert_eq!(
            DavPath::from_href(
                "/remote.php/dav/files/ana%20l%C3%BAcia/DoNote-testes/%2e%2e",
                &base
            ),
            None,
            "an encoded .. is still refused"
        );
        assert_eq!(
            DavPath::from_href("/remote.php/dav/files/an%FF/x", &base),
            None
        );
    }

    #[test]
    fn decodes_url_segments() {
        assert_eq!(
            decoded_segments("/nc/remote.php/dav/files/a%20b/").unwrap(),
            ["nc", "remote.php", "dav", "files", "a b"]
        );
        assert_eq!(encode_segment("a b@c"), "a%20b%40c");
    }
}

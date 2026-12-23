//! PROPFIND request body and `207 Multi-Status` parsing (docs/05).
//!
//! Only the properties the DoNote asks for are read, and only from a
//! `propstat` whose status is 200. Elements are matched by namespace, not by
//! prefix: servers may use any prefix.

use quick_xml::events::Event;
use quick_xml::name::{Namespace, ResolveResult};
use quick_xml::reader::NsReader;

const DAV: &str = "DAV:";
const OC: &str = "http://owncloud.org/ns";

pub const PROPFIND_BODY: &str = concat!(
    r#"<?xml version="1.0" encoding="utf-8"?>"#,
    r#"<d:propfind xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns"><d:prop>"#,
    "<d:resourcetype/><d:getetag/><d:getlastmodified/><d:getcontentlength/><oc:fileid/>",
    "<oc:share-types/><oc:permissions/>",
    "</d:prop></d:propfind>"
);

/// One `<d:response>`, as the server sent it (the href is still encoded).
#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub struct RawEntry {
    pub href: String,
    pub is_collection: bool,
    pub etag: Option<String>,
    pub last_modified: Option<String>,
    pub content_length: Option<u64>,
    pub file_id: Option<String>,
    /// Shared by the user (`oc:share-types`) or with the user (`S` in
    /// `oc:permissions`): the notes folder warning of docs/07, step 5.
    pub shared: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ParseError;

#[derive(Clone, Copy, PartialEq, Eq)]
enum Prop {
    ETag,
    LastModified,
    ContentLength,
    FileId,
    Permissions,
}

#[derive(Default)]
struct PropStat {
    ok: bool,
    is_collection: bool,
    etag: Option<String>,
    last_modified: Option<String>,
    content_length: Option<u64>,
    file_id: Option<String>,
    shared: bool,
}

pub fn parse_multistatus(body: &str) -> Result<Vec<RawEntry>, ParseError> {
    let mut reader = NsReader::from_str(body);
    let mut entries = Vec::new();
    let mut seen_multistatus = false;

    let mut response: Option<RawEntry> = None;
    let mut propstat: Option<PropStat> = None;
    let mut in_href = false;
    let mut in_status = false;
    let mut in_resourcetype = false;
    let mut in_share_types = false;
    let mut prop: Option<Prop> = None;
    let mut text = String::new();

    loop {
        let (ns, event) = reader.read_resolved_event().map_err(|_| ParseError)?;
        let ns = match ns {
            ResolveResult::Bound(Namespace(ns)) => Some(ns.to_string()),
            _ => None,
        };
        match event {
            Event::Start(e) => {
                let local = e.local_name();
                let name = local.as_ref();
                text.clear();
                match (ns.as_deref(), name) {
                    (Some(DAV), "multistatus") => seen_multistatus = true,
                    (Some(DAV), "response") => response = Some(RawEntry::default()),
                    (Some(DAV), "href") if response.is_some() && propstat.is_none() => {
                        in_href = true
                    }
                    (Some(DAV), "propstat") if response.is_some() => {
                        propstat = Some(PropStat::default())
                    }
                    (Some(DAV), "status") if propstat.is_some() => in_status = true,
                    (Some(DAV), "resourcetype") if propstat.is_some() => in_resourcetype = true,
                    (Some(DAV), "collection") if in_resourcetype => {
                        if let Some(p) = propstat.as_mut() {
                            p.is_collection = true;
                        }
                    }
                    (Some(DAV), "getetag") if propstat.is_some() => prop = Some(Prop::ETag),
                    (Some(DAV), "getlastmodified") if propstat.is_some() => {
                        prop = Some(Prop::LastModified)
                    }
                    (Some(DAV), "getcontentlength") if propstat.is_some() => {
                        prop = Some(Prop::ContentLength)
                    }
                    (Some(OC), "fileid") if propstat.is_some() => prop = Some(Prop::FileId),
                    (Some(OC), "permissions") if propstat.is_some() => {
                        prop = Some(Prop::Permissions)
                    }
                    (Some(OC), "share-types") if propstat.is_some() => in_share_types = true,
                    (Some(OC), "share-type") if in_share_types => {
                        if let Some(p) = propstat.as_mut() {
                            p.shared = true;
                        }
                    }
                    _ => {}
                }
            }
            Event::Empty(e) => {
                let local = e.local_name();
                if ns.as_deref() == Some(DAV)
                    && local.as_ref() == "collection"
                    && in_resourcetype
                    && let Some(p) = propstat.as_mut()
                {
                    p.is_collection = true;
                }
            }
            Event::Text(t) => text.push_str(&t),
            Event::CData(t) => text.push_str(&t),
            Event::GeneralRef(r) => {
                if r.is_char_ref() {
                    let c = r.resolve_char_ref().map_err(|_| ParseError)?;
                    text.push(c.ok_or(ParseError)?);
                } else {
                    let entity =
                        quick_xml::escape::resolve_predefined_entity(&r).ok_or(ParseError)?;
                    text.push_str(entity);
                }
            }
            Event::End(e) => {
                let local = e.local_name();
                let name = local.as_ref();
                if ns.as_deref() == Some(DAV) && name == "href" && in_href {
                    if let Some(r) = response.as_mut() {
                        r.href = text.trim().to_string();
                    }
                    in_href = false;
                } else if ns.as_deref() == Some(DAV) && name == "status" && in_status {
                    if let Some(p) = propstat.as_mut() {
                        p.ok = status_is_ok(text.trim());
                    }
                    in_status = false;
                } else if ns.as_deref() == Some(DAV) && name == "resourcetype" {
                    in_resourcetype = false;
                } else if ns.as_deref() == Some(OC) && name == "share-types" {
                    in_share_types = false;
                } else if let Some(current) = prop
                    && is_prop_end(ns.as_deref(), name, current)
                {
                    if let Some(p) = propstat.as_mut() {
                        let value = text.trim().to_string();
                        match current {
                            Prop::ETag => p.etag = Some(value),
                            Prop::LastModified => p.last_modified = Some(value),
                            Prop::ContentLength => {
                                p.content_length = Some(value.parse().map_err(|_| ParseError)?)
                            }
                            Prop::FileId => p.file_id = Some(value),
                            Prop::Permissions => p.shared |= value.contains('S'),
                        }
                    }
                    prop = None;
                } else if ns.as_deref() == Some(DAV) && name == "propstat" {
                    if let (Some(p), Some(r)) = (propstat.take(), response.as_mut())
                        && p.ok
                    {
                        r.is_collection |= p.is_collection;
                        r.etag = r.etag.take().or(p.etag);
                        r.last_modified = r.last_modified.take().or(p.last_modified);
                        r.content_length = r.content_length.or(p.content_length);
                        r.file_id = r.file_id.take().or(p.file_id);
                        r.shared |= p.shared;
                    }
                } else if ns.as_deref() == Some(DAV) && name == "response" {
                    let r = response.take().ok_or(ParseError)?;
                    if r.href.is_empty() {
                        return Err(ParseError);
                    }
                    entries.push(r);
                }
                text.clear();
            }
            Event::Eof => break,
            _ => {}
        }
    }
    if !seen_multistatus {
        return Err(ParseError);
    }
    Ok(entries)
}

fn is_prop_end(ns: Option<&str>, name: &str, prop: Prop) -> bool {
    matches!(
        (ns, name, prop),
        (Some(DAV), "getetag", Prop::ETag)
            | (Some(DAV), "getlastmodified", Prop::LastModified)
            | (Some(DAV), "getcontentlength", Prop::ContentLength)
            | (Some(OC), "fileid", Prop::FileId)
            | (Some(OC), "permissions", Prop::Permissions)
    )
}

/// `HTTP/1.1 200 OK` and the like.
fn status_is_ok(status: &str) -> bool {
    status.split_whitespace().nth(1) == Some("200")
}

#[cfg(test)]
mod tests {
    use super::*;

    const NEXTCLOUD_DEPTH_1: &str = r#"<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:" xmlns:s="http://sabredav.org/ns" xmlns:oc="http://owncloud.org/ns" xmlns:nc="http://nextcloud.org/ns">
 <d:response>
  <d:href>/remote.php/dav/files/donote-test/DoNote-testes/</d:href>
  <d:propstat>
   <d:prop>
    <d:resourcetype><d:collection/></d:resourcetype>
    <d:getetag>&quot;6761a0c2e1b2f&quot;</d:getetag>
    <d:getlastmodified>Wed, 16 Dec 2026 17:00:00 GMT</d:getlastmodified>
    <oc:fileid>42</oc:fileid>
   </d:prop>
   <d:status>HTTP/1.1 200 OK</d:status>
  </d:propstat>
  <d:propstat>
   <d:prop><d:getcontentlength/></d:prop>
   <d:status>HTTP/1.1 404 Not Found</d:status>
  </d:propstat>
 </d:response>
 <d:response>
  <d:href>/remote.php/dav/files/donote-test/DoNote-testes/caf%c3%a9%20x.md</d:href>
  <d:propstat>
   <d:prop>
    <d:resourcetype/>
    <d:getetag>"0f3c"</d:getetag>
    <d:getcontentlength>1234</d:getcontentlength>
    <oc:fileid>43</oc:fileid>
   </d:prop>
   <d:status>HTTP/1.1 200 OK</d:status>
  </d:propstat>
 </d:response>
</d:multistatus>"#;

    #[test]
    fn reads_a_nextcloud_listing() {
        let entries = parse_multistatus(NEXTCLOUD_DEPTH_1).unwrap();
        assert_eq!(entries.len(), 2);
        let folder = &entries[0];
        assert_eq!(
            folder.href,
            "/remote.php/dav/files/donote-test/DoNote-testes/"
        );
        assert!(folder.is_collection);
        assert_eq!(folder.etag.as_deref(), Some("\"6761a0c2e1b2f\""));
        assert_eq!(folder.content_length, None, "the 404 propstat is ignored");
        assert_eq!(folder.file_id.as_deref(), Some("42"));
        let file = &entries[1];
        assert!(!file.is_collection);
        assert_eq!(file.etag.as_deref(), Some("\"0f3c\""));
        assert_eq!(file.content_length, Some(1234));
        assert_eq!(
            file.last_modified, None,
            "a property the server did not send stays empty"
        );
    }

    #[test]
    fn matches_by_namespace_not_by_prefix() {
        let body = r#"<?xml version="1.0"?>
<multistatus xmlns="DAV:"><response><href>/a/</href><propstat><prop>
<resourcetype><collection/></resourcetype><getetag>"e1"</getetag>
<x:fileid xmlns:x="http://owncloud.org/ns">7</x:fileid>
<y:getetag xmlns:y="urn:other">"wrong"</y:getetag>
</prop><status>HTTP/1.1 200 OK</status></propstat></response></multistatus>"#;
        let entries = parse_multistatus(body).unwrap();
        assert_eq!(entries[0].etag.as_deref(), Some("\"e1\""));
        assert_eq!(entries[0].file_id.as_deref(), Some("7"));
        assert!(entries[0].is_collection);
    }

    #[test]
    fn refuses_what_is_not_a_multistatus() {
        assert_eq!(
            parse_multistatus("<html><body>oi</body></html>"),
            Err(ParseError)
        );
        assert_eq!(parse_multistatus("not xml <"), Err(ParseError));
        let no_href = r#"<d:multistatus xmlns:d="DAV:"><d:response></d:response></d:multistatus>"#;
        assert_eq!(parse_multistatus(no_href), Err(ParseError));
        let bad_length = r#"<d:multistatus xmlns:d="DAV:"><d:response><d:href>/a</d:href><d:propstat><d:prop><d:getcontentlength>x</d:getcontentlength></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response></d:multistatus>"#;
        assert_eq!(parse_multistatus(bad_length), Err(ParseError));
    }

    #[test]
    fn reads_whether_a_folder_is_shared() {
        let body = r#"<d:multistatus xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">
<d:response><d:href>/mine/</d:href><d:propstat><d:prop>
 <d:resourcetype><d:collection/></d:resourcetype><oc:share-types/><oc:permissions>RGDNVCK</oc:permissions>
</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>
<d:response><d:href>/shared-by-me/</d:href><d:propstat><d:prop>
 <d:resourcetype><d:collection/></d:resourcetype><oc:share-types><oc:share-type>0</oc:share-type></oc:share-types><oc:permissions>RGDNVCK</oc:permissions>
</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>
<d:response><d:href>/shared-with-me/</d:href><d:propstat><d:prop>
 <d:resourcetype><d:collection/></d:resourcetype><oc:permissions>SRGDNVCK</oc:permissions>
</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>
</d:multistatus>"#;
        let shared: Vec<bool> = parse_multistatus(body)
            .unwrap()
            .iter()
            .map(|e| e.shared)
            .collect();
        assert_eq!(shared, [false, true, true]);
    }

    #[test]
    fn empty_multistatus_is_an_empty_list() {
        let body = r#"<d:multistatus xmlns:d="DAV:"></d:multistatus>"#;
        assert_eq!(parse_multistatus(body), Ok(vec![]));
    }
}

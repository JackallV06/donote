//! One note file: optional YAML front matter between `---` lines, then the
//! Markdown body (docs/04, "Nota"; D69).
//!
//! Reading never changes a byte: `render` of an untouched note gives back the
//! exact text, so a folder from the Obsidian is read without changing any
//! file. Writing touches only the top-level keys the DoNote owns (`id`, `tags`,
//! `created`, `updated`, `todo`, `deleted`), line by line, so unknown fields,
//! their order, comments and quoting stay as they were.

use uuid::Uuid;
use yaml_rust2::{Yaml, YamlLoader};

const FENCE: &str = "---";
const BOM: char = '\u{feff}';

#[derive(Debug, Clone, PartialEq, Eq)]
struct FrontMatter {
    /// The opening fence with its line break (`---\n` or `---\r\n`).
    open: String,
    /// The YAML between the fences, line breaks included.
    yaml: String,
    /// The closing fence with its line break, if any.
    close: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Note {
    bom: bool,
    front_matter: Option<FrontMatter>,
    body: String,
    /// The file's own line break, kept for what the DoNote adds.
    newline: &'static str,
}

/// What the DoNote reads from the front matter. A field that is missing or
/// not understood is simply empty: a note is never refused for it.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Meta {
    pub id: Option<Uuid>,
    pub tags: Vec<String>,
    pub created: Option<String>,
    pub updated: Option<String>,
    /// When the note went to the trash (docs/04, "Lixeira").
    pub deleted: Option<String>,
}

impl Note {
    pub fn parse(text: &str) -> Self {
        let (bom, text) = match text.strip_prefix(BOM) {
            Some(rest) => (true, rest),
            None => (false, text),
        };
        let newline = if text.contains("\r\n") { "\r\n" } else { "\n" };
        let (front_matter, body) = split_front_matter(text);
        Self {
            bom,
            front_matter,
            body: body.to_string(),
            newline,
        }
    }

    /// The text of the file, exactly as read when nothing was changed.
    pub fn render(&self) -> String {
        let mut out = String::new();
        if self.bom {
            out.push(BOM);
        }
        if let Some(fm) = &self.front_matter {
            out.push_str(&fm.open);
            out.push_str(&fm.yaml);
            out.push_str(&fm.close);
        }
        out.push_str(&self.body);
        out
    }

    pub fn body(&self) -> &str {
        &self.body
    }

    pub fn set_body(&mut self, body: &str) {
        self.body = body.to_string();
    }

    pub fn meta(&self) -> Meta {
        let Some(fm) = &self.front_matter else {
            return Meta::default();
        };
        let Some(doc) = YamlLoader::load_from_str(&fm.yaml)
            .ok()
            .and_then(|docs| docs.into_iter().next())
        else {
            return Meta::default();
        };
        Meta {
            id: doc["id"].as_str().and_then(|s| Uuid::parse_str(s).ok()),
            tags: tags_of(&doc["tags"]),
            created: scalar(&doc["created"]),
            updated: scalar(&doc["updated"]),
            deleted: scalar(&doc["deleted"]),
        }
    }

    /// The note's id, given one first if it has none (D09): the only
    /// change the DoNote makes to a note from outside when it saves it.
    pub fn ensure_id(&mut self) -> Uuid {
        if let Some(id) = self.meta().id {
            return id;
        }
        let id = Uuid::new_v4();
        self.set_field("id", &id.to_string());
        id
    }

    /// Sets a top-level key the DoNote owns to `value` (already YAML), in
    /// place when the key exists, at the end of the front matter otherwise.
    /// A note without front matter gets one.
    pub fn set_field(&mut self, key: &str, value: &str) {
        let nl = self.newline;
        let line = format!("{key}: {value}{nl}");
        let Some(fm) = self.front_matter.as_mut() else {
            self.front_matter = Some(FrontMatter {
                open: format!("{FENCE}{nl}"),
                yaml: line,
                close: format!("{FENCE}{nl}"),
            });
            return;
        };
        fm.yaml = replace_top_level(&fm.yaml, key, &line, nl);
    }
}

/// Splits `---\n yaml ---\n body`. Without both fences, all is body.
fn split_front_matter(text: &str) -> (Option<FrontMatter>, &str) {
    let Some(open_len) = fence_line_len(text) else {
        return (None, text);
    };
    let mut offset = open_len;
    while offset < text.len() {
        let rest = &text[offset..];
        if let Some(close_len) = fence_line_len(rest) {
            let fm = FrontMatter {
                open: text[..open_len].to_string(),
                yaml: text[open_len..offset].to_string(),
                close: rest[..close_len].to_string(),
            };
            return (Some(fm), &rest[close_len..]);
        }
        offset += rest.find('\n').map_or(rest.len(), |i| i + 1);
    }
    (None, text)
}

/// Length of a `---` line at the start of `text`, line break included.
fn fence_line_len(text: &str) -> Option<usize> {
    let rest = text.strip_prefix(FENCE)?;
    let rest_trimmed = rest.trim_start_matches([' ', '\t']);
    let spaces = rest.len() - rest_trimmed.len();
    if rest_trimmed.is_empty() {
        return Some(text.len());
    }
    let newline = if rest_trimmed.starts_with("\r\n") {
        2
    } else if rest_trimmed.starts_with('\n') {
        1
    } else {
        return None;
    };
    Some(FENCE.len() + spaces + newline)
}

/// Replaces `key:` (and the indented lines under it) or appends it.
fn replace_top_level(yaml: &str, key: &str, line: &str, nl: &str) -> String {
    let prefix = format!("{key}:");
    let lines: Vec<&str> = yaml.split_inclusive('\n').collect();
    let Some(start) = lines.iter().position(|l| l.starts_with(&prefix)) else {
        let mut out = yaml.to_string();
        if !out.is_empty() && !out.ends_with('\n') {
            out.push_str(nl);
        }
        out.push_str(line);
        return out;
    };
    let end = lines[start + 1..]
        .iter()
        .position(|l| !(l.starts_with([' ', '\t']) || l.trim().is_empty()))
        .map_or(lines.len(), |i| start + 1 + i);
    let mut out: String = lines[..start].concat();
    out.push_str(line);
    out.push_str(&lines[end..].concat());
    out
}

fn scalar(value: &Yaml) -> Option<String> {
    match value {
        Yaml::String(s) | Yaml::Real(s) => Some(s.clone()),
        Yaml::Integer(i) => Some(i.to_string()),
        _ => None,
    }
}

/// `tags: [a, b]`, a block list, or `tags: a` (as the Obsidian accepts).
fn tags_of(value: &Yaml) -> Vec<String> {
    match value {
        Yaml::Array(items) => items.iter().filter_map(scalar).collect(),
        Yaml::String(s) => s
            .split([',', ' '])
            .filter(|t| !t.is_empty())
            .map(str::to_string)
            .collect(),
        _ => Vec::new(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const FULL: &str = "---\nid: 0b6f0c7e-6d1a-4c1e-9a55-2b7f3c1d9e10\ntags: [ideias, projeto]\ncreated: 2026-12-15T17:02:11-03:00\nupdated: 2026-12-15T17:20:40-03:00\naliases: [Ideias]   # do Obsidian\ntodo:\n  due: 2026-12-16T09:00:00-03:00\n  done: null\n---\nUm app de notas com **prévia**.\n";

    #[test]
    fn reads_the_documented_note() {
        let note = Note::parse(FULL);
        let meta = note.meta();
        assert_eq!(
            meta.id,
            Some(Uuid::parse_str("0b6f0c7e-6d1a-4c1e-9a55-2b7f3c1d9e10").unwrap())
        );
        assert_eq!(meta.tags, ["ideias", "projeto"]);
        assert_eq!(meta.created.as_deref(), Some("2026-12-15T17:02:11-03:00"));
        assert_eq!(note.body(), "Um app de notas com **prévia**.\n");
    }

    #[test]
    fn untouched_notes_come_back_byte_for_byte() {
        let samples = [
            FULL,
            "Só texto, sem front matter.\n",
            "",
            "---\n",
            "---\nnão fecha\n",
            "\u{feff}---\r\nid: x\r\n---\r\ncorpo\r\n",
            "---\n---\n",
            "--- \ntitle: \"a: b\"\n---   \nx",
            "texto\n---\nnão é front matter\n---\n",
        ];
        for text in samples {
            assert_eq!(Note::parse(text).render(), text, "{text:?}");
        }
    }

    #[test]
    fn a_note_without_front_matter_is_only_body() {
        let note = Note::parse("# Título\n\ntexto\n");
        assert_eq!(note.meta(), Meta::default());
        assert_eq!(note.body(), "# Título\n\ntexto\n");
    }

    #[test]
    fn broken_yaml_gives_empty_meta_and_keeps_the_text() {
        let text = "---\ntags: [a, b\n---\ncorpo\n";
        let note = Note::parse(text);
        assert_eq!(note.meta(), Meta::default());
        assert_eq!(note.render(), text);
    }

    #[test]
    fn tags_in_every_form_the_obsidian_accepts() {
        let block = Note::parse("---\ntags:\n  - a\n  - b\n---\n");
        assert_eq!(block.meta().tags, ["a", "b"]);
        let single = Note::parse("---\ntags: a, b\n---\n");
        assert_eq!(single.meta().tags, ["a", "b"]);
    }

    #[test]
    fn ensure_id_adds_front_matter_only_when_needed() {
        let mut plain = Note::parse("texto\n");
        let id = plain.ensure_id();
        assert_eq!(plain.render(), format!("---\nid: {id}\n---\ntexto\n"));
        assert_eq!(plain.meta().id, Some(id));

        let mut full = Note::parse(FULL);
        let before = full.render();
        full.ensure_id();
        assert_eq!(full.render(), before, "a note with an id does not change");
    }

    #[test]
    fn setting_a_field_keeps_unknown_fields_order_and_comments() {
        let mut note = Note::parse(FULL);
        note.set_field("updated", "2026-12-23T10:00:00-03:00");
        note.set_field("todo", "null");
        let text = note.render();
        assert!(text.contains("updated: 2026-12-23T10:00:00-03:00\naliases: [Ideias]   # do Obsidian\ntodo: null\n---\n"));
        assert!(
            !text.contains("due:"),
            "the old todo block is replaced whole"
        );
        assert!(text.starts_with("---\nid: 0b6f0c7e"));
    }

    #[test]
    fn new_fields_follow_the_file_line_breaks() {
        let mut note = Note::parse("---\r\naliases: x\r\n---\r\ncorpo\r\n");
        let id = note.ensure_id();
        assert_eq!(
            note.render(),
            format!("---\r\naliases: x\r\nid: {id}\r\n---\r\ncorpo\r\n")
        );
    }
}

//! The two lines of a note shown in the list (docs/06, "Item da lista de
//! notas"): the start of the text, without the Markdown syntax.

/// Enough for two lines of the widest list.
const MAX_CHARS: usize = 200;

/// The start of `body` as plain text, on one line.
pub fn snippet_of(body: &str) -> String {
    let mut out = String::new();
    let mut length = 0;
    for line in body.lines() {
        let line = line.trim();
        if is_only_syntax(line) {
            continue;
        }
        let text = inline_text(without_block_marks(line));
        for word in text.split_whitespace() {
            if !out.is_empty() {
                out.push(' ');
                length += 1;
            }
            for c in word.chars() {
                if length == MAX_CHARS {
                    return out;
                }
                out.push(c);
                length += 1;
            }
        }
        if length >= MAX_CHARS {
            break;
        }
    }
    out
}

/// Code fences, rules and the line under a table header.
fn is_only_syntax(line: &str) -> bool {
    line.starts_with("```")
        || line.starts_with("~~~")
        || (line.len() >= 3 && line.chars().all(|c| "-*_=|: ".contains(c)))
}

/// Drops quote, heading, list and task marks from the start of a line.
fn without_block_marks(line: &str) -> &str {
    let mut rest = line;
    while let Some(quoted) = rest.strip_prefix('>') {
        rest = quoted.trim_start();
    }
    let hashes = rest.len() - rest.trim_start_matches('#').len();
    if (1..=6).contains(&hashes) && rest[hashes..].starts_with(' ') {
        return rest[hashes..].trim_start();
    }
    let digits = rest.len() - rest.trim_start_matches(|c: char| c.is_ascii_digit()).len();
    let item = ["- ", "* ", "+ "]
        .iter()
        .find_map(|mark| rest.strip_prefix(mark))
        .or_else(|| {
            let after = &rest[digits..];
            (digits > 0)
                .then(|| after.strip_prefix(". ").or(after.strip_prefix(") ")))
                .flatten()
        });
    let Some(item) = item else {
        return rest;
    };
    ["[ ] ", "[x] ", "[X] "]
        .iter()
        .find_map(|mark| item.strip_prefix(mark))
        .unwrap_or(item)
}

/// Drops emphasis and code marks; a link becomes its text, an image nothing.
fn inline_text(line: &str) -> String {
    let mut out = String::new();
    let mut rest = line;
    while let Some(c) = rest.chars().next() {
        if rest.starts_with("![[") {
            if let Some(end) = rest.find("]]") {
                rest = &rest[end + 2..];
                continue;
            }
        } else if let Some(inner) = rest.strip_prefix("[[") {
            if let Some(end) = inner.find("]]") {
                let target = &inner[..end];
                out.push_str(target.rsplit('|').next().unwrap_or(target));
                rest = &inner[end + 2..];
                continue;
            }
        } else if c == '[' || rest.starts_with("![") {
            let is_image = c == '!';
            let inner = &rest[if is_image { 2 } else { 1 }..];
            if let Some((label, after)) = inner.split_once("](")
                && let Some(end) = after.find(')')
            {
                if !is_image {
                    out.push_str(&inline_text(label));
                }
                rest = &after[end + 1..];
                continue;
            }
        } else if let Some(after) = ["**", "__", "~~"].iter().find_map(|m| rest.strip_prefix(m)) {
            rest = after;
            continue;
        }
        let next = &rest[c.len_utf8()..];
        // A lone `*` or `_` between spaces or inside a word is text.
        let in_word = out.chars().last().is_some_and(char::is_alphanumeric)
            && next.chars().next().is_some_and(char::is_alphanumeric);
        let alone = next.starts_with(' ') && (out.is_empty() || out.ends_with(' '));
        let is_mark = c == '`' || (matches!(c, '*' | '_') && !in_word && !alone);
        if !is_mark {
            out.push(c);
        }
        rest = next;
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn shows_the_text_without_the_syntax() {
        for (body, expected) in [
            ("", ""),
            (
                "Um app de **notas** com _prévia_ ao vivo.",
                "Um app de notas com prévia ao vivo.",
            ),
            ("# Título\n\nTexto `código`.", "Título Texto código."),
            (
                "- [ ] comprar\n- [x] pagar\n1. abrir",
                "comprar pagar abrir",
            ),
            ("> citação\n>> dentro", "citação dentro"),
            ("---\nantes\n```rust\nlet a = 1;\n```", "antes let a = 1;"),
            (
                "Ver [o site](https://exemplo.com) e [[Formato|o formato]].",
                "Ver o site e o formato.",
            ),
            ("![esboço](../anexos/a.png)\n![[foto.png]]depois", "depois"),
            ("snake_case e 2 * 3 = 6", "snake_case e 2 * 3 = 6"),
            ("#semtítulo [solto", "#semtítulo [solto"),
        ] {
            assert_eq!(snippet_of(body), expected, "{body:?}");
        }
    }

    #[test]
    fn stops_after_two_lines_of_text() {
        let long = "ação ".repeat(10_000);
        assert_eq!(snippet_of(&long).chars().count(), MAX_CHARS);
    }
}

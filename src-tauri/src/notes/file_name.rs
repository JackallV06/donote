//! File names of notes (docs/04, "Nome do arquivo"; D69).
//!
//! The name is the title. Characters the systems refuse in names
//! (`/ \ : * ? " < > |`, and control characters) become `-`; a name already
//! used in the notebook gets " 2", " 3"… Names compare without case, as on the
//! Mac and on Windows.

const REFUSED: &[char] = &['/', '\\', ':', '*', '?', '"', '<', '>', '|'];
pub const EXTENSION: &str = ".md";

/// The part of the name that comes from the title, or `None` when nothing
/// usable is left (an empty title is the editor's problem, not the folder's).
pub fn stem_for(title: &str) -> Option<String> {
    let replaced: String = title
        .chars()
        .map(|c| {
            if REFUSED.contains(&c) || c.is_control() {
                '-'
            } else {
                c
            }
        })
        .collect();
    // Windows drops trailing dots and spaces; a leading dot would hide the file.
    let trimmed = replaced
        .trim()
        .trim_end_matches(['.', ' '])
        .trim_start_matches('.');
    (!trimmed.is_empty()).then(|| trimmed.to_string())
}

/// `<title>.md`, free among `taken` (the names already in the notebook).
pub fn file_name_for(title: &str, taken: &[String]) -> Option<String> {
    let stem = stem_for(title)?;
    let is_taken = |name: &str| {
        taken
            .iter()
            .any(|t| t.to_lowercase() == name.to_lowercase())
    };
    let first = format!("{stem}{EXTENSION}");
    if !is_taken(&first) {
        return Some(first);
    }
    (2..)
        .map(|n| format!("{stem} {n}{EXTENSION}"))
        .find(|name| !is_taken(name))
}

/// The title of a note file: its name without `.md`.
pub fn title_of(file_name: &str) -> Option<&str> {
    let cut = file_name.len().checked_sub(EXTENSION.len())?;
    let (stem, extension) = (file_name.get(..cut)?, file_name.get(cut..)?);
    (extension.eq_ignore_ascii_case(EXTENSION) && !stem.is_empty()).then_some(stem)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn title_becomes_the_name() {
        assert_eq!(
            file_name_for("Ideias para o DoNote", &[]).as_deref(),
            Some("Ideias para o DoNote.md")
        );
        assert_eq!(
            file_name_for("Reunião às 9h", &[]).as_deref(),
            Some("Reunião às 9h.md")
        );
    }

    #[test]
    fn refused_characters_become_dashes() {
        assert_eq!(
            file_name_for(r#"a/b\c:d*e?f"g<h>i|j"#, &[]).as_deref(),
            Some("a-b-c-d-e-f-g-h-i-j.md")
        );
        assert_eq!(
            file_name_for("linha\num", &[]).as_deref(),
            Some("linha-um.md")
        );
    }

    #[test]
    fn names_windows_or_finder_would_change_are_fixed() {
        assert_eq!(file_name_for("Fim.  ", &[]).as_deref(), Some("Fim.md"));
        assert_eq!(
            file_name_for(".escondida", &[]).as_deref(),
            Some("escondida.md")
        );
        assert_eq!(file_name_for("   ", &[]), None);
        assert_eq!(file_name_for("...", &[]), None);
    }

    #[test]
    fn repeated_names_get_a_number_without_case() {
        let taken = vec!["Notas.md".to_string(), "notas 2.md".to_string()];
        assert_eq!(
            file_name_for("NOTAS", &taken).as_deref(),
            Some("NOTAS 3.md")
        );
    }

    #[test]
    fn title_is_the_name_without_extension() {
        assert_eq!(title_of("Reforma.md"), Some("Reforma"));
        assert_eq!(title_of("Reforma.MD"), Some("Reforma"));
        assert_eq!(title_of("foto.png"), None);
    }
}

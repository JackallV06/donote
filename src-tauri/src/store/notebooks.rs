//! Changes to the notebooks (story 0.3-02), first in the local copy.
//!
//! Each change is applied here at once and joins `State::pending`, which
//! `sync::push` sends in order (docs/03, D66), so it works without a
//! connection and survives closing the app (rule 5). Changed files are written
//! under their new name before the state is saved, and the old ones go after
//! it: a crash leaves the notebook as it was or as it is now.

use std::collections::{BTreeMap, BTreeSet};
use std::io;

use serde::{Deserialize, Serialize};

use super::{LocalCopy, State, Tracked};
use crate::notes::file_name::stem_for;
use crate::notes::folder::{ATTACHMENTS, TRASH};

/// A change the Nextcloud does not have yet. Paths are of its folder.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "op", rename_all = "camelCase")]
// The changes to the notes join in the next stories.
#[allow(clippy::enum_variant_names)]
pub enum Pending {
    CreateNotebook {
        path: String,
    },
    MoveNotebook {
        from: String,
        to: String,
    },
    /// Moves the notebook to `into`, in the trash; its notes get the date `at`.
    TrashNotebook {
        path: String,
        into: String,
        at: String,
    },
}

impl Pending {
    fn paths_mut(&mut self) -> Vec<&mut String> {
        match self {
            Self::CreateNotebook { path } | Self::TrashNotebook { path, .. } => vec![path],
            Self::MoveNotebook { from, to } => vec![from, to],
        }
    }
}

#[derive(Debug, Clone, Copy, thiserror::Error, PartialEq, Eq, Serialize, specta::Type)]
#[serde(tag = "kind")]
pub enum NotebookError {
    /// Nothing usable is left of the name.
    #[error("invalid name")]
    InvalidName,
    #[error("notebook not found")]
    NotFound,
    /// A notebook does not go inside itself.
    #[error("destination inside the notebook")]
    InsideItself,
    #[error("local copy could not be written")]
    Disk,
}

impl From<io::Error> for NotebookError {
    fn from(_: io::Error) -> Self {
        Self::Disk
    }
}

pub fn join(parent: &str, name: &str) -> String {
    if parent.is_empty() {
        name.to_string()
    } else {
        format!("{parent}/{name}")
    }
}

/// The parent and the name of a path.
pub fn split(path: &str) -> (&str, &str) {
    path.rsplit_once('/').unwrap_or(("", path))
}

fn is_inside(path: &str, notebook: &str) -> bool {
    path == notebook
        || path
            .strip_prefix(notebook)
            .is_some_and(|rest| rest.starts_with('/'))
}

/// `path` after `from` became `to`; `None` when it is not in `from`.
fn moved(path: &str, from: &str, to: &str) -> Option<String> {
    is_inside(path, from).then(|| format!("{to}{}", &path[from.len()..]))
}

impl State {
    /// Every notebook, also one known only by a note in it.
    fn all_notebooks(&self) -> BTreeSet<&str> {
        let with_notes = self.files.keys().map(|f| split(f).0);
        let mut all = BTreeSet::new();
        for path in self.notebooks.iter().map(String::as_str).chain(with_notes) {
            let mut path = path;
            while !path.is_empty() && all.insert(path) {
                path = split(path).0;
            }
        }
        all
    }

    /// `name` as a folder of `parent` that no other notebook uses: characters
    /// some system refuses become `-`, and a repeated name gets " 2"
    /// (docs/04, as for the notes). `current` is the notebook being renamed.
    fn free_notebook(
        &self,
        parent: &str,
        name: &str,
        current: Option<&str>,
    ) -> Result<String, NotebookError> {
        let stem = stem_for(name).ok_or(NotebookError::InvalidName)?;
        let mut taken: BTreeSet<String> = self
            .all_notebooks()
            .into_iter()
            .filter(|p| Some(*p) != current && split(p).0 == parent)
            .map(|p| split(p).1.to_lowercase())
            .collect();
        if parent.is_empty() {
            taken.insert(ATTACHMENTS.to_string());
        }
        let free = |candidate: &String| !taken.contains(&candidate.to_lowercase());
        let name = if free(&stem) {
            stem
        } else {
            (2..)
                .map(|n| format!("{stem} {n}"))
                .find(free)
                .ok_or(NotebookError::InvalidName)?
        };
        Ok(join(parent, &name))
    }

    /// The manual order follows a notebook that changed place or name.
    fn move_order(&mut self, from: &str, to: &str) {
        let ((old_parent, old_name), (parent, name)) = (split(from), split(to));
        let same_parent = old_parent == parent;
        if let Some(names) = self.order.get_mut(old_parent) {
            if same_parent {
                for n in names.iter_mut().filter(|n| *n == old_name) {
                    *n = name.to_string();
                }
            } else {
                names.retain(|n| n != old_name);
            }
        }
        self.order = std::mem::take(&mut self.order)
            .into_iter()
            .map(|(key, names)| (moved(&key, from, to).unwrap_or(key), names))
            .collect();
    }
}

impl LocalCopy {
    pub fn create_notebook(&self, parent: &str, name: &str) -> Result<String, NotebookError> {
        let mut state = self.state();
        if !parent.is_empty() && !state.all_notebooks().contains(parent) {
            return Err(NotebookError::NotFound);
        }
        let path = state.free_notebook(parent, name, None)?;
        state.notebooks.insert(path.clone());
        state
            .pending
            .push(Pending::CreateNotebook { path: path.clone() });
        self.save_state(&state)?;
        Ok(path)
    }

    /// Renames, moves, or both. `order` gives the names in the destination as
    /// the user left them, when they dropped the notebook between two others.
    pub fn move_notebook(
        &self,
        from: &str,
        parent: &str,
        name: &str,
        order: Option<Vec<String>>,
    ) -> Result<String, NotebookError> {
        let mut state = self.state();
        let known = state.all_notebooks();
        if !known.contains(from) || !(parent.is_empty() || known.contains(parent)) {
            return Err(NotebookError::NotFound);
        }
        if is_inside(parent, from) {
            return Err(NotebookError::InsideItself);
        }
        // An unchanged name stays as it is, even one the DoNote would not give.
        let to = if (parent, name) == split(from) {
            from.to_string()
        } else {
            state.free_notebook(parent, name, Some(from))?
        };
        let mut old_files = Vec::new();
        if to != from {
            old_files = self.move_files(&mut state, from, &to)?;
            state.pending.push(Pending::MoveNotebook {
                from: from.to_string(),
                to: to.clone(),
            });
        }
        if let Some(mut names) = order {
            for n in names.iter_mut().filter(|n| *n == split(from).1) {
                *n = split(&to).1.to_string();
            }
            state.order.insert(parent.to_string(), names);
        }
        self.save_state(&state)?;
        self.drop_files(&state, &old_files);
        Ok(to)
    }

    /// Takes the notebook and all in it out of the copy; the Nextcloud keeps
    /// it in the trash. `at` is the date of the deletion.
    pub fn trash_notebook(&self, path: &str, at: &str) -> Result<(), NotebookError> {
        let mut state = self.state();
        if !state.all_notebooks().contains(path) {
            return Err(NotebookError::NotFound);
        }
        let old_files = forget(&mut state, path);
        state.pending.push(Pending::TrashNotebook {
            path: path.to_string(),
            into: format!("{TRASH}/{path}"),
            at: at.to_string(),
        });
        self.save_state(&state)?;
        self.drop_files(&state, &old_files);
        Ok(())
    }

    /// The first pending change is a move to a name the Nextcloud already
    /// has: gives the notebook another one, here and in the changes after it.
    pub fn rename_first_move(&self) -> Result<(), NotebookError> {
        let mut state = self.state();
        let Some(Pending::MoveNotebook { from, to }) = state.pending.first().cloned() else {
            return Ok(());
        };
        let (parent, name) = split(&to);
        // The name in the Nextcloud counts as taken.
        state.notebooks.insert(to.clone());
        let free = state.free_notebook(parent, name, None)?;
        // What came after may have moved the notebook on; it follows then.
        let old_files = self.move_files(&mut state, &to, &free)?;
        for change in state.pending.iter_mut().skip(1) {
            for path in change.paths_mut() {
                if let Some(new) = moved(path, &to, &free) {
                    *path = new;
                }
            }
        }
        state.pending[0] = Pending::MoveNotebook { from, to: free };
        self.save_state(&state)?;
        self.drop_files(&state, &old_files);
        Ok(())
    }

    /// Another place in the trash for the first pending change.
    pub fn redirect_first_trash(&self) -> io::Result<()> {
        let mut state = self.state();
        if let Some(Pending::TrashNotebook { path, into, .. }) = state.pending.first_mut() {
            let base = format!("{TRASH}/{path}");
            let used: u32 = into
                .strip_prefix(&base)
                .and_then(|n| n.trim().parse().ok())
                .unwrap_or(1);
            *into = format!("{base} {}", used + 1);
        }
        self.save_state(&state)
    }

    /// The folder of this copy has another name or place in the Nextcloud:
    /// what is pending goes there.
    pub fn belongs_to(&self, source: &str) -> io::Result<()> {
        let mut state = self.state();
        state.source = Some(source.to_string());
        self.save_state(&state)
    }

    /// The first pending change is in the Nextcloud.
    pub fn first_pending_done(&self) -> io::Result<()> {
        let mut state = self.state();
        if !state.pending.is_empty() {
            state.pending.remove(0);
        }
        self.save_state(&state)
    }

    /// Writes the files of `from` under `to` and changes the state in memory.
    /// Returns the old files, to go once the state is saved.
    fn move_files(&self, state: &mut State, from: &str, to: &str) -> io::Result<Vec<String>> {
        let keys: Vec<String> = state
            .files
            .keys()
            .filter(|k| is_inside(k, from))
            .cloned()
            .collect();
        let taken: Vec<(String, Tracked)> = keys
            .into_iter()
            .filter_map(|k| state.files.remove(&k).map(|t| (k, t)))
            .collect();
        let mut contents = BTreeMap::new();
        for (_, tracked) in &taken {
            match self.read(&tracked.local) {
                Ok(bytes) => {
                    contents.insert(tracked.local.clone(), bytes);
                }
                // Not here (removed by hand): the next download brings it.
                Err(e) if e.kind() == io::ErrorKind::NotFound => {}
                Err(e) => return Err(e),
            }
        }
        let mut old = Vec::new();
        for (key, mut tracked) in taken {
            let Some(new_key) = moved(&key, from, to) else {
                continue;
            };
            let local = state.local_path_for(&new_key);
            // Only the case changed: on the Mac and on Windows it is the same
            // file, and the name in the copy is not shown anywhere.
            if local.to_lowercase() != tracked.local.to_lowercase() {
                if let Some(bytes) = contents.get(&tracked.local) {
                    self.write(&local, bytes)?;
                }
                old.push(std::mem::replace(&mut tracked.local, local));
            }
            state.files.insert(new_key, tracked);
        }
        state.notebooks = std::mem::take(&mut state.notebooks)
            .into_iter()
            .map(|p| moved(&p, from, to).unwrap_or(p))
            .collect();
        state.notebooks.insert(to.to_string());
        state.move_order(from, to);
        Ok(old)
    }

    /// Best effort: a file left behind is unknown to the state, so it is not
    /// shown and not sent.
    fn drop_files(&self, state: &State, files: &[String]) {
        let used: BTreeSet<String> = state
            .files
            .values()
            .map(|t| t.local.to_lowercase())
            .collect();
        for file in files.iter().filter(|f| !used.contains(&f.to_lowercase())) {
            let _ = self.remove(file);
        }
    }
}

fn forget(state: &mut State, path: &str) -> Vec<String> {
    let (parent, name) = split(path);
    if let Some(names) = state.order.get_mut(parent) {
        names.retain(|n| n != name);
    }
    state.order.retain(|key, _| !is_inside(key, path));
    state.notebooks.retain(|p| !is_inside(p, path));
    let mut old = Vec::new();
    state.files.retain(|key, tracked| {
        let gone = is_inside(key, path);
        if gone {
            old.push(tracked.local.clone());
        }
        !gone
    });
    old
}

#[cfg(test)]
mod tests {
    use super::*;

    const AT: &str = "2026-12-31T11:00:00-03:00";

    /// Pessoal (Casa with a note, Viagens empty) and Projetos with a note.
    fn copy(name: &str) -> LocalCopy {
        let dir =
            std::env::temp_dir().join(format!("donote-notebooks-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let copy = LocalCopy::open(dir).unwrap();
        let mut state = State::default();
        for (path, text) in [
            ("Pessoal/Casa/Reforma.md", "pintar"),
            ("Projetos/a.md", "a"),
        ] {
            copy.write(path, text.as_bytes()).unwrap();
            state.files.insert(
                path.into(),
                Tracked {
                    local: path.into(),
                    etag: Some("\"e\"".into()),
                    modified: None,
                },
            );
        }
        state.notebooks = ["Pessoal", "Pessoal/Casa", "Pessoal/Viagens", "Projetos"]
            .map(String::from)
            .into();
        copy.save_state(&state).unwrap();
        copy
    }

    fn notebooks(copy: &LocalCopy) -> Vec<String> {
        copy.state().notebooks.into_iter().collect()
    }

    fn done(copy: &LocalCopy) {
        std::fs::remove_dir_all(copy.root()).unwrap();
    }

    #[test]
    fn a_new_notebook_waits_to_be_sent() {
        let copy = copy("create");
        assert_eq!(
            copy.create_notebook("", "Novo caderno").unwrap(),
            "Novo caderno"
        );
        assert_eq!(
            copy.create_notebook("", "novo caderno").unwrap(),
            "novo caderno 2"
        );
        assert_eq!(
            copy.create_notebook("Pessoal", "a/b").unwrap(),
            "Pessoal/a-b"
        );
        // The folder of the attachments is not a notebook.
        assert_eq!(copy.create_notebook("", "Anexos").unwrap(), "Anexos 2");
        assert_eq!(
            copy.create_notebook("", " . "),
            Err(NotebookError::InvalidName)
        );
        assert_eq!(
            copy.create_notebook("Nada", "x"),
            Err(NotebookError::NotFound)
        );
        assert_eq!(copy.state().pending.len(), 4);
        assert!(notebooks(&copy).contains(&"Pessoal/a-b".to_string()));
        done(&copy);
    }

    #[test]
    fn renaming_takes_everything_inside_along() {
        let copy = copy("rename");
        let to = copy.move_notebook("Pessoal", "", "Vida", None).unwrap();
        assert_eq!(to, "Vida");
        assert_eq!(
            notebooks(&copy),
            ["Projetos", "Vida", "Vida/Casa", "Vida/Viagens"]
        );
        assert_eq!(copy.note_body("Vida/Casa/Reforma.md").unwrap(), "pintar");
        assert_eq!(copy.read("Vida/Casa/Reforma.md").unwrap(), b"pintar");
        assert!(!copy.root().join("Pessoal").exists());
        // Same version as before: nothing to download again.
        assert_eq!(
            copy.state().files["Vida/Casa/Reforma.md"].etag.as_deref(),
            Some("\"e\"")
        );
        assert_eq!(
            copy.state().pending,
            [Pending::MoveNotebook {
                from: "Pessoal".into(),
                to: "Vida".into()
            }]
        );
        done(&copy);
    }

    #[test]
    fn changing_only_the_case_keeps_the_notes() {
        let copy = copy("case");
        assert_eq!(
            copy.move_notebook("Projetos", "", "projetos", None)
                .unwrap(),
            "projetos"
        );
        assert_eq!(copy.note_body("projetos/a.md").unwrap(), "a");
        done(&copy);
    }

    #[test]
    fn a_notebook_does_not_go_inside_itself_and_a_repeated_name_gets_a_number() {
        let copy = copy("inside");
        for parent in ["Pessoal", "Pessoal/Casa"] {
            assert_eq!(
                copy.move_notebook("Pessoal", parent, "Pessoal", None),
                Err(NotebookError::InsideItself)
            );
        }
        copy.create_notebook("", "Casa").unwrap();
        let to = copy
            .move_notebook("Pessoal/Casa", "", "Casa", None)
            .unwrap();
        assert_eq!(to, "Casa 2");
        assert_eq!(copy.note_body("Casa 2/Reforma.md").unwrap(), "pintar");
        done(&copy);
    }

    #[test]
    fn nothing_changed_means_nothing_to_send() {
        let copy = copy("same");
        copy.move_notebook("Projetos", "", "Projetos", None)
            .unwrap();
        assert!(copy.state().pending.is_empty());
        done(&copy);
    }

    #[test]
    fn the_manual_order_follows_the_notebooks_and_is_not_sent() {
        let copy = copy("order");
        let order = |names: &[&str]| Some(names.iter().map(|n| n.to_string()).collect());
        copy.move_notebook("Projetos", "", "Projetos", order(&["Projetos", "Pessoal"]))
            .unwrap();
        assert!(copy.state().pending.is_empty(), "each computer has its own");
        copy.move_notebook("Pessoal", "", "Vida", None).unwrap();
        assert_eq!(copy.state().order[""], ["Projetos", "Vida"]);
        copy.move_notebook(
            "Vida/Viagens",
            "Vida",
            "Viagens",
            order(&["Viagens", "Casa"]),
        )
        .unwrap();
        copy.move_notebook("Vida", "Projetos", "Vida", None)
            .unwrap();
        let state = copy.state();
        assert_eq!(state.order[""], ["Projetos"]);
        assert_eq!(state.order["Projetos/Vida"], ["Viagens", "Casa"]);
        copy.trash_notebook("Projetos", AT).unwrap();
        assert!(copy.state().order[""].is_empty());
        assert_eq!(copy.state().order.len(), 1);
        done(&copy);
    }

    #[test]
    fn the_trash_takes_the_notebook_with_all_in_it() {
        let copy = copy("trash");
        copy.trash_notebook("Pessoal", AT).unwrap();
        assert_eq!(notebooks(&copy), ["Projetos"]);
        assert_eq!(copy.list().notes.len(), 1);
        assert!(!copy.root().join("Pessoal").exists());
        assert_eq!(
            copy.state().pending,
            [Pending::TrashNotebook {
                path: "Pessoal".into(),
                into: ".lixeira/Pessoal".into(),
                at: AT.into()
            }]
        );
        copy.redirect_first_trash().unwrap();
        copy.redirect_first_trash().unwrap();
        let state = copy.state();
        assert!(
            matches!(&state.pending[0], Pending::TrashNotebook { into, .. } if into == ".lixeira/Pessoal 3")
        );
        done(&copy);
    }

    #[test]
    fn a_name_taken_in_the_nextcloud_changes_here_and_in_what_comes_after() {
        let copy = copy("taken");
        copy.move_notebook("Projetos", "", "Trabalho", None)
            .unwrap();
        copy.create_notebook("Trabalho", "Novo").unwrap();
        copy.rename_first_move().unwrap();
        assert_eq!(copy.note_body("Trabalho 2/a.md").unwrap(), "a");
        assert_eq!(
            copy.state().pending,
            [
                Pending::MoveNotebook {
                    from: "Projetos".into(),
                    to: "Trabalho 2".into()
                },
                Pending::CreateNotebook {
                    path: "Trabalho 2/Novo".into()
                }
            ]
        );
        done(&copy);
    }

    /// The state is what counts: with the old one still there (a crash before
    /// it was saved), the old files are still there too.
    #[test]
    fn a_stop_before_the_state_is_saved_loses_nothing() {
        let copy = copy("crash");
        let mut state = copy.state();
        copy.move_files(&mut state, "Projetos", "Trabalho").unwrap();
        assert_eq!(copy.note_body("Projetos/a.md").unwrap(), "a");
        done(&copy);
    }
}

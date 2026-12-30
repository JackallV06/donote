//! Local settings of this computer (story 0.2-01, rule Z1, D71).
//!
//! One JSON file, `settings.json`, in the app's config folder. The type below
//! is the whole list of allowed keys: nothing else can be written, and a file
//! with any other key is refused when read. No key holds note content.
//! The file carries `"v"` (docs/14-versoes.md, section 1); a newer `v` than
//! this build knows is refused, so an older app never overwrites it.

use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

/// Version of the file format written by this build.
pub const VERSION: u32 = 1;

const FILE_NAME: &str = "settings.json";
const TEMP_NAME: &str = "settings.json.tmp";

/// Kind of computer chosen in the first use (D25).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub enum Computer {
    /// "Meu computador".
    Personal,
    /// "Computador do trabalho ou compartilhado".
    Shared,
}

/// Every allowed key (Z1). Adding a key here is a review point: it must not be
/// able to hold note text, a title, a tag or a notebook name.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, specta::Type)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Settings {
    pub v: u32,
    /// Normalized server address (`https://host`, docs/07, step 3).
    pub server: Option<String>,
    /// Login name used with the keyring entry (`auth::keychain`).
    pub login_name: Option<String>,
    /// Notes folder, relative to the user's files in the Nextcloud.
    pub notes_folder: Option<String>,
    pub computer: Option<Computer>,
    /// "Lembrar o login" (Config-27). Its default comes from `computer`.
    pub remember_login: Option<bool>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            v: VERSION,
            server: None,
            login_name: None,
            notes_folder: None,
            computer: None,
            remember_login: None,
        }
    }
}

impl Settings {
    /// "Lembrar o login" as it applies now: the saved choice, or the default
    /// of the computer kind (docs/07, D25).
    pub fn remembers_login(&self) -> bool {
        self.remember_login
            .unwrap_or(self.computer == Some(Computer::Personal))
    }

    /// Back to the first use: no server, user or notes folder. What belongs
    /// to the computer and not to the account stays.
    pub fn forget_account(&mut self) {
        self.server = None;
        self.login_name = None;
        self.notes_folder = None;
    }
}

#[derive(Debug, Clone, Copy, thiserror::Error, PartialEq, Eq, Serialize, specta::Type)]
#[serde(tag = "kind")]
pub enum SettingsError {
    /// Written by a newer DoNote: left untouched.
    #[error("settings file from a newer version")]
    Newer,
    /// Not valid JSON, an unknown key or a wrong type.
    #[error("settings file is invalid")]
    Invalid,
    #[error("settings file could not be read or written")]
    Io,
}

/// The settings file of one folder.
pub struct SettingsFile {
    dir: PathBuf,
}

impl SettingsFile {
    pub fn new(dir: impl Into<PathBuf>) -> Self {
        Self { dir: dir.into() }
    }

    fn path(&self) -> PathBuf {
        self.dir.join(FILE_NAME)
    }

    /// Reads the settings; no file yet means the defaults (first use).
    pub fn load(&self) -> Result<Settings, SettingsError> {
        let bytes = match fs::read(self.path()) {
            Ok(bytes) => bytes,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(Settings::default()),
            Err(_) => return Err(SettingsError::Io),
        };
        parse(&bytes)
    }

    /// Writes the settings atomically: a temporary file in the same folder,
    /// then a rename over the old one, so a crash leaves the old or the new
    /// file, never half of one.
    pub fn save(&self, settings: &Settings) -> Result<(), SettingsError> {
        let mut settings = settings.clone();
        settings.v = VERSION;
        let json = serde_json::to_vec_pretty(&settings).map_err(|_| SettingsError::Io)?;
        fs::create_dir_all(&self.dir).map_err(|_| SettingsError::Io)?;
        let temp = self.dir.join(TEMP_NAME);
        write_synced(&temp, &json)?;
        fs::rename(&temp, self.path()).map_err(|_| SettingsError::Io)
    }
}

/// The settings of this run: the file and what was last read or written.
pub struct SettingsState {
    file: SettingsFile,
    current: std::sync::Mutex<Settings>,
}

impl SettingsState {
    /// Reads the file once at start. A file this build cannot read is left
    /// alone until the user saves something (then it is replaced), except a
    /// newer one, which is never replaced.
    pub fn open(dir: impl Into<PathBuf>) -> Self {
        let file = SettingsFile::new(dir);
        let current = file.load().unwrap_or_default();
        Self {
            file,
            current: std::sync::Mutex::new(current),
        }
    }

    pub fn get(&self) -> Settings {
        self.current.lock().map(|s| s.clone()).unwrap_or_default()
    }

    /// Changes the settings and writes them; on a write error nothing changes.
    pub fn update(&self, change: impl FnOnce(&mut Settings)) -> Result<Settings, SettingsError> {
        if self.file.load() == Err(SettingsError::Newer) {
            return Err(SettingsError::Newer);
        }
        let mut current = self.current.lock().map_err(|_| SettingsError::Io)?;
        let mut next = current.clone();
        change(&mut next);
        self.file.save(&next)?;
        *current = next.clone();
        Ok(next)
    }
}

fn parse(bytes: &[u8]) -> Result<Settings, SettingsError> {
    // Read the version first, so a newer file is reported as such even when
    // its keys are unknown to this build.
    #[derive(Deserialize)]
    struct OnlyVersion {
        v: u32,
    }
    let version: OnlyVersion = serde_json::from_slice(bytes).map_err(|_| SettingsError::Invalid)?;
    if version.v > VERSION {
        return Err(SettingsError::Newer);
    }
    serde_json::from_slice(bytes).map_err(|_| SettingsError::Invalid)
}

fn write_synced(path: &Path, bytes: &[u8]) -> Result<(), SettingsError> {
    let mut file = fs::File::create(path).map_err(|_| SettingsError::Io)?;
    file.write_all(bytes).map_err(|_| SettingsError::Io)?;
    file.sync_all().map_err(|_| SettingsError::Io)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("donote-settings-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        dir
    }

    fn full() -> Settings {
        Settings {
            v: VERSION,
            server: Some("https://nuvem.exemplo.com.br".into()),
            login_name: Some("ana".into()),
            notes_folder: Some("Notas".into()),
            computer: Some(Computer::Shared),
            remember_login: Some(true),
        }
    }

    #[test]
    fn no_file_means_first_use() {
        let file = SettingsFile::new(temp_dir("none"));
        assert_eq!(file.load(), Ok(Settings::default()));
    }

    #[test]
    fn saves_and_loads_every_key() {
        let dir = temp_dir("roundtrip");
        let file = SettingsFile::new(&dir);
        file.save(&full()).unwrap();
        assert_eq!(file.load(), Ok(full()));
        assert!(!dir.join(TEMP_NAME).exists(), "temporary file left behind");
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn written_file_has_only_the_allowed_keys() {
        let dir = temp_dir("keys");
        let file = SettingsFile::new(&dir);
        file.save(&full()).unwrap();
        let json: serde_json::Map<String, serde_json::Value> =
            serde_json::from_slice(&fs::read(dir.join(FILE_NAME)).unwrap()).unwrap();
        let mut keys: Vec<&str> = json.keys().map(String::as_str).collect();
        keys.sort_unstable();
        assert_eq!(
            keys,
            [
                "computer",
                "loginName",
                "notesFolder",
                "rememberLogin",
                "server",
                "v"
            ]
        );
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn refuses_any_other_key() {
        let extra = br#"{"v":1,"server":null,"loginName":null,"notesFolder":null,
            "computer":null,"rememberLogin":null,"lastNote":"Reuniao"}"#;
        assert_eq!(parse(extra), Err(SettingsError::Invalid));
        // The settings type cannot even be built with another key.
        let from_ipc = serde_json::from_str::<Settings>(r#"{"v":1,"title":"x"}"#);
        assert!(from_ipc.is_err());
    }

    #[test]
    fn refuses_a_newer_file_and_keeps_it() {
        let dir = temp_dir("newer");
        fs::create_dir_all(&dir).unwrap();
        let newer = br#"{"v":2,"somethingNew":true}"#;
        fs::write(dir.join(FILE_NAME), newer).unwrap();
        let file = SettingsFile::new(&dir);
        assert_eq!(file.load(), Err(SettingsError::Newer));
        assert_eq!(fs::read(dir.join(FILE_NAME)).unwrap(), newer);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn refuses_broken_json_and_wrong_types() {
        assert_eq!(parse(b"{\"v\":1,"), Err(SettingsError::Invalid));
        assert_eq!(
            parse(br#"{"v":1,"computer":"laptop"}"#),
            Err(SettingsError::Invalid)
        );
        assert_eq!(parse(br#"{"v":"1"}"#), Err(SettingsError::Invalid));
    }

    #[test]
    fn state_updates_memory_and_file_together() {
        let dir = temp_dir("state");
        let state = SettingsState::open(&dir);
        assert_eq!(state.get(), Settings::default());
        state
            .update(|s| s.computer = Some(Computer::Personal))
            .unwrap();
        assert_eq!(state.get().computer, Some(Computer::Personal));
        assert_eq!(
            SettingsState::open(&dir).get().computer,
            Some(Computer::Personal)
        );
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn state_never_replaces_a_newer_file() {
        let dir = temp_dir("state-newer");
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join(FILE_NAME), br#"{"v":9}"#).unwrap();
        let state = SettingsState::open(&dir);
        assert_eq!(
            state.update(|s| s.computer = Some(Computer::Shared)),
            Err(SettingsError::Newer)
        );
        assert_eq!(fs::read(dir.join(FILE_NAME)).unwrap(), br#"{"v":9}"#);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn forgetting_the_account_keeps_what_is_of_the_computer() {
        let mut s = full();
        s.forget_account();
        assert_eq!(
            s,
            Settings {
                computer: Some(Computer::Shared),
                remember_login: Some(true),
                ..Settings::default()
            }
        );
    }

    #[test]
    fn remember_login_defaults_by_computer_kind() {
        let mut s = Settings::default();
        assert!(!s.remembers_login());
        s.computer = Some(Computer::Personal);
        assert!(s.remembers_login());
        s.computer = Some(Computer::Shared);
        assert!(!s.remembers_login());
        s.remember_login = Some(true);
        assert!(s.remembers_login());
    }
}

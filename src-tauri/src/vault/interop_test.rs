//! Story 0.1-08 (docs/09): files of the DoNote open with the official `age`
//! tool and the other way round, with the vault key and with the vault
//! password. Without this, "read your notes without the DoNote" (docs/04,
//! recovery key) would be a promise, not a fact.
//!
//! Needs the age tools (1.4 or newer) in the folder named by DONOTE_AGE_DIR.
//! Runs in the CI job "rust" (Linux and Windows); ignored otherwise:
//!   DONOTE_AGE_DIR=... cargo test --lib interop -- --ignored
//! It writes test data (never a real note or key) to a temporary folder and
//! deletes it at the end.

use std::path::{Path, PathBuf};
use std::process::{Command, Output};

use age::secrecy::{ExposeSecret, SecretString};

use super::crypto::{VaultKey, WorkFactor, random_password};

const TEXT: &[u8] = "# Nota de teste\n\nAcentuação, emoji 🗒️ e\u{0}bytes nulos.\n".as_bytes();
/// Random for each run: never a real password.
static PASSWORD: std::sync::LazyLock<String> =
    std::sync::LazyLock::new(|| random_password().expose_secret().to_owned());

struct Age {
    dir: PathBuf,
    work: PathBuf,
}

impl Age {
    fn new(case: &str) -> Self {
        let dir = PathBuf::from(std::env::var("DONOTE_AGE_DIR").expect("DONOTE_AGE_DIR"));
        let work = std::env::temp_dir().join(format!("donote-age-{case}-{}", std::process::id()));
        std::fs::create_dir_all(&work).unwrap();
        Self { dir, work }
    }

    fn tool(&self, name: &str) -> Command {
        let exe = if cfg!(windows) {
            format!("{name}.exe")
        } else {
            name.to_owned()
        };
        let mut command = Command::new(self.dir.join(exe));
        // Finds age-plugin-batchpass next to age.
        let path = std::env::var_os("PATH").unwrap_or_default();
        let mut paths = vec![self.dir.clone()];
        paths.extend(std::env::split_paths(&path));
        command.env("PATH", std::env::join_paths(paths).unwrap());
        command
    }

    fn file(&self, name: &str) -> PathBuf {
        self.work.join(name)
    }
}

impl Drop for Age {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.work);
    }
}

fn ok(output: Output) -> Output {
    assert!(
        output.status.success(),
        "age failed: {}",
        String::from_utf8_lossy(&output.stderr)
    );
    output
}

fn no_warning(output: &Output) {
    // age 1.4 warns on any use of the old, non post-quantum keys.
    assert!(
        output.stderr.is_empty(),
        "age warned: {}",
        String::from_utf8_lossy(&output.stderr)
    );
}

fn write(path: &Path, bytes: &[u8]) {
    std::fs::write(path, bytes).unwrap();
}

#[test]
#[ignore = "needs the age tools (CI job rust)"]
fn interop_age_cli_file_opens_in_the_donote() {
    let age = Age::new("to-donote");
    let key_file = age.file("key.txt");
    ok(age
        .tool("age-keygen")
        .arg("-o")
        .arg(&key_file)
        .output()
        .unwrap());
    let recipient = ok(age
        .tool("age-keygen")
        .arg("-y")
        .arg(&key_file)
        .output()
        .unwrap());
    let recipient = String::from_utf8(recipient.stdout).unwrap();
    assert!(
        recipient.starts_with("age1pq1"),
        "age-keygen made a post-quantum key"
    );

    let plain = age.file("note.md");
    let encrypted = age.file("note.age");
    write(&plain, TEXT);
    let output = ok(age
        .tool("age")
        .args(["-r", recipient.trim(), "-o"])
        .arg(&encrypted)
        .arg(&plain)
        .output()
        .unwrap());
    no_warning(&output);

    let key_text = std::fs::read_to_string(&key_file).unwrap();
    let key_line = key_text.lines().find(|l| !l.starts_with('#')).unwrap();
    let key = VaultKey::parse(&SecretString::from(key_line.to_owned())).unwrap();
    let decrypted = key.decrypt(&std::fs::read(&encrypted).unwrap()).unwrap();
    assert_eq!(&decrypted[..], TEXT);
}

#[test]
#[ignore = "needs the age tools (CI job rust)"]
fn interop_donote_file_opens_in_the_age_cli() {
    let age = Age::new("from-donote");
    let key = VaultKey::generate();
    let key_file = age.file("key.txt");
    write(
        &key_file,
        format!("{}\n", key.to_text().expose_secret()).as_bytes(),
    );
    let encrypted = age.file("note.age");
    write(&encrypted, &key.recipient().encrypt(TEXT));

    let output = ok(age
        .tool("age")
        .arg("-d")
        .arg("-i")
        .arg(&key_file)
        .arg(&encrypted)
        .output()
        .unwrap());
    no_warning(&output);
    assert_eq!(output.stdout, TEXT);

    // The public key the DoNote shows is the one age derives.
    let derived = ok(age
        .tool("age-keygen")
        .arg("-y")
        .arg(&key_file)
        .output()
        .unwrap());
    assert_eq!(
        String::from_utf8(derived.stdout).unwrap().trim(),
        key.recipient().to_string()
    );
}

#[test]
#[ignore = "needs the age tools (CI job rust)"]
fn interop_donote_identity_file_opens_in_the_age_cli_with_the_password() {
    let age = Age::new("seal-from-donote");
    let key = VaultKey::generate();
    let sealed = age.file("identity.age");
    // The highest factor the DoNote may pick: the age CLI must still accept it.
    write(
        &sealed,
        &key.seal(&SecretString::from(PASSWORD.as_str()), WorkFactor::MAX),
    );

    let output = ok(age
        .tool("age")
        .args(["-d", "-j", "batchpass"])
        .arg(&sealed)
        .env("AGE_PASSPHRASE", PASSWORD.as_str())
        .output()
        .unwrap());
    let text = String::from_utf8(output.stdout).unwrap();
    assert_eq!(text.trim(), key.to_text().expose_secret());
}

#[test]
#[ignore = "needs the age tools (CI job rust)"]
fn interop_age_cli_identity_file_opens_in_the_donote_with_the_password() {
    let age = Age::new("seal-to-donote");
    let key_file = age.file("key.txt");
    ok(age
        .tool("age-keygen")
        .arg("-o")
        .arg(&key_file)
        .output()
        .unwrap());
    let sealed = age.file("identity.age");
    ok(age
        .tool("age")
        .args(["-e", "-j", "batchpass", "-o"])
        .arg(&sealed)
        .arg(&key_file)
        .env("AGE_PASSPHRASE", PASSWORD.as_str())
        .output()
        .unwrap());

    let key = VaultKey::open(
        &std::fs::read(&sealed).unwrap(),
        &SecretString::from(PASSWORD.as_str()),
    )
    .unwrap();
    let derived = ok(age
        .tool("age-keygen")
        .arg("-y")
        .arg(&key_file)
        .output()
        .unwrap());
    assert_eq!(
        String::from_utf8(derived.stdout).unwrap().trim(),
        key.recipient().to_string()
    );
}

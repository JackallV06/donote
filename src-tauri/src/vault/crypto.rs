//! age encryption of the vault (docs/04, "Criptografia"; D08).
//!
//! - The vault key is a hybrid post-quantum age identity (ML-KEM-768 with
//!   X25519, `AGE-SECRET-KEY-PQ-1...`), the default of `age-keygen` since age
//!   1.4. The crate is built without its `legacy` feature, so the DoNote can
//!   never create or encrypt to the old X25519-only keys.
//! - Every note, attachment and structure file is encrypted to the vault's
//!   public key (the recipient). Encrypting needs no password.
//! - `identity.age` is the vault key's text encrypted with the vault password
//!   by age's passphrase mode (scrypt). The work factor targets about 1 second
//!   on the computer that creates the vault, between 18 (the age CLI's default)
//!   and 22 (the most the age CLI opens), so the file always opens with the
//!   official tool.
//! - Everything happens in memory: no temporary file (rule 1). The key is
//!   wiped from memory when dropped (the ML-KEM/X25519 key type zeroizes
//!   itself); decrypted bytes come back in `Zeroizing`.

use std::fmt;
use std::str::FromStr;
use std::time::{Duration, Instant};

use age::secrecy::{ExposeSecret, SecretString};
use zeroize::Zeroizing;

/// Errors of the vault's cryptography. They carry no content, no password and
/// no key (rule 4).
#[derive(Debug, Clone, Copy, PartialEq, Eq, thiserror::Error)]
pub enum CryptoError {
    /// `identity.age` did not open with this password.
    #[error("wrong vault password")]
    WrongPassword,
    /// The text is not a post-quantum age key (recovery key typed wrong, or
    /// `identity.age` holds something else).
    #[error("not a vault key")]
    NotAVaultKey,
    /// The file was encrypted to another key: not this vault's.
    #[error("not encrypted to this vault")]
    OtherVault,
    /// The password protection asks for more work than the age CLI accepts:
    /// a damaged or tampered `identity.age`.
    #[error("too much password work")]
    ExcessiveWork,
    /// Not a readable age file, or damaged.
    #[error("damaged file")]
    Damaged,
}

/// The scrypt work factor of `identity.age`: N = 2^log_n.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct WorkFactor(u8);

impl WorkFactor {
    /// The age CLI's default.
    pub const MIN: Self = Self(18);
    /// The most the age CLI opens without extra settings.
    pub const MAX: Self = Self(22);
    /// What the password should cost on the computer that creates the vault.
    pub const TARGET: Duration = Duration::from_secs(1);

    /// For tests only: a fast factor. Never used to protect a real vault.
    #[cfg(test)]
    pub const FAST_FOR_TESTS: Self = Self(10);

    pub fn log_n(self) -> u8 {
        self.0
    }

    /// The factor that costs about `TARGET` on this computer, within
    /// `MIN..=MAX`. Each step up doubles the time, so one measurement at
    /// `MIN` is enough.
    pub fn calibrate() -> Self {
        Self::from_measurement(measure(Self::MIN))
    }

    /// The factor that brings `at_min` (the time at `MIN`) closest to `TARGET`.
    fn from_measurement(at_min: Duration) -> Self {
        let at_min = at_min.as_secs_f64().max(1e-6);
        let steps = (Self::TARGET.as_secs_f64() / at_min).log2().round();
        let log_n =
            (f64::from(Self::MIN.0) + steps).clamp(f64::from(Self::MIN.0), f64::from(Self::MAX.0));
        Self(log_n as u8)
    }
}

/// Time of one password protection at `factor`, measured with a throwaway
/// key and password.
pub fn measure(factor: WorkFactor) -> Duration {
    let key = VaultKey::generate();
    let password = random_password();
    let start = Instant::now();
    let _ = key.seal(&password, factor);
    start.elapsed()
}

/// A random password, for measurements and tests: never a user's.
pub(crate) fn random_password() -> SecretString {
    VaultKey::generate().to_text()
}

/// The vault key (the private half). Shown once to the user as the recovery
/// key; otherwise only in memory.
pub struct VaultKey(age::pq::Identity);

impl VaultKey {
    pub fn generate() -> Self {
        Self(age::pq::Identity::generate())
    }

    /// Reads a key as `age-keygen` writes it, or as the user typed the
    /// recovery key (spaces and line breaks between blocks are ignored).
    pub fn parse(text: &SecretString) -> Result<Self, CryptoError> {
        let compact: Zeroizing<String> = Zeroizing::new(
            text.expose_secret()
                .chars()
                .filter(|c| !c.is_whitespace())
                .collect(),
        );
        age::pq::Identity::from_str(&compact)
            .map(Self)
            .map_err(|_| CryptoError::NotAVaultKey)
    }

    /// The key as text (`AGE-SECRET-KEY-PQ-1...`): the recovery key.
    pub fn to_text(&self) -> SecretString {
        self.0.to_string()
    }

    /// The public half, kept in `donote-vault.json` as `recipient`.
    pub fn recipient(&self) -> Recipient {
        Recipient(self.0.to_public())
    }

    /// Decrypts a file of this vault.
    pub fn decrypt(&self, ciphertext: &[u8]) -> Result<Zeroizing<Vec<u8>>, CryptoError> {
        age::decrypt(&self.0, ciphertext)
            .map(Zeroizing::new)
            .map_err(|e| match e {
                age::DecryptError::NoMatchingKeys => CryptoError::OtherVault,
                _ => CryptoError::Damaged,
            })
    }

    /// `identity.age`: this key's text encrypted with the vault password.
    pub fn seal(&self, password: &SecretString, factor: WorkFactor) -> Vec<u8> {
        let mut recipient = age::scrypt::Recipient::new(password.clone());
        recipient.set_work_factor(factor.0);
        let text = Zeroizing::new(format!("{}\n", self.0.to_string().expose_secret()));
        age::encrypt(&recipient, text.as_bytes()).expect("encrypting in memory")
    }

    /// Opens `identity.age` with the vault password.
    pub fn open(sealed: &[u8], password: &SecretString) -> Result<Self, CryptoError> {
        let mut identity = age::scrypt::Identity::new(password.clone());
        identity.set_max_work_factor(WorkFactor::MAX.0);
        let text = age::decrypt(&identity, sealed)
            .map(Zeroizing::new)
            .map_err(|e| match e {
                age::DecryptError::ExcessiveWork { .. } => CryptoError::ExcessiveWork,
                age::DecryptError::DecryptionFailed
                | age::DecryptError::KeyDecryptionFailed
                | age::DecryptError::NoMatchingKeys => CryptoError::WrongPassword,
                _ => CryptoError::Damaged,
            })?;
        let text = std::str::from_utf8(&text).map_err(|_| CryptoError::NotAVaultKey)?;
        // `age-keygen` adds comment lines; the key is the line that is not one.
        let key = text
            .lines()
            .map(str::trim)
            .find(|line| !line.is_empty() && !line.starts_with('#'))
            .ok_or(CryptoError::NotAVaultKey)?;
        Self::parse(&SecretString::from(key.to_owned()))
    }
}

/// The public key of the vault: anyone can encrypt to it.
#[derive(Clone)]
pub struct Recipient(age::pq::Recipient);

impl Recipient {
    pub fn encrypt(&self, plaintext: &[u8]) -> Vec<u8> {
        age::encrypt(&self.0, plaintext).expect("encrypting in memory")
    }
}

impl FromStr for Recipient {
    type Err = CryptoError;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        age::pq::Recipient::from_str(s.trim())
            .map(Self)
            .map_err(|_| CryptoError::NotAVaultKey)
    }
}

impl fmt::Display for Recipient {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.0.fmt(f)
    }
}

impl PartialEq for Recipient {
    fn eq(&self, other: &Self) -> bool {
        self.to_string() == other.to_string()
    }
}

impl fmt::Debug for Recipient {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Recipient({})", self)
    }
}

impl fmt::Debug for VaultKey {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        // Never the key itself (rule 4).
        f.write_str("VaultKey(..)")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The same random password for the whole test run.
    fn password() -> SecretString {
        static PASSWORD: std::sync::LazyLock<SecretString> =
            std::sync::LazyLock::new(random_password);
        PASSWORD.clone()
    }

    #[test]
    fn key_is_post_quantum() {
        let key = VaultKey::generate();
        assert!(
            key.to_text()
                .expose_secret()
                .starts_with("AGE-SECRET-KEY-PQ-1")
        );
        assert!(key.recipient().to_string().starts_with("age1pq1"));
    }

    #[test]
    fn file_round_trip() {
        let key = VaultKey::generate();
        let ciphertext = key.recipient().encrypt(b"# Nota\n\ntexto");
        assert!(ciphertext.starts_with(b"age-encryption.org/v1\n"));
        assert!(!ciphertext.windows(5).any(|w| w == b"texto"));
        assert_eq!(&key.decrypt(&ciphertext).unwrap()[..], b"# Nota\n\ntexto");
    }

    #[test]
    fn file_of_another_vault_is_refused() {
        let ciphertext = VaultKey::generate().recipient().encrypt(b"x");
        assert_eq!(
            VaultKey::generate().decrypt(&ciphertext).unwrap_err(),
            CryptoError::OtherVault
        );
    }

    #[test]
    fn damaged_file_is_refused() {
        let key = VaultKey::generate();
        let mut ciphertext = key.recipient().encrypt(b"texto");
        let last = ciphertext.len() - 1;
        ciphertext[last] ^= 1;
        assert_eq!(key.decrypt(&ciphertext).unwrap_err(), CryptoError::Damaged);
        assert_eq!(key.decrypt(b"not age").unwrap_err(), CryptoError::Damaged);
    }

    #[test]
    fn sealed_key_opens_with_the_password_only() {
        let key = VaultKey::generate();
        let sealed = key.seal(&password(), WorkFactor::FAST_FOR_TESTS);
        assert!(sealed.starts_with(b"age-encryption.org/v1\n-> scrypt "));
        let opened = VaultKey::open(&sealed, &password()).unwrap();
        assert_eq!(opened.recipient(), key.recipient());
        assert_eq!(
            VaultKey::open(&sealed, &random_password()).unwrap_err(),
            CryptoError::WrongPassword
        );
    }

    #[test]
    fn sealed_key_with_too_much_work_is_refused() {
        // A tampered identity.age asking for hours of work and GiB of memory.
        // Made by editing the header of a cheap one: really encrypting at 23
        // would itself take 8 GiB of memory.
        let sealed = VaultKey::generate().seal(&password(), WorkFactor::FAST_FOR_TESTS);
        let text = String::from_utf8_lossy(&sealed).into_owned();
        let header_end = text.find("\n---").unwrap();
        let stanza_end = text[..header_end].rfind('\n').unwrap();
        let stanza_line_start = text[..stanza_end].rfind('\n').unwrap() + 1;
        let stanza = &text[stanza_line_start..stanza_end];
        let tampered_stanza = format!("{} 23", stanza.rsplit_once(' ').unwrap().0);
        let mut sealed_bytes = sealed[..stanza_line_start].to_vec();
        sealed_bytes.extend_from_slice(tampered_stanza.as_bytes());
        sealed_bytes.extend_from_slice(&sealed[stanza_end..]);
        let sealed = sealed_bytes;
        assert_eq!(
            VaultKey::open(&sealed, &password()).unwrap_err(),
            CryptoError::ExcessiveWork
        );
    }

    #[test]
    fn sealed_file_that_is_not_a_key_is_refused() {
        let mut recipient = age::scrypt::Recipient::new(password());
        recipient.set_work_factor(WorkFactor::FAST_FOR_TESTS.0);
        let sealed = age::encrypt(&recipient, b"# so a comment\nnot a key\n").unwrap();
        assert_eq!(
            VaultKey::open(&sealed, &password()).unwrap_err(),
            CryptoError::NotAVaultKey
        );
    }

    #[test]
    fn recovery_key_accepts_blocks_and_line_breaks() {
        let key = VaultKey::generate();
        let text = key.to_text();
        let typed: String = text
            .expose_secret()
            .as_bytes()
            .chunks(4)
            .map(|c| std::str::from_utf8(c).unwrap())
            .collect::<Vec<_>>()
            .join(" ");
        let typed = format!("  {}\n", typed.replacen(' ', "\n", 3));
        let parsed = VaultKey::parse(&SecretString::from(typed)).unwrap();
        assert_eq!(parsed.recipient(), key.recipient());
        assert_eq!(
            VaultKey::parse(&SecretString::from("AGE-SECRET-KEY-1QQQQ")).unwrap_err(),
            CryptoError::NotAVaultKey
        );
    }

    #[test]
    fn recipient_text_round_trip() {
        let recipient = VaultKey::generate().recipient();
        let parsed: Recipient = recipient.to_string().parse().unwrap();
        assert_eq!(parsed, recipient);
        assert!("age1notakey".parse::<Recipient>().is_err());
    }

    #[test]
    fn debug_never_shows_the_key() {
        let key = VaultKey::generate();
        let shown = format!("{key:?}");
        assert!(!shown.contains("AGE-SECRET-KEY"));
    }

    #[test]
    fn work_factor_targets_one_second_within_the_age_cli_limits() {
        // 1/16 s at 18 → 4 doublings → 22; 1/4 s → 20; 1 s → 18.
        let at = |secs: f64| WorkFactor::from_measurement(Duration::from_secs_f64(secs));
        assert_eq!(at(1.0 / 16.0), WorkFactor(22));
        assert_eq!(at(0.25), WorkFactor(20));
        assert_eq!(at(1.0), WorkFactor(18));
        // Very fast or very slow computers stay inside the limits.
        assert_eq!(at(0.000_1), WorkFactor::MAX);
        assert_eq!(at(5.0), WorkFactor::MIN);
    }

    /// The 0.1-08 acceptance: about 1 second on the owner's computers. Run by
    /// hand on each one and record the result in docs/04:
    ///   cargo test --lib timing -- --ignored --nocapture
    #[test]
    #[ignore = "measurement, run by hand on each computer"]
    fn timing_of_the_vault_password_on_this_computer() {
        let factor = WorkFactor::calibrate();
        let key = VaultKey::generate();
        let start = Instant::now();
        let sealed = key.seal(&password(), factor);
        let seal = start.elapsed();
        let start = Instant::now();
        VaultKey::open(&sealed, &password()).unwrap();
        let open = start.elapsed();
        println!(
            "work factor {} (N = 2^{}); protect {:.2} s; unlock {:.2} s",
            factor.log_n(),
            factor.log_n(),
            seal.as_secs_f64(),
            open.as_secs_f64()
        );
        assert!((WorkFactor::MIN..=WorkFactor::MAX).contains(&factor));
    }
}

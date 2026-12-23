//! Helpers shared by the tests. Never built into the app.

use std::hash::BuildHasher;

/// Password of the test Nextcloud's admin user. CI makes one up for each run
/// and hands it to the container and to the tests in `DONOTE_TEST_PASSWORD`,
/// so no password is written in the repository.
#[allow(dead_code)] // Only the integration tests use it.
pub fn admin_password() -> String {
    std::env::var("DONOTE_TEST_PASSWORD").expect("DONOTE_TEST_PASSWORD (set by CI)")
}

/// A fresh password for a throwaway account or a wrong-password case.
/// Upper case, digits and a dash, for the Nextcloud password policy.
pub fn random_password() -> String {
    let state = std::collections::hash_map::RandomState::new();
    format!(
        "Dn-{:016x}{:016x}",
        state.hash_one(1u8),
        state.hash_one(2u8)
    )
}

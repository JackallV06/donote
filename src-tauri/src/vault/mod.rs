//! The vault: format, encryption and migrations (docs/03, docs/04).
//! From story 0.1-08: the age encryption. The vault format comes in v0.2.

// Used by the vault screens from v0.2 on.
#![allow(dead_code)]

pub mod crypto;
#[cfg(test)]
mod interop_test;

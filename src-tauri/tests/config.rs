//! Guards on `tauri.conf.json`: the security settings of story 0.1-01 must not
//! be lost by accident (D46, Z2, Z8, CLAUDE.md rules 2 and 6).

use serde_json::Value;

fn config() -> Value {
    let raw = include_str!("../tauri.conf.json");
    serde_json::from_str(raw).expect("tauri.conf.json is valid JSON")
}

fn main_window(cfg: &Value) -> &Value {
    cfg["app"]["windows"]
        .as_array()
        .expect("windows array")
        .iter()
        .find(|w| w["label"] == "main")
        .expect("main window")
}

#[test]
fn identifier_is_fixed() {
    // D54: defines the data folder and the keyring name; never changes.
    assert_eq!(config()["identifier"], "com.donote.desktop");
}

#[test]
fn window_title_is_always_donote() {
    let cfg = config();
    assert_eq!(cfg["productName"], "DoNote");
    assert_eq!(main_window(&cfg)["title"], "DoNote");
}

#[test]
fn mac_window_buttons_sit_on_the_sidebar() {
    // docs/06-ui.md, section 1. The title is still "DoNote" for the system
    // (rule 6); only its drawing over the sidebar is off. macOS only.
    let cfg = config();
    let main = main_window(&cfg);
    assert_eq!(main["titleBarStyle"], "Overlay");
    assert_eq!(main["hiddenTitle"], true);
}

#[test]
fn every_window_is_incognito() {
    let cfg = config();
    for w in cfg["app"]["windows"].as_array().unwrap() {
        assert_eq!(
            w["incognito"], true,
            "window {} must be incognito (Z2)",
            w["label"]
        );
    }
}

#[test]
fn webview2_keeps_tauri_defaults_and_turns_off_background_services() {
    // Z6 and rule 2: no crash reporter, no component downloads, no SmartScreen.
    let cfg = config();
    let args = main_window(&cfg)["additionalBrowserArgs"]
        .as_str()
        .expect("additionalBrowserArgs");
    for required in [
        "msSmartScreenProtection",
        "msWebOOUI",
        "msPdfOOUI",
        "--disable-crash-reporter",
        "--disable-breakpad",
        "--disable-component-update",
        "--disable-background-networking",
    ] {
        assert!(args.contains(required), "missing {required}");
    }
}

#[test]
fn global_tauri_object_is_not_injected() {
    assert_eq!(config()["app"]["withGlobalTauri"], false);
}

#[test]
fn release_csp_allows_only_the_app_itself() {
    let cfg = config();
    let csp = cfg["app"]["security"]["csp"]
        .as_object()
        .expect("csp must be an object");

    for (directive, value) in csp {
        let value = value.as_str().unwrap();
        assert!(!value.contains("unsafe-eval"), "{directive}: no eval");
        assert!(
            !value.contains("unsafe-inline"),
            "{directive}: no inline in release"
        );
        assert!(!value.contains('*'), "{directive}: no wildcard");
        assert!(!value.contains("https:"), "{directive}: no external origin");
        assert!(!value.contains("http://") || value.contains("http://ipc.localhost"));
        assert!(!value.contains("data:"), "{directive}: no data URLs");
        assert!(!value.contains("blob:"), "{directive}: no blob URLs");
    }

    assert_eq!(csp["default-src"], "'self'");
    assert_eq!(csp["object-src"], "'none'");
    assert_eq!(csp["worker-src"], "'none'", "no service worker (Z2)");
    assert_eq!(
        csp["connect-src"], "ipc: http://ipc.localhost",
        "the webview never talks to the network (rule 2)"
    );
}

#[test]
fn the_page_has_a_style_tag_for_the_editor_nonce() {
    // Without it the CSP blocks the styles of the editor (docs/03).
    assert!(include_str!("../../index.html").contains("<style></style>"));
}

#[test]
fn windows_installer_is_per_user() {
    // No administrator password (docs/03-arquitetura.md, Distribution).
    assert_eq!(
        config()["bundle"]["windows"]["nsis"]["installMode"],
        "currentUser"
    );
}

#[test]
fn mac_app_has_an_ad_hoc_signature() {
    // Without a sealed bundle, a Mac with an Apple chip may call the downloaded
    // app damaged. "-" needs no Apple certificate (docs/03-arquitetura.md).
    assert_eq!(config()["bundle"]["macOS"]["signingIdentity"], "-");
}

#[test]
fn version_matches_cargo_package() {
    assert_eq!(config()["version"], env!("CARGO_PKG_VERSION"));
}

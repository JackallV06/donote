//! IPC surface exposed to the webview. No other module is reachable from it
//! (docs/03-arquitetura.md). Types are generated for the frontend by
//! tauri-specta into `src/ipc/bindings.ts`.

use serde::Serialize;
use tauri::ipc::Channel;
use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindow};

use crate::auth::server::ServerUrl;
use crate::auth::{self, AuthState, LoginError, LoginInfo};
use crate::net;
use crate::security::{self, clipboard::ClipboardState};
use crate::settings::{Computer, Settings, SettingsError, SettingsState};
use crate::store::notebooks::{self, NotebookError};
use crate::store::{Listing, LocalCopy};
use crate::sync::SharedCopy;
use crate::sync::download::{DownloadError, Progress};
use crate::webdav::{Client, DavError, DavPath};

/// Label of the settings window; the frontend picks its screen by it.
const SETTINGS_WINDOW: &str = "settings";

/// Opens the Nextcloud login window and waits for the approval (docs/05).
/// Returns the session without the password. `remember` empty means the
/// setting of this computer. The server and the login name
/// go to the settings, so the next start finds the remembered login.
#[tauri::command]
pub async fn login_start(
    app: AppHandle,
    state: State<'_, AuthState>,
    settings: State<'_, SettingsState>,
    server: String,
    remember: Option<bool>,
) -> Result<LoginInfo, LoginError> {
    // Without a choice on the screen, "Lembrar o login" as set (D25).
    let remember = remember.unwrap_or_else(|| settings.get().remembers_login());
    let info = auth::login(&app, &state, &server, remember).await?;
    settings
        .update(|s| {
            s.server = Some(info.server.clone());
            s.login_name = Some(info.login_name.clone());
        })
        .map_err(|_| LoginError::Unexpected)?;
    Ok(info)
}

/// Acesso-03: checks that the address is a Nextcloud and returns it
/// normalized (`https://host`), as the app keeps it.
#[tauri::command]
pub async fn server_check(address: String) -> Result<String, LoginError> {
    let server = ServerUrl::parse(&address)?;
    auth::login_flow::check_server(&net::client(), &server).await?;
    Ok(server.to_string())
}

/// The settings of this computer (no secret is ever in them).
#[tauri::command]
pub fn settings_get(settings: State<'_, SettingsState>) -> Settings {
    settings.get()
}

/// Acesso-02: the kind of computer. "Lembrar o login" goes back to the
/// default of that kind (D25).
#[tauri::command]
pub fn settings_set_computer(
    settings: State<'_, SettingsState>,
    computer: Computer,
) -> Result<Settings, SettingsError> {
    settings.update(|s| {
        s.computer = Some(computer);
        s.remember_login = None;
    })
}

/// Changes the settings and, when that changes "Lembrar o login", moves the
/// password of the current session in or out of the system's store. Both
/// happen or neither does.
fn apply_settings(
    auth: &AuthState,
    settings: &SettingsState,
    change: impl FnOnce(&mut Settings),
) -> Result<Settings, LoginError> {
    let before = auth.info().map(|i| i.remembered);
    let mut next = settings.get();
    change(&mut next);
    auth::set_remember(auth, next.remembers_login())?;
    settings.update(|s| *s = next).map_err(|_| {
        if let Some(before) = before {
            let _ = auth::set_remember(auth, before);
        }
        LoginError::Unexpected
    })
}

/// Config-27 "Lembrar o login neste computador", applied at once (D31).
#[tauri::command]
pub fn settings_set_remember_login(
    auth: State<'_, AuthState>,
    settings: State<'_, SettingsState>,
    remember: bool,
) -> Result<Settings, LoginError> {
    apply_settings(&auth, &settings, |s| s.remember_login = Some(remember))
}

/// Config-27 "Tipo de computador": sets the default of "Lembrar o login" and
/// keeps a choice the user already made (unlike the first use, Acesso-02).
#[tauri::command]
pub fn settings_change_computer(
    auth: State<'_, AuthState>,
    settings: State<'_, SettingsState>,
    computer: Computer,
) -> Result<Settings, LoginError> {
    apply_settings(&auth, &settings, |s| s.computer = Some(computer))
}

/// A folder of the picker (Acesso-05). `path` is relative to the user's
/// files and is what the screen sends back.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct FolderItem {
    pub name: String,
    pub path: String,
    pub shared: bool,
}

/// Errors of the folder picker. They carry no path.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, specta::Type)]
#[serde(tag = "kind")]
pub enum FolderError {
    NotLoggedIn,
    NoConnection,
    InvalidCertificate,
    Unauthorized,
    InvalidName,
    AlreadyExists,
    Forbidden,
    NotFound,
    InsufficientStorage,
    Settings,
    Unexpected,
}

impl From<DavError> for FolderError {
    fn from(e: DavError) -> Self {
        match e {
            DavError::NoConnection => Self::NoConnection,
            DavError::InvalidCertificate => Self::InvalidCertificate,
            DavError::Unauthorized => Self::Unauthorized,
            DavError::Forbidden => Self::Forbidden,
            DavError::NotFound | DavError::ParentNotFound => Self::NotFound,
            DavError::AlreadyExists => Self::AlreadyExists,
            DavError::InsufficientStorage => Self::InsufficientStorage,
            _ => Self::Unexpected,
        }
    }
}

impl From<SyncError> for FolderError {
    fn from(e: SyncError) -> Self {
        match e {
            SyncError::NotLoggedIn => Self::NotLoggedIn,
            SyncError::NoConnection => Self::NoConnection,
            SyncError::InvalidCertificate => Self::InvalidCertificate,
            SyncError::Unauthorized => Self::Unauthorized,
            _ => Self::Unexpected,
        }
    }
}

async fn files_client(auth: &AuthState) -> Result<Client, FolderError> {
    let credentials = auth.credentials().ok_or(FolderError::NotLoggedIn)?;
    Ok(Client::connect(net::client(), &credentials, &DavPath::root()).await?)
}

fn folder_path(path: &str) -> Result<DavPath, FolderError> {
    DavPath::parse(path).map_err(|_| FolderError::InvalidName)
}

/// Acesso-05: the folders inside `path` ("" is the root, "Arquivos").
#[tauri::command]
pub async fn folders_list(
    auth: State<'_, AuthState>,
    path: String,
) -> Result<Vec<FolderItem>, FolderError> {
    let path = folder_path(&path)?;
    let client = files_client(&auth).await?;
    let folders = client.list_folders(&path).await?;
    Ok(folders
        .into_iter()
        .filter_map(|e| {
            Some(FolderItem {
                name: e.path.name()?.to_string(),
                path: e.path.segments().join("/"),
                shared: e.shared,
            })
        })
        .collect())
}

/// What waits to be sent goes to the folder it was made in, before another one
/// takes its place in the local copy (rule 5). When that folder is gone
/// (renamed in the Nextcloud, for instance), the changes stay, to go to the
/// new one: `true`.
async fn send_before_leaving(
    auth: &AuthState,
    settings: &SettingsState,
    copy: &SharedCopy,
) -> Result<bool, SyncError> {
    if copy.copy().state().pending.is_empty() {
        return Ok(false);
    }
    let (client, source) = notes_folder(auth, settings).await?;
    match copy.send(&client, &source).await.map_err(SyncError::from) {
        Ok(()) => Ok(false),
        Err(SyncError::FolderNotFound) => Ok(true),
        Err(e) => Err(e),
    }
}

/// Acesso-05 "Continuar": creates the folder when it is new ("Será
/// criada") and keeps it as the notes folder. From the settings window
/// ("Trocar pasta…"), the main window is told.
#[tauri::command]
pub async fn notes_folder_choose(
    window: WebviewWindow,
    auth: State<'_, AuthState>,
    settings: State<'_, SettingsState>,
    copy: State<'_, SharedCopy>,
    path: String,
    create: bool,
) -> Result<Settings, FolderError> {
    let folder = folder_path(&path)?;
    if folder.is_root() {
        return Err(FolderError::InvalidName);
    }
    let carry = send_before_leaving(&auth, &settings, &copy).await?;
    if create {
        files_client(&auth).await?.mkcol(&folder).await?;
    }
    let updated = settings
        .update(|s| s.notes_folder = Some(folder.segments().join("/")))
        .map_err(|_| FolderError::Settings)?;
    if carry {
        let (_, source) = notes_folder(&auth, &settings).await?;
        copy.change(|c| c.belongs_to(&source))
            .await
            .map_err(|_| FolderError::Settings)?;
    }
    if window.label() != crate::MAIN_WINDOW {
        account_changed(window.app_handle());
    }
    Ok(updated)
}

/// "Abrir no navegador" while waiting for the approval (docs/07, step 4).
#[tauri::command]
pub fn login_open_in_browser(state: State<'_, AuthState>) -> Result<(), LoginError> {
    state.open_login_in_browser()
}

/// "Cancelar" while waiting for the approval.
#[tauri::command]
pub fn login_cancel(state: State<'_, AuthState>) {
    state.cancel_login();
}

/// At start: the session, restored from the keyring when this computer
/// remembers the login (docs/03, step 1).
#[tauri::command]
pub fn session_restore(
    state: State<'_, AuthState>,
    settings: State<'_, SettingsState>,
) -> Option<LoginInfo> {
    if let Some(info) = state.info() {
        return Some(info);
    }
    let s = settings.get();
    if !s.remembers_login() {
        return None;
    }
    auth::restore(&state, s.server.as_deref()?, s.login_name.as_deref()?)
}

/// The current session, if any.
#[tauri::command]
pub fn login_info(state: State<'_, AuthState>) -> Option<LoginInfo> {
    state.info()
}

/// "Sair da conta": revokes the app password on the server and forgets it.
/// `erase_local_copy` is the user's answer about the notes kept on this
/// computer (docs/04); they go only after the access is revoked, and then the
/// app is back at the first use (D74). Without a session (login not
/// remembered) there is nothing to revoke, and the answer still counts.
#[tauri::command]
pub async fn logout(
    app: AppHandle,
    state: State<'_, AuthState>,
    settings: State<'_, SettingsState>,
    copy: State<'_, SharedCopy>,
    erase_local_copy: bool,
) -> Result<(), LoginError> {
    match auth::logout(&state).await {
        Ok(()) | Err(LoginError::NotLoggedIn) => {}
        Err(e) => return Err(e),
    }
    let erased = if erase_local_copy {
        erase_account(&settings, &copy).await
    } else {
        Ok(())
    };
    // Also after a failed erase: the access is gone and the list must say so.
    account_changed(&app);
    erased
}

async fn erase_account(settings: &SettingsState, copy: &SharedCopy) -> Result<(), LoginError> {
    // An exchange still running fails now that the access is revoked.
    copy.erase().await.map_err(|_| LoginError::Disk)?;
    settings
        .update(Settings::forget_account)
        .map(|_| ())
        .map_err(|_| LoginError::Unexpected)
}

/// Tells the main window that the account or the notes folder changed in the
/// settings window, so it reads them again. Carries nothing.
const ACCOUNT_CHANGED: &str = "account-changed";

fn account_changed(app: &AppHandle) {
    let _ = app.emit_to(crate::MAIN_WINDOW, ACCOUNT_CHANGED, ());
}

/// Opens the settings window (docs/06, section 9), or brings it to the front.
/// Async: on Windows, creating a window in a blocking command deadlocks.
#[tauri::command]
pub async fn settings_open(app: AppHandle) -> Result<(), ()> {
    if let Some(window) = app.get_webview_window(SETTINGS_WINDOW) {
        let _ = window.unminimize();
        return window.set_focus().map_err(|_| ());
    }
    let url = WebviewUrl::App("index.html".into());
    let mut builder = security::window_builder(&app, SETTINGS_WINDOW, url)
        .ok_or(())?
        .inner_size(880.0, 640.0)
        .min_inner_size(760.0, 560.0)
        .center();
    if cfg!(target_os = "macos") {
        builder = builder.minimizable(false).maximizable(false);
    }
    let window = builder.build().map_err(|_| ())?;
    security::harden_webview(&window).map_err(|_| ())
}

/// Closes the settings window (after signing out).
#[tauri::command]
pub async fn settings_close(app: AppHandle) {
    if let Some(window) = app.get_webview_window(SETTINGS_WINDOW) {
        let _ = window.destroy();
    }
}

/// Copies text from the app with the protection markers (rule Z9).
/// The error carries no text.
#[tauri::command]
pub fn clipboard_copy_text(state: State<'_, ClipboardState>, text: String) -> Result<(), String> {
    state.copy(&text).map_err(|e| e.to_string())
}

/// What the download can report. No path, no title.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, specta::Type)]
#[serde(tag = "kind")]
pub enum SyncError {
    NotLoggedIn,
    NoFolder,
    NoConnection,
    InvalidCertificate,
    Unauthorized,
    /// docs/05: the notes folder was renamed or deleted in the Nextcloud.
    FolderNotFound,
    /// docs/14, section 4: a newer DoNote changed the folder.
    NewerFormat,
    /// There are changes waiting for another account or folder.
    OtherFolder,
    Disk,
    Unexpected,
}

impl From<DavError> for SyncError {
    fn from(e: DavError) -> Self {
        match e {
            DavError::NoConnection => Self::NoConnection,
            DavError::InvalidCertificate => Self::InvalidCertificate,
            DavError::Unauthorized => Self::Unauthorized,
            DavError::NotFound | DavError::ParentNotFound => Self::FolderNotFound,
            _ => Self::Unexpected,
        }
    }
}

impl From<DownloadError> for SyncError {
    fn from(e: DownloadError) -> Self {
        match e {
            DownloadError::Remote(e) => e.into(),
            DownloadError::NewerFormat => Self::NewerFormat,
            DownloadError::OtherFolder => Self::OtherFolder,
            DownloadError::Disk => Self::Disk,
        }
    }
}

/// What came down, for the screen.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct DownloadResult {
    pub downloaded: u32,
    pub removed: u32,
}

/// Notebooks and notes of the local copy, at once and without network
/// (docs/03, "Abrir o app", step 2).
#[tauri::command]
pub async fn notes_list(copy: State<'_, SharedCopy>) -> Result<Listing, ()> {
    Ok(copy.copy().list())
}

/// The text of a note, from the local copy. The error says nothing else.
#[tauri::command]
pub async fn note_open(copy: State<'_, SharedCopy>, path: String) -> Result<String, ()> {
    copy.copy().note_body(&path).map_err(|_| ())
}

/// The Nextcloud folder of the current settings, and what identifies it in the
/// local copy.
async fn notes_folder(
    auth: &AuthState,
    settings: &SettingsState,
) -> Result<(Client, String), SyncError> {
    let credentials = auth.credentials().ok_or(SyncError::NotLoggedIn)?;
    let folder = settings.get().notes_folder.ok_or(SyncError::NoFolder)?;
    let path = DavPath::parse(&folder).map_err(|_| SyncError::NoFolder)?;
    let source = format!(
        "{}/{}/{}",
        credentials.server, credentials.login_name, folder
    );
    let client = Client::connect(net::client(), &credentials, &path).await?;
    Ok((client, source))
}

/// Sends what changed here, then brings what changed in the Nextcloud
/// (docs/03, "Abrir e carregar"), with "Baixando N de M notas…" progress on
/// `on_progress`.
#[tauri::command]
pub async fn notes_sync(
    auth: State<'_, AuthState>,
    settings: State<'_, SettingsState>,
    copy: State<'_, SharedCopy>,
    on_progress: Channel<Progress>,
) -> Result<DownloadResult, SyncError> {
    let (client, source) = notes_folder(&auth, &settings).await?;
    let summary = copy
        .exchange(&client, &source, |p| {
            let _ = on_progress.send(p);
        })
        .await?;
    let count = |n: usize| u32::try_from(n).unwrap_or(u32::MAX);
    Ok(DownloadResult {
        downloaded: count(summary.downloaded),
        removed: count(summary.removed),
    })
}

/// A notebook after a change: where it is now, and the list as it became.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, specta::Type)]
pub struct NotebookChange {
    pub path: String,
    pub listing: Listing,
}

async fn change_notebooks(
    copy: &SharedCopy,
    change: impl FnOnce(&LocalCopy) -> Result<String, NotebookError>,
) -> Result<NotebookChange, NotebookError> {
    copy.change(|c| {
        let path = change(c)?;
        Ok(NotebookChange {
            path,
            listing: c.list(),
        })
    })
    .await
}

/// These change only the local copy; `notes_sync` sends (docs/03, "Salvar").
#[tauri::command]
pub async fn notebook_create(
    copy: State<'_, SharedCopy>,
    parent: String,
    name: String,
) -> Result<NotebookChange, NotebookError> {
    change_notebooks(&copy, |c| c.create_notebook(&parent, &name)).await
}

#[tauri::command]
pub async fn notebook_rename(
    copy: State<'_, SharedCopy>,
    path: String,
    name: String,
) -> Result<NotebookChange, NotebookError> {
    let (parent, _) = notebooks::split(&path);
    change_notebooks(&copy, |c| c.move_notebook(&path, parent, &name, None)).await
}

/// `order`: the names in `parent` as they were left, when the notebook was
/// dropped between two others.
#[tauri::command]
pub async fn notebook_move(
    copy: State<'_, SharedCopy>,
    path: String,
    parent: String,
    order: Option<Vec<String>>,
) -> Result<NotebookChange, NotebookError> {
    let (_, name) = notebooks::split(&path);
    change_notebooks(&copy, |c| c.move_notebook(&path, &parent, name, order)).await
}

/// `at`: now, in the local time of the user (`2026-12-15T17:20:40-03:00`).
#[tauri::command]
pub async fn notebook_trash(
    copy: State<'_, SharedCopy>,
    path: String,
    at: String,
) -> Result<NotebookChange, NotebookError> {
    // It goes into the notes as it came.
    let is_date = !at.is_empty()
        && at
            .chars()
            .all(|c| c.is_ascii_digit() || "-:+TZ".contains(c));
    if !is_date {
        return Err(NotebookError::Disk);
    }
    change_notebooks(&copy, |c| {
        c.trash_notebook(&path, &at).map(|()| path.clone())
    })
    .await
}

/// The commands of the shipped app.
pub fn specta_builder() -> tauri_specta::Builder<tauri::Wry> {
    tauri_specta::Builder::<tauri::Wry>::new().commands(tauri_specta::collect_commands![
        clipboard_copy_text,
        login_start,
        login_cancel,
        login_open_in_browser,
        login_info,
        session_restore,
        logout,
        server_check,
        settings_get,
        settings_open,
        settings_close,
        settings_set_computer,
        settings_change_computer,
        settings_set_remember_login,
        folders_list,
        notes_folder_choose,
        notes_list,
        note_open,
        notes_sync,
        notebook_create,
        notebook_rename,
        notebook_move,
        notebook_trash
    ])
}

#[cfg(test)]
mod tests {
    use super::*;

    fn settings_in(name: &str) -> (std::path::PathBuf, SettingsState) {
        let dir =
            std::env::temp_dir().join(format!("donote-commands-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        (dir.clone(), SettingsState::open(dir))
    }

    #[test]
    fn computer_kind_keeps_the_choice_the_user_made() {
        let (dir, settings) = settings_in("computer");
        let auth = AuthState::default();
        let set = |c| apply_settings(&auth, &settings, |s| s.computer = Some(c)).unwrap();
        // Never adjusted: follows the default of the kind (D25).
        assert!(set(Computer::Personal).remembers_login());
        assert!(!set(Computer::Shared).remembers_login());
        // Adjusted: stays.
        apply_settings(&auth, &settings, |s| s.remember_login = Some(true)).unwrap();
        assert!(set(Computer::Shared).remembers_login());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[tokio::test]
    async fn erasing_goes_back_to_the_first_use() {
        let (dir, settings) = settings_in("erase");
        settings
            .update(|s| {
                s.server = Some("https://nuvem.exemplo.com.br".into());
                s.login_name = Some("usuario".into());
                s.notes_folder = Some("Notas".into());
            })
            .unwrap();
        let local = LocalCopy::open(dir.join("notas")).unwrap();
        local.write("Casa/Reforma.md", b"pintar").unwrap();
        let copy = SharedCopy::new(local);
        erase_account(&settings, &copy).await.unwrap();
        assert!(!copy.copy().exists("Casa/Reforma.md"));
        assert_eq!(settings.get(), Settings::default());
        std::fs::remove_dir_all(dir).unwrap();
    }

    /// Regenerates the frontend bindings. CI fails if the committed file
    /// differs from the generated one.
    #[test]
    fn export_bindings() {
        let path = concat!(env!("CARGO_MANIFEST_DIR"), "/../src/ipc/bindings.ts");
        specta_builder()
            .export(
                specta_typescript::Typescript::default().header(
                    "// Generated by tauri-specta from src-tauri/src/commands. Do not edit.\n",
                ),
                path,
            )
            .expect("export bindings");
    }
}

//! New versions: fetched quietly, checked against our signature, and put in place when the app closes or when asked.

use std::sync::{Mutex, MutexGuard, PoisonError};

use tauri::{AppHandle, State, command};
use tauri_plugin_updater::{Error, Update, UpdaterExt};
use tauri_plugin_window_state::AppHandleExt;

use crate::WINDOW_KEEPS;

#[derive(Default)]
pub struct Ready(Mutex<Option<Fetched>>);

struct Fetched {
    update: Update,
    installer: Vec<u8>,
}

impl Ready {
    fn lock(&self) -> MutexGuard<'_, Option<Fetched>> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn version(&self) -> Option<String> {
        self.lock()
            .as_ref()
            .map(|ready| ready.update.version.clone())
    }
}

/// The version that is ready to be put in place. Without an address in tauri.conf.json, never one.
#[command]
pub async fn update_look(
    app: AppHandle,
    ready: State<'_, Ready>,
) -> Result<Option<String>, String> {
    if is_test_app(&app.config().identifier) {
        return Ok(None);
    }
    match fetch(&app, ready.version()).await {
        Ok(Some(fetched)) => *ready.lock() = Some(fetched),
        Ok(None) | Err(Error::EmptyEndpoints) => {}
        // One that is ready stays so, also without a connection.
        Err(error) if ready.version().is_none() => return Err(error.to_string()),
        Err(_) => {}
    }
    Ok(ready.version())
}

async fn fetch(
    app: &AppHandle,
    known: Option<String>,
) -> tauri_plugin_updater::Result<Option<Fetched>> {
    let Some(update) = app.updater()?.check().await? else {
        return Ok(None);
    };
    if known.as_ref() == Some(&update.version) {
        return Ok(None);
    }
    let installer = update.download(|_, _| {}, || {}).await?;
    Ok(Some(Fetched { update, installer }))
}

/// The real app's updates would put the real app in its place.
fn is_test_app(identifier: &str) -> bool {
    identifier.ends_with(".dev")
}

/// Closes the app, and opens the new version. Only comes back if that failed.
#[command]
pub fn update_restart(app: AppHandle, ready: State<Ready>) -> Result<(), String> {
    // The installer ends this program at once, so nothing after it would run.
    _ = app.save_window_state(WINDOW_KEEPS);
    install(&ready, true)
}

/// For when the user has closed the window: the next start is the new version.
pub fn finish(ready: &Ready) {
    if let Err(error) = install(ready, false) {
        eprintln!("Update: {error}");
    }
}

fn install(ready: &Ready, open_again: bool) -> Result<(), String> {
    let waiting = ready.lock();
    let Some(Fetched { update, installer }) = waiting.as_ref() else {
        return Ok(());
    };
    update
        .clone()
        .restart_after_install(open_again)
        .install(installer)
        .map_err(|error| error.to_string())
}

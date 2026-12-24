//! The window's way to the reminders that Windows keeps, and the clicks on them.

use std::sync::{Mutex, MutexGuard, PoisonError};

use goalwren_reminders::{self as windows, Kept, Mark, Reminder, Tap};
use tauri::{AppHandle, State, command, ipc::Channel};

type Answer<T> = Result<T, String>;

fn told<T>(what: &str, result: windows::Result<T>) -> Answer<T> {
    result.map_err(|error| format!("{what}: {error}"))
}

/// The installer registers the first address of the settings for this app. The test app has another one.
fn scheme(app: &AppHandle) -> String {
    app.config()
        .plugins
        .0
        .get("deep-link")
        .and_then(|link| link["desktop"]["schemes"][0].as_str())
        .unwrap_or_default()
        .into()
}

fn id(app: &AppHandle) -> &str {
    &app.config().identifier
}

#[command(async)]
pub fn reminders_allowed(app: AppHandle) -> Answer<bool> {
    told("Allowed", windows::allowed(id(&app)))
}

#[command(async)]
pub fn reminders_kept(app: AppHandle) -> Answer<Kept> {
    told("Kept", windows::kept(id(&app)))
}

/// Sets the new ones before the old ones go, so nothing is missing if this is cut short.
#[command(async)]
pub fn reminders_change(app: AppHandle, set: Vec<Reminder>, remove: Vec<Mark>) -> Answer<()> {
    let outcome = windows::set(id(&app), &scheme(&app), &set);
    told("Remove", windows::remove(id(&app), &remove))?;
    told("Set", outcome)
}

#[command(async)]
pub fn reminders_clear(app: AppHandle) -> Answer<()> {
    told("Clear", windows::clear(id(&app)))
}

/// Opens the list of notifications in Windows' settings.
#[command(async)]
pub fn reminders_settings() -> Answer<()> {
    told("Settings", windows::open_settings())
}

/// A click can open the app, so it waits here until the page listens.
#[derive(Default)]
pub struct Taps(Mutex<Listening>);

#[derive(Default)]
struct Listening {
    page: Option<Channel<Tap>>,
    waiting: Vec<Tap>,
}

/// More than a user can have clicked before the page is there.
const MOST_WAITING: usize = 20;

impl Taps {
    fn lock(&self) -> MutexGuard<'_, Listening> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn come(&self, tap: Tap) {
        let mut listening = self.lock();
        match &listening.page {
            Some(page) => _ = page.send(tap),
            None if listening.waiting.len() < MOST_WAITING => listening.waiting.push(tap),
            None => {}
        }
    }

    fn follow(&self, page: Channel<Tap>) {
        let mut listening = self.lock();
        for tap in listening.waiting.drain(..) {
            _ = page.send(tap);
        }
        listening.page = Some(page);
    }
}

#[command]
pub fn reminders_follow(taps: State<Taps>, page: Channel<Tap>) {
    taps.follow(page);
}

/// Reads what Goalwren was started with: nothing, or one address. Anything else is not for us.
pub fn hear(app: &AppHandle, taps: &Taps, started_with: &[String]) {
    if let [_, address] = started_with
        && let Some(tap) = windows::read(&scheme(app), address)
    {
        taps.come(tap);
    }
}

pub fn start(app: &AppHandle) -> windows::Result<()> {
    windows::claim(id(app))
}

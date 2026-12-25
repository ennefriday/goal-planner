//! Windows' own scheduled notifications. An app without a package may use them once a shortcut in the Start menu
//! carries its id, and they stay in the notification centre if it names a toast activator too. Our installer sees to
//! both. `app` is that id everywhere here: the identifier in tauri.conf.json.

use std::time::{SystemTime, UNIX_EPOCH};

use windows::{
    Data::Xml::Dom::XmlDocument,
    Foundation::{DateTime, Uri},
    System::Launcher,
    UI::Notifications::{
        NotificationSetting, ScheduledToastNotification, ToastNotificationManager, ToastNotifier,
    },
    Win32::UI::Shell::SetCurrentProcessExplicitAppUserModelID,
    core::{HSTRING, h},
};

use crate::{Kept, Mark, Reminder, is_key};

pub use windows::core::Result;

/// Milliseconds between 1601, where Windows starts to count, and 1970.
const EPOCH: i64 = 11_644_473_600_000;

fn notifier(app: &str) -> Result<ToastNotifier> {
    ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(app))
}

/// Makes the taskbar see one app, however it was started: from the Start menu or by a click on a reminder.
pub fn claim(app: &str) -> Result<()> {
    unsafe { SetCurrentProcessExplicitAppUserModelID(&HSTRING::from(app)) }
}

/// Whether Windows' settings let this app show anything. Until the first notification it may not know, which is a yes.
pub fn allowed(app: &str) -> Result<bool> {
    let notifier = notifier(app)?;
    Ok(notifier
        .Setting()
        .map_or(true, |setting| setting == NotificationSetting::Enabled))
}

pub fn kept(app: &str) -> Result<Kept> {
    let set = notifier(app)?
        .GetScheduledToastNotifications()?
        .into_iter()
        .filter_map(|toast| mark(toast.Tag().ok()?, toast.Group().ok()?))
        .collect();
    // Before the very first one there may be no history to read, and Windows answers with an error.
    let shown = shown(app).unwrap_or_default();
    Ok(Kept { set, shown })
}

fn shown(app: &str) -> Result<Vec<Mark>> {
    let toasts = ToastNotificationManager::History()?.GetHistoryWithId(&HSTRING::from(app))?;
    Ok(toasts
        .into_iter()
        .filter_map(|toast| mark(toast.Tag().ok()?, toast.Group().ok()?))
        .collect())
}

fn mark(tag: HSTRING, group: HSTRING) -> Option<Mark> {
    let key = group.to_string();
    let id = tag.to_string().parse().ok()?;
    is_key(&key).then_some(Mark { id, key })
}

/// Sets each one, also when another fails. What is over by now is left out: Windows refuses it.
pub fn set(app: &str, scheme: &str, reminders: &[Reminder]) -> Result<()> {
    let notifier = notifier(app)?;
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |since| since.as_millis() as i64);
    let mut outcome = Ok(());
    for reminder in reminders {
        if reminder.at <= now || !reminder.is_valid() {
            continue;
        }
        if let Err(error) = set_one(&notifier, scheme, reminder) {
            outcome = Err(error);
        }
    }
    outcome
}

fn set_one(notifier: &ToastNotifier, scheme: &str, reminder: &Reminder) -> Result<()> {
    let content = XmlDocument::new()?;
    content.LoadXml(&HSTRING::from(reminder.to_xml(scheme)))?;
    let at = DateTime {
        UniversalTime: (reminder.at + EPOCH) * 10_000,
    };
    let toast = ScheduledToastNotification::CreateScheduledToastNotification(&content, at)?;
    toast.SetTag(&HSTRING::from(reminder.id.to_string()))?;
    toast.SetGroup(&HSTRING::from(&reminder.key))?;
    notifier.AddToSchedule(&toast)
}

/// Whether they are still to come or already shown.
pub fn remove(app: &str, marks: &[Mark]) -> Result<()> {
    if marks.is_empty() {
        return Ok(());
    }
    let notifier = notifier(app)?;
    for toast in notifier.GetScheduledToastNotifications()? {
        let found = mark(toast.Tag()?, toast.Group()?);
        if found.is_some_and(|found| marks.contains(&found)) {
            notifier.RemoveFromSchedule(&toast)?;
        }
    }
    let history = ToastNotificationManager::History()?;
    for Mark { id, key } in marks {
        // An error only says that it isn't there: swiped away, or never shown.
        let _ = history.RemoveGroupedTagWithId(
            &HSTRING::from(id.to_string()),
            &HSTRING::from(key),
            &HSTRING::from(app),
        );
    }
    Ok(())
}

pub fn clear(app: &str) -> Result<()> {
    let notifier = notifier(app)?;
    for toast in notifier.GetScheduledToastNotifications()? {
        notifier.RemoveFromSchedule(&toast)?;
    }
    // The same: an error is an empty list.
    let _ = ToastNotificationManager::History()?.ClearWithId(&HSTRING::from(app));
    Ok(())
}

/// The page of Windows' settings that lists every app's notifications.
pub fn open_settings() -> Result<()> {
    Launcher::LaunchUriAsync(&Uri::CreateUri(h!("ms-settings:notifications"))?)?;
    Ok(())
}

#[cfg(test)]
mod tests;

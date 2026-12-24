//! So that the project still compiles on a developer's Mac or Linux. There are no reminders there.

use crate::{Kept, Mark, Reminder};

pub type Result<T> = std::result::Result<T, &'static str>;

pub fn claim(_app: &str) -> Result<()> {
    Ok(())
}

pub fn allowed(_app: &str) -> Result<bool> {
    Ok(false)
}

pub fn kept(_app: &str) -> Result<Kept> {
    Ok(Kept::default())
}

pub fn set(_app: &str, _scheme: &str, _reminders: &[Reminder]) -> Result<()> {
    Err("Only on Windows")
}

pub fn remove(_app: &str, _marks: &[Mark]) -> Result<()> {
    Ok(())
}

pub fn clear(_app: &str) -> Result<()> {
    Ok(())
}

pub fn open_settings() -> Result<()> {
    Err("Only on Windows")
}

//! Reminders that Windows keeps, and shows also while Goalwren is closed.
//!
//! Apart from Tauri, so that its tests run anywhere, and the ones that need Windows without a window.

mod address;
mod toast;

#[cfg(windows)]
mod on_windows;
#[cfg(windows)]
pub use on_windows::*;
#[cfg(not(windows))]
mod elsewhere;
#[cfg(not(windows))]
pub use elsewhere::*;

pub use address::{Action, Tap, is_key, read};
pub use toast::{Buttons, Reminder};

use serde::{Deserialize, Serialize};

/// One reminder that Windows has, set or shown. The key is made anew each time one is set.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct Mark {
    pub id: u32,
    pub key: String,
}

#[derive(Debug, Default, Serialize)]
pub struct Kept {
    /// Still to come.
    pub set: Vec<Mark>,
    /// On the screen or in the notification centre.
    pub shown: Vec<Mark>,
}

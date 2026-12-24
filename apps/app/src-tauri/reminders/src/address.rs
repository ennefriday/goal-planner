//! What a click on a reminder says: `goalwren://reminder/done/<key>`.
//!
//! Any website or program can open such an address too. So it carries nothing but a key that only Windows and this
//! computer's copy of the app know, and the app does nothing with a key it hasn't made itself.

use serde::Serialize;

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Action {
    Open,
    Done,
    Snooze,
}

const ACTIONS: [(&str, Action); 3] = [
    ("open", Action::Open),
    ("done", Action::Done),
    ("snooze", Action::Snooze),
];

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct Tap {
    pub action: Action,
    pub key: String,
}

const KEY_LENGTH: usize = 32;

/// Random, in small hexadecimal letters. The page makes it.
pub fn is_key(text: &str) -> bool {
    text.len() == KEY_LENGTH && text.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
}

pub(crate) fn write(scheme: &str, action: Action, key: &str) -> String {
    let name = ACTIONS
        .iter()
        .find(|(_, each)| *each == action)
        .map_or("open", |(name, _)| name);
    format!("{scheme}://reminder/{name}/{key}")
}

/// Exactly what `write` makes, and nothing else.
pub fn read(scheme: &str, text: &str) -> Option<Tap> {
    let path = text.strip_prefix(scheme)?.strip_prefix("://reminder/")?;
    let (name, key) = path.split_once('/')?;
    let (_, action) = ACTIONS.iter().find(|(each, _)| *each == name)?;
    is_key(key).then(|| Tap {
        action: *action,
        key: key.into(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const KEY: &str = "0123456789abcdef0123456789abcdef";

    #[test]
    fn reads_what_it_writes() {
        for (_, action) in ACTIONS {
            let tap = read("goalwren", &write("goalwren", action, KEY));
            assert_eq!(
                tap,
                Some(Tap {
                    action,
                    key: KEY.into()
                })
            );
        }
    }

    #[test]
    fn refuses_everything_else() {
        for text in [
            "",
            "goalwren",
            "goalwren:",
            "goalwren://",
            "goalwren://reminder",
            "goalwren://reminder/done",
            "goalwren://reminder/done/",
            "goalwren://reminder/done/123",
            "goalwren://reminder/delete/0123456789abcdef0123456789abcdef",
            "goalwren://reminder/done/0123456789ABCDEF0123456789ABCDEF",
            "goalwren://reminder/done/0123456789abcdef0123456789abcdef/",
            "goalwren://reminder/done/0123456789abcdef0123456789abcdef?x=1",
            "goalwren://reminder/done/../0123456789abcdef0123456789abc",
            "goalwren://goal/done/0123456789abcdef0123456789abcdef",
            "goalwren-dev://reminder/done/0123456789abcdef0123456789abcdef",
            "https://reminder/done/0123456789abcdef0123456789abcdef",
            " goalwren://reminder/done/0123456789abcdef0123456789abcdef",
            "goalwren://reminder/done/éééééééééééééééé",
            "--goalwren://reminder/done/0123456789abcdef0123456789abcdef",
        ] {
            assert_eq!(read("goalwren", text), None, "{text}");
        }
    }

    #[test]
    fn the_test_app_and_the_real_one_do_not_hear_each_other() {
        assert_eq!(
            read("goalwren-dev", &write("goalwren", Action::Done, KEY)),
            None
        );
    }
}

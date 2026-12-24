use serde::Deserialize;

use crate::address::{Action, is_key, write};

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Buttons {
    /// Done and Snooze.
    One,
    /// Snooze only: it stands for several things, or opens a screen.
    Several,
    None,
}

#[derive(Clone, Debug, Deserialize)]
pub struct Reminder {
    pub id: u32,
    pub key: String,
    pub title: String,
    pub body: String,
    /// Milliseconds since 1970.
    pub at: i64,
    pub buttons: Buttons,
    /// What the button is called, such as "Snooze 10 min".
    pub snooze: String,
}

/// Windows refuses a notification over 5 KB. It shows two lines of the first and four of the second.
const TITLE: usize = 150;
const BODY: usize = 500;

impl Reminder {
    /// The key goes into an address and into the notification, so it is never anything else.
    pub fn is_valid(&self) -> bool {
        is_key(&self.key)
    }

    /// In Windows' own words for a notification. A click or a button opens an address, which also starts a closed app.
    pub fn to_xml(&self, scheme: &str) -> String {
        let address = |action| write(scheme, action, &self.key);
        let button = |label: &str, action| {
            format!(
                r#"<action content="{}" activationType="protocol" arguments="{}"/>"#,
                escape(label),
                address(action)
            )
        };
        let snooze = || button(&self.snooze, Action::Snooze);
        let actions = match self.buttons {
            Buttons::One => button("Done", Action::Done) + &snooze(),
            Buttons::Several => snooze(),
            Buttons::None => String::new(),
        };
        format!(
            r#"<toast activationType="protocol" launch="{}"><visual><binding template="ToastGeneric"><text>{}</text><text>{}</text></binding></visual><actions>{actions}</actions></toast>"#,
            address(Action::Open),
            escape(&shorten(&self.title, TITLE)),
            escape(&shorten(&self.body, BODY)),
        )
    }
}

fn shorten(text: &str, most: usize) -> String {
    if text.chars().count() <= most {
        return text.into();
    }
    text.chars().take(most - 1).chain(['…']).collect()
}

/// Names are the user's own. What XML doesn't allow would lose the whole notification.
fn escape(text: &str) -> String {
    let mut safe = String::with_capacity(text.len());
    for letter in text.chars() {
        match letter {
            '&' => safe.push_str("&amp;"),
            '<' => safe.push_str("&lt;"),
            '>' => safe.push_str("&gt;"),
            '"' => safe.push_str("&quot;"),
            '\'' => safe.push_str("&apos;"),
            '\u{fffe}' | '\u{ffff}' => {}
            _ if letter.is_control() => safe.push(' '),
            _ => safe.push(letter),
        }
    }
    safe
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    pub fn reminder(id: u32, buttons: Buttons) -> Reminder {
        Reminder {
            id,
            key: format!("{id:032x}"),
            title: "Pray".into(),
            body: "It’s time.".into(),
            at: 0,
            buttons,
            snooze: "Snooze 10 min".into(),
        }
    }

    #[test]
    fn a_click_and_each_button_open_an_address() {
        assert_eq!(
            reminder(7, Buttons::One).to_xml("goalwren"),
            concat!(
                r#"<toast activationType="protocol" launch="goalwren://reminder/open/00000000000000000000000000000007">"#,
                r#"<visual><binding template="ToastGeneric"><text>Pray</text><text>It’s time.</text></binding></visual>"#,
                r#"<actions><action content="Done" activationType="protocol" arguments="goalwren://reminder/done/00000000000000000000000000000007"/>"#,
                r#"<action content="Snooze 10 min" activationType="protocol" arguments="goalwren://reminder/snooze/00000000000000000000000000000007"/></actions></toast>"#,
            )
        );
    }

    #[test]
    fn what_stands_for_several_has_no_done() {
        let several = reminder(7, Buttons::Several).to_xml("goalwren");
        assert!(several.contains("/snooze/") && !several.contains("/done/"));
        assert!(
            reminder(7, Buttons::None)
                .to_xml("goalwren")
                .contains("<actions></actions>")
        );
    }

    #[test]
    fn a_name_cannot_break_out_of_its_place() {
        let mut one = reminder(7, Buttons::One);
        one.title = "</text><action arguments=\"x\"/> & 'Ada'\u{0}\n".into();
        assert!(one.to_xml("goalwren").contains(
            "<text>&lt;/text&gt;&lt;action arguments=&quot;x&quot;/&gt; &amp; &apos;Ada&apos;  </text>"
        ));
    }

    #[test]
    fn stays_under_what_windows_takes() {
        let mut one = reminder(7, Buttons::One);
        one.title = "👩‍👩‍👧".repeat(500);
        one.body = "&".repeat(5000);
        let xml = one.to_xml("goalwren-dev");
        assert!(xml.len() < 5 * 1024, "{}", xml.len());
        assert!(xml.contains('…'));
    }

    #[test]
    fn a_key_is_never_anything_else() {
        let mut one = reminder(7, Buttons::One);
        assert!(one.is_valid());
        one.key = "\"/><x".into();
        assert!(!one.is_valid());
    }
}

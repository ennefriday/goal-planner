//! Where this part of the app broke, for the question at the next start. Only the place in the code is kept: what a panic
//! says could quote something.

use std::{fs, panic, path::PathBuf};

use serde::Serialize;
use tauri::{AppHandle, Manager, command};

#[derive(Debug, PartialEq, Serialize)]
pub struct Place {
    file: String,
    line: u32,
    column: u32,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Panic {
    r#type: &'static str,
    places: [Place; 1],
}

fn note(app: &AppHandle) -> tauri::Result<PathBuf> {
    Ok(app.path().app_local_data_dir()?.join("crash.txt"))
}

/// A panic in any thread ends the whole app (`panic = "abort"`), but this still runs before.
pub fn watch(app: &AppHandle) -> tauri::Result<()> {
    let note = note(app)?;
    if let Some(folder) = note.parent() {
        fs::create_dir_all(folder)?;
    }
    keep_in(note);
    Ok(())
}

fn keep_in(note: PathBuf) {
    let before = panic::take_hook();
    panic::set_hook(Box::new(move |info| {
        if let Some(place) = info.location() {
            _ = fs::write(&note, write(place.file(), place.line(), place.column()));
        }
        before(info);
    }));
}

/// The last panic, once.
#[command]
pub fn crash_take(app: AppHandle) -> Option<Panic> {
    let note = note(&app).ok()?;
    let text = fs::read_to_string(&note).ok()?;
    _ = fs::remove_file(&note);
    read(&text)
}

fn write(file: &str, line: u32, column: u32) -> String {
    format!("{file}\n{line}\n{column}")
}

fn read(text: &str) -> Option<Panic> {
    let mut lines = text.lines();
    let place = Place {
        file: lines.next()?.into(),
        line: lines.next()?.parse().ok()?,
        column: lines.next()?.parse().ok()?,
    };
    Some(Panic {
        r#type: "panic",
        places: [place],
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_note_is_read_as_it_was_written() {
        let read = read(&write("src\\updates.rs", 40, 9)).unwrap();
        assert_eq!(
            serde_json::to_string(&read).unwrap(),
            r#"{"type":"panic","places":[{"file":"src\\updates.rs","line":40,"column":9}]}"#
        );
    }

    #[test]
    fn a_panic_leaves_its_place_and_none_of_its_words() {
        let note = std::env::temp_dir().join(format!("goalwren-crash-{}.txt", std::process::id()));
        keep_in(note.clone());
        _ = std::thread::spawn(|| panic!("Mama")).join();
        _ = panic::take_hook();
        let text = fs::read_to_string(&note).unwrap();
        fs::remove_file(&note).unwrap();
        assert!(!text.contains("Mama"));
        assert!(read(&text).unwrap().places[0].file.ends_with("crash.rs"));
    }

    #[test]
    fn a_note_that_was_cut_short_is_none() {
        for text in ["", "src/updates.rs", "src/updates.rs\n40", "a\nb\nc"] {
            assert_eq!(read(text), None);
        }
    }
}

// Stops a console window from opening beside the app in Windows release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod crash;
mod reminders;
mod updates;

use std::sync::atomic::{AtomicBool, Ordering::Relaxed};

use reminders::Taps;
use tauri::{AppHandle, Manager, RunEvent, WindowEvent, webview::PageLoadEvent};
use tauri_plugin_window_state::StateFlags;
use updates::Ready;

/// What the window has again at the next start. Where it was is left out if that screen is gone.
const WINDOW_KEEPS: StateFlags = StateFlags::SIZE
    .union(StateFlags::POSITION)
    .union(StateFlags::MAXIMIZED);

fn main() {
    // A shutdown of the computer also ends the app, and is no moment for an installer.
    let closed_by_user = AtomicBool::new(false);
    tauri::Builder::default()
        // Has to be the first one: a second start ends here, after it has handed over what it was started with.
        .plugin(tauri_plugin_single_instance::init(
            |app, started_with, _| {
                reminders::hear(app, &app.state::<Taps>(), &started_with);
                show(app);
            },
        ))
        .plugin(
            tauri_plugin_window_state::Builder::new()
                .with_state_flags(WINDOW_KEEPS)
                .build(),
        )
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(Taps::default())
        .manage(Ready::default())
        .setup(|app| {
            if let Err(error) = crash::watch(app.handle()) {
                eprintln!("Crashes: {error}");
            }
            if let Err(error) = reminders::start(app.handle()) {
                eprintln!("Reminders: {error}");
            }
            let started_with: Vec<String> = std::env::args_os()
                .map(|each| each.to_string_lossy().into_owned())
                .collect();
            reminders::hear(app.handle(), &app.state::<Taps>(), &started_with);
            Ok(())
        })
        // The window stays hidden until the page is drawn in its own theme, so it doesn't flash white.
        .on_page_load(|webview, page| {
            if page.event() == PageLoadEvent::Finished {
                _ = webview.window().show();
            }
        })
        .invoke_handler(tauri::generate_handler![
            crash::crash_take,
            reminders::reminders_allowed,
            reminders::reminders_kept,
            reminders::reminders_change,
            reminders::reminders_clear,
            reminders::reminders_follow,
            reminders::reminders_settings,
            updates::update_look,
            updates::update_restart,
        ])
        .build(tauri::generate_context!())
        .expect("Goalwren could not start")
        .run(move |app, event| match event {
            RunEvent::WindowEvent {
                event: WindowEvent::CloseRequested { .. },
                ..
            } => closed_by_user.store(true, Relaxed),
            RunEvent::Exit if closed_by_user.load(Relaxed) => {
                updates::finish(&app.state::<Ready>());
            }
            _ => {}
        });
}

fn show(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        _ = window.unminimize();
        _ = window.show();
        _ = window.set_focus();
    }
}

/// Everything the window may ask for. Each also has to be allowed by name in capabilities/main.json.
const COMMANDS: &[&str] = &[
    "crash_take",
    "reminders_allowed",
    "reminders_kept",
    "reminders_change",
    "reminders_clear",
    "reminders_follow",
    "reminders_settings",
    "update_look",
    "update_restart",
];

fn main() {
    let commands = tauri_build::AppManifest::new().commands(COMMANDS);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(commands))
        .expect("the app's settings don't fit together");
}

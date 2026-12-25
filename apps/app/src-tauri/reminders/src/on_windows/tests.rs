//! These really ask Windows. GitHub runs them on its Windows machine.

use std::{
    process::Command,
    thread::sleep,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use windows::{
    Foundation::TypedEventHandler,
    UI::Notifications::{ToastDismissedEventArgs, ToastFailedEventArgs, ToastNotification},
    Win32::UI::Shell::SHQueryUserNotificationState,
    core::Ref,
};

use super::*;
use crate::{Buttons, toast::tests::reminder};

const SCHEME: &str = "goalwren-dev";

fn in_seconds(seconds: u64, id: u32) -> Reminder {
    let at = SystemTime::now() + Duration::from_secs(seconds);
    let at = at.duration_since(UNIX_EPOCH).unwrap().as_millis() as i64;
    Reminder {
        at,
        ..reminder(id, Buttons::One)
    }
}

fn mark_of(reminder: &Reminder) -> Mark {
    Mark {
        id: reminder.id,
        key: reminder.key.clone(),
    }
}

fn ids(marks: Vec<Mark>) -> Vec<u32> {
    let mut ids: Vec<_> = marks.into_iter().map(|mark| mark.id).collect();
    ids.sort_unstable();
    ids
}

/// Makes an id known without an installed app.
fn register(app: &str, values: &[(&str, &str)]) {
    let key = format!(r"HKCU\Software\Classes\AppUserModelId\{app}");
    for (name, value) in values {
        let known = Command::new("reg")
            .args(["add", &key, "/v", name, "/d", value, "/f"])
            .status();
        assert!(known.unwrap().success());
    }
}

/// An id of its own, made known in the registry, because there is no installed app with a shortcut yet.
#[test]
fn windows_keeps_lists_and_forgets() {
    const APP: &str = "app.goalwren.test";
    register(APP, &[("DisplayName", "Goalwren test")]);

    clear(APP).expect("clear");
    println!("allowed: {:?}", allowed(APP));
    let [first, second, third] =
        [(60, 1), (3600, 2), (7 * 86_400, 3)].map(|(s, id)| in_seconds(s, id));
    let mut over = in_seconds(0, 4);
    over.at -= 60_000;
    set(APP, SCHEME, &[first.clone(), second.clone(), third, over]).expect("set");
    let set_now = kept(APP).expect("kept").set;
    assert!(set_now.contains(&mark_of(&first)));
    assert_eq!(ids(set_now), [1, 2, 3]);

    // The same number with another key is another reminder, so a changed one can come before the old one goes.
    let mut changed = in_seconds(1800, 2);
    changed.key = "f".repeat(32);
    set(APP, SCHEME, &[changed.clone()]).expect("set again");
    remove(APP, &[mark_of(&second)]).expect("remove");
    let left = kept(APP).expect("kept").set;
    assert!(left.contains(&mark_of(&changed)) && !left.contains(&mark_of(&second)));
    assert_eq!(ids(left), [1, 2, 3]);

    clear(APP).expect("clear");
    assert_eq!(ids(kept(APP).expect("kept").set), []);
}

#[test]
fn takes_as_many_as_a_week_can_hold() {
    const APP: &str = "app.goalwren.test.many";
    let many: Vec<_> = (0..250).map(|id| in_seconds(3600, id + 1)).collect();
    clear(APP).expect("clear");
    let started = Instant::now();
    set(APP, SCHEME, &many).expect("set");
    let count = kept(APP).expect("kept").set.len();
    println!("250 set and listed in {:?}", started.elapsed());
    clear(APP).expect("clear");
    assert_eq!(count, 250);
}

/// Shows one now, without a schedule, and prints what Windows says became of it.
fn show_now(app: &'static str, id: u32) {
    let content = XmlDocument::new().unwrap();
    let xml = in_seconds(0, id).to_xml(SCHEME);
    content.LoadXml(&HSTRING::from(xml)).unwrap();
    let toast = ToastNotification::CreateToastNotification(&content).unwrap();
    toast.SetTag(&HSTRING::from(id.to_string())).unwrap();
    toast
        .SetGroup(&HSTRING::from(format!("{id:032x}")))
        .unwrap();
    toast
        .Failed(&TypedEventHandler::new(
            move |_, event: Ref<ToastFailedEventArgs>| {
                println!(
                    "  {app}: showing {id} failed, {:?}",
                    event.ok()?.ErrorCode()
                );
                Ok(())
            },
        ))
        .unwrap();
    toast
        .Dismissed(&TypedEventHandler::new(
            move |_, event: Ref<ToastDismissedEventArgs>| {
                // 0 the user closed it, 1 the app hid it, 2 its time was up: then it was really on the screen.
                println!("  {app}: {id} left the screen, {:?}", event.ok()?.Reason());
                Ok(())
            },
        ))
        .unwrap();
    let shown = notifier(app).and_then(|notifier| notifier.Show(&toast));
    println!("  {app}: showing {id} now, {shown:?}");
    // Its events come only as long as it exists.
    std::mem::forget(toast);
}

struct State {
    set: Vec<u32>,
    shown: Vec<u32>,
}

/// Prints every change in what Windows has of these apps, with its moment, until `is_done` or the time is up.
fn watch(apps: &[&str], seconds: u64, is_done: impl Fn(&[State]) -> bool) -> Vec<State> {
    let started = Instant::now();
    let mut before = vec![String::new(); apps.len()];
    loop {
        let mut states = Vec::new();
        for (app, before) in apps.iter().zip(&mut before) {
            let set = kept(app).map(|kept| ids(kept.set));
            let history = shown(app).map(ids);
            let now = format!("set {set:?}, history {history:?}");
            if now != *before {
                println!("  {app}: after {:?} {now}", started.elapsed());
                *before = now;
            }
            states.push(State {
                set: set.unwrap_or_default(),
                shown: history.unwrap_or_default(),
            });
        }
        if is_done(&states) || started.elapsed() > Duration::from_secs(seconds) {
            return states;
        }
        sleep(Duration::from_millis(500));
    }
}

/// The proof that everything stands on: the installed test app isn't running, and its reminder comes and stays.
///
/// 21 is the control. It is shown at once, without a schedule. If that doesn't come either, look at the machine.
#[test]
#[ignore = "needs the test app installed, and not running"]
fn an_installed_app_reminds_while_it_is_closed() {
    const APP: &str = "app.goalwren.desktop.dev";
    let running = Command::new("tasklist").output().unwrap();
    let running = String::from_utf8_lossy(&running.stdout).to_lowercase();
    assert!(!running.contains("goalwren-dev.exe"), "the app is running");

    clear(APP).expect("clear");
    println!("  allowed: {:?}", allowed(APP));
    // 5 means that notifications are welcome. 1 is a locked screen, 2 and 3 something in full screen, 6 quiet time.
    println!("  the user: {:?}", unsafe {
        SHQueryUserNotificationState()
    });
    show_now(APP, 21);
    let soon = in_seconds(20, 11);
    set(APP, SCHEME, std::slice::from_ref(&soon)).expect("set");
    assert_eq!(ids(kept(APP).expect("kept").set), [11]);

    let came = |states: &[State]| states[0].shown.contains(&11);
    let states = watch(&[APP], 120, came);
    let [control, reminder] = [21, 11].map(|id| states[0].shown.contains(&id));
    let left_the_schedule = states[0].set.is_empty();
    // The banner goes after a few seconds. What is still here then is in the notification centre.
    let stayed = watch(&[APP], 30, |_| false)[0].shown.contains(&11);
    println!(
        "  RESULT control in history: {control}, left the schedule: {left_the_schedule}, \
         reminder in history: {reminder}, and 30 seconds later: {stayed}"
    );
    assert!(
        left_the_schedule,
        "its time came, and it is still only planned"
    );
    assert!(reminder, "it left the schedule, and is not in the history");
    assert!(stayed, "it went away with its banner");

    remove(APP, &[mark_of(&soon)]).expect("remove");
    sleep(Duration::from_secs(1));
    let left = ids(shown(APP).expect("history"));
    assert!(
        !left.contains(&11),
        "it is still in the notification centre"
    );
    clear(APP).expect("clear");
    sleep(Duration::from_secs(1));
    assert_eq!(ids(shown(APP).expect("history")), []);
}

/// Checks nothing. It prints what this Windows does for ids that are only in the registry, one of them with a toast
/// activator, so that a failure of the proof above can be told from a machine that shows nothing to anyone.
#[test]
#[ignore = "only prints, for reading beside the proof"]
fn report_on_ids_without_an_app() {
    const PLAIN: &str = "app.goalwren.test.plain";
    const STUB: &str = "app.goalwren.test.stub";
    const ACTIVATOR: &str = "{b0a3c5b2-6a55-4a0e-9d3c-0d6c1f0f7a11}";
    register(PLAIN, &[("DisplayName", "Without activator")]);
    register(
        STUB,
        &[
            ("DisplayName", "With activator"),
            ("CustomActivator", ACTIVATOR),
        ],
    );
    for app in [PLAIN, STUB] {
        println!(
            "  {app}: clearing {:?}, allowed {:?}",
            clear(app),
            allowed(app)
        );
        show_now(app, 21);
        println!(
            "  {app}: setting 11, {:?}",
            set(app, SCHEME, &[in_seconds(15, 11)])
        );
    }
    watch(&[PLAIN, STUB], 45, |_| false);
    for app in [PLAIN, STUB] {
        println!("  {app}: clearing {:?}", clear(app));
        let key = format!(r"HKCU\Software\Classes\AppUserModelId\{app}");
        _ = Command::new("reg").args(["delete", &key, "/f"]).status();
    }
}

/// For after the uninstaller. Checks nothing.
#[test]
#[ignore = "only prints, after uninstalling"]
fn report_after_uninstalling() {
    const APP: &str = "app.goalwren.desktop.dev";
    println!(
        "  {APP}: {:?}, history {:?}",
        kept(APP),
        shown(APP).map(ids)
    );
}

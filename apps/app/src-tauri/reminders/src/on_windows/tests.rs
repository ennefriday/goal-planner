//! These really ask Windows. GitHub runs them on its Windows machine.

use std::{
    process::Command,
    thread::sleep,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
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

/// An id of its own, made known in the registry, because there is no installed app with a shortcut yet.
#[test]
fn windows_keeps_lists_and_forgets() {
    const APP: &str = "app.goalwren.test";
    let known = Command::new("reg")
        .args([
            "add",
            r"HKCU\Software\Classes\AppUserModelId\app.goalwren.test",
            "/v",
            "DisplayName",
            "/d",
            "Goalwren test",
            "/f",
        ])
        .status()
        .unwrap();
    assert!(known.success());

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

/// The proof that everything stands on: the installed test app isn't running, and its reminder comes.
#[test]
#[ignore = "needs the test app installed, and not running"]
fn an_installed_app_reminds_while_it_is_closed() {
    const APP: &str = "app.goalwren.desktop.dev";
    let running = Command::new("tasklist").output().unwrap();
    let running = String::from_utf8_lossy(&running.stdout).to_lowercase();
    assert!(!running.contains("goalwren-dev.exe"), "the app is running");

    clear(APP).expect("clear");
    assert!(allowed(APP).expect("allowed"));
    let soon = in_seconds(5, 11);
    set(APP, SCHEME, std::slice::from_ref(&soon)).expect("set");
    assert_eq!(ids(kept(APP).expect("kept").set), [11]);

    let shown = || ids(kept(APP).expect("kept").shown);
    let started = Instant::now();
    while shown().is_empty() && started.elapsed() < Duration::from_secs(90) {
        sleep(Duration::from_secs(1));
    }
    println!("shown after {:?}", started.elapsed());
    assert_eq!(shown(), [11], "it never came");
    assert_eq!(ids(kept(APP).expect("kept").set), []);

    remove(APP, &[mark_of(&soon)]).expect("remove");
    sleep(Duration::from_secs(1));
    assert_eq!(shown(), [], "it is still in the notification centre");
}

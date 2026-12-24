# Screens

Every screen with its states. Status: Phases 1 and 2, being built. Later phases are added when they start.

## Rules for every screen

- **Loading:** pale blocks in the final layout. Local data opens fast, so most screens never show them.
- **Empty:** one line and one button.
- **Error:** what went wrong and one way forward. Being offline is not an error: everything still works.
- **Saving** is instant and silent. Deleting, archiving and ending show a message with Undo.
- The phone's back button closes a sheet first, then goes back.

## Phase 1: account and sync

| Screen | What is on it | Special states |
|---|---|---|
| Welcome | The name, one line, "Continue with Google" once Google is set up, "Use email" | No internet: says signing in needs a connection |
| Email | One form: email and password, "Sign in" or "Create account" | Wrong email or password, weak or leaked password, too many tries. Each has its own message by the field. It never says that an email is already used |
| Check your email | Type the code from the email. "Send again" after 60 seconds, "Use another email". Says that an address with an account gets no code | Wrong or expired code: says so and offers a new one. Closing the app keeps this step for an hour |
| Reset password | Email, then the code and a new password | Never says whether an email has an account |
| Getting your things | Shown once on a new device: a real progress bar. Opens Today as soon as Today is ready | Connection lost: waits and goes on by itself |
| Sign in again | A notice under the title, then the password for the same account | The app keeps working meanwhile |
| Settings: account | Email, last sync, changes waiting, "Sync now", "Sign out" | Unsent changes: warns before signing out. A change that can't sync: Retry or Discard |
| Settings: trash | Deleted items with days left, Restore | Empty: "Nothing in the trash." |

A small mark under the title shows Offline, Syncing or Not syncing. It moves nothing. Nothing shows when all is well.

## Phase 2: habits and Today

### Today

- Title "Today", then "2 of 6 done". Arrows go back to yesterday and the day before, for late ticks.
- One list in time order. Habits without a time come last. Done tiles stay where they are, so nothing jumps.
- **Tap** ticks, tap again unticks. **Press and hold** opens the habit.
- **Amount habits** show "3 of 8 glasses". A tap adds one, and the tile fills at the target. Hold to type a number.
- Tiles, or rows when there are more than eight. The user can choose.
- With a mouse or keyboard, a small button on each tile does what press and hold does. Right-click works too.
- **Paused habits** are not shown here. They are on the Habits screen.

| State | What shows |
|---|---|
| No habits yet | "Start with one small habit." and "Add a habit" |
| Nothing scheduled today | "Nothing planned today." |
| All done | The title says "All done today", and the screen is full of colour |
| Two days ago or yesterday | The title is that day. Older days can't be opened here |

### Add or edit a habit

One sheet. Only the name is needed. Everything else is closed until opened:

1. **Name**
2. **How often:** every day (default), chosen days, times a week, times a month, every few days
3. **Time:** none (default), or one or more times. Each asks to allow reminders the first time only
4. **Goal amount:** off (default), or a number and unit
5. **Life area:** Others by default, or a new one with a name and colour. From Phase 3 it can link to a goal instead, and suggests one

Closing with unsaved changes asks first. Changing the schedule says when it starts: today, or tomorrow if
today is already ticked.

### Habits

- All active habits with the last seven days as small squares, and the current streak.
- Filters: Active, Paused, Ended, Archived.
- The user's own order, changed with up and down buttons.
- On a wide window an open habit sits beside the list.
- Empty: "Start with one small habit."

### One habit

- Name, area, schedule in words ("Every Mon, Wed and Fri at 6:00 am").
- Current streak, best streak, consistency over 30 days.
- A month of squares, with arrows to older months. Today and the two days before can be tapped.
- Edit, Pause, Resume, End, Archive, Delete. Archive is offered before Delete.
- **Pause:** until a date, or until resumed.

### Settings: reminders

- One switch for all, one time for habits without their own time, how many follow-ups (0, 1 or 2).
- The phone's permission state, and what to do when it is blocked. The test reminder stays here.

## Not in these phases

Goals, plans and tasks (Phase 3), check-ins, journal and routines (Phase 4), onboarding (Phase 5).

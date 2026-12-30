# Sync

Goals: no lost work, no duplicates, and the same result on every device.

## Saving

1. The user taps. In one step the device saves the change and adds it to an **outbox**.
2. The screen updates at once. It never waits for the network.

An outbox entry holds: change id, table, row id, only the fields that changed, and the edit time.

## Sending

- Runs shortly after a change, when the connection returns, when the app opens, and every few minutes while open.
- Sends the outbox in order, in batches, to `apply_changes`. Entries are removed only after the server confirms.
- On failure it waits longer each time: 2s, 5s, 15s, 60s, then every 5 minutes.
- If one change is rejected, it is set aside and reported, so it can't block the rest. The user sees
  "1 change couldn't sync" with Retry and Discard.
- Discarding puts the row back to the server's copy, with any other edits that still wait. A row the server
  never got is removed, with everything that waits for it.

**A full account** (`packages/data/src/sync/room.ts`). The server refuses each change that adds something, with
`account_full`. That is no problem to decide about, so it isn't listed as one: the changes wait on the device, and
everything else still syncs. They go by themselves once there is more room than when they were refused. The device asks how
much room there is once an hour, and at every sync from 80% on. An older app shows them as changes that couldn't sync, with
Retry and Discard.

## Receiving

- Every accepted change gets the user's next number, `rev`. Numbers are given out one at a time per user,
  so a device can't miss one that finished late.
- The device asks for everything after the last number it has, page by page, and saves each page and its
  number together.
- Realtime only says "new changes". Without it, the regular check still catches up.
- Rows with unsent edits on this device keep those fields until they are sent.

## Conflicts

**Most data: the latest edit wins, field by field.** Rename a task on the phone and change its date on
Windows, and both edits survive. If both change the name, the later one stays.

**Journal text: keep both.** If an entry's text changed in two places since they last matched, the later
version stays as the entry and the other becomes a second entry marked "Other version". The user can keep
both or remove one. A change to only the mood or tags doesn't create a copy.

While someone types, each save builds on the last one, so one sitting makes at most one other version, also when both
devices keep writing. An open entry takes over the text of another device only when nothing was typed since it was
last saved and for a few seconds. Otherwise the user's own words stay in front of them, and both are kept.

**Deleted on one device, edited on another:** the later action wins. An edit made after the delete
restores the item. After it is purged, edits are ignored.

**Amounts:** the latest total wins. Two devices adding water offline at the same time can lose one addition.
This is rare, and the user can correct it.

## Wrong clocks

A device compares its clock with the server at each sync and corrects its edit times. The server never
accepts an edit time in the future: it uses its own time instead.

## No duplicates

- IDs are made on the device, so sending twice updates the same row.
- Daily rows build their ID from the item and the day.
- A journal "other version" builds its ID from the change id, so a repeat makes no second copy.

## Accounts and devices

- Each account has its own local database. Switching accounts never mixes data.
- Signing out with unsent changes warns first, offers "Sync now", then clears local data.
- A new device downloads everything once, showing real progress. Today loads first.
- A device away for over 180 days downloads again from the start, after sending its own changes.

**Emptying the trash** needs a connection: it syncs, purges on the server, and downloads the markers.

## After a restore

A server that was put back from a backup is older than the devices. What they had sent since then is only on them.

- The restore writes two things into `user_sync`: when it was (added to `restores`), and the last change number the backup has
  (`restored_rev`). A device compares the last restore with what it knows, before it sends anything and with every answer.
- When it is new, the device puts **every row that changed after `restored_rev`** at the front of its outbox, also rows that
  other devices had written. What still waited comes after them. Then it downloads everything again.
- **Each field goes with the time it was really edited**, so the usual rules decide between devices that knew different
  things, and an edit that was never sent isn't beaten by an older one. The device keeps these times in `field_times`, for
  the rows where `updated_at` alone doesn't say it.
- **Deletions stay.** What was in the trash goes there again. What was gone for good goes into the trash if the backup still
  has it, for a week or more. If the server doesn't know it at all, it gets the empty marker, so no other device brings it back.
- **Journal text.** What the old server had was one line of versions, so the latest one takes its place, without an "Other
  version". Text that was written since then, never sent, or known only to another restored server follows the usual rule, and
  both are kept. A text whose fate the
  device hadn't heard yet is sent exactly as the first time.
- Nothing is doubled: the ids are the same, and a second device that sends the same changes nothing.
- The device sends everything it has when the number says nothing: the server is behind without saying since when, because
  somebody restored it in another way, or it was put back to before a restore that this device has already been through.
- An older version of the app still does what it did before: it sends its outbox and downloads again. What it alone knows
  comes back once it is updated.

An account made after the backup is unknown to the server. Its device can't sign in again, and keeps what it has.

## What the user sees

Nothing when all is well. A small mark shows "Offline", "Syncing" or "Not syncing",
once it has been true for a second, so short syncs show nothing. Settings shows the last sync time,
the number of waiting changes, and Sync now.

## Tests that must pass

1. Send the same batch twice: no change the second time.
2. Two offline devices edit different fields: both survive.
3. Two offline devices edit the same field: the later one wins on both.
4. Two offline devices edit one journal text: both versions exist, once.
5. Two offline devices tick the same habit and day: one log.
6. Connection drops halfway through sending or receiving: nothing lost or doubled.
7. One bad change: the others still sync.
8. A device with its clock a day ahead can't win every conflict.
9. Sign out, then in as someone else: no data crosses over.
10. The server is put back to an earlier state: every device ends up with everything any of them had
    (`packages/data/test-db/restore.db.ts`). It also happens at random moments in the long random test.

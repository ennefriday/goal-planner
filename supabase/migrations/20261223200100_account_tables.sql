-- Account: profile, notification settings and devices.
--
-- In all tables: own columns stay nullable, and a "<table>_required" check asks for the needed ones
-- until the row is purged, because purging clears the contents and leaves an empty marker.
-- There are no other rules between two fields (such as start before end): two devices can each make a
-- valid change offline whose merge breaks such a rule, and one of them would be refused. Where one is
-- needed (`depends`, and the single parent), apply_changes settles the fields together.

-- One per user. Its id is the user's id.
create table public.profiles (
  like private.synced_row including all,
  display_name text check (char_length(display_name) <= 80),
  theme text default 'system' check (theme in ('system', 'light', 'dark')),
  week_start smallint default 1 check (week_start between 1 and 7), -- 1 is Monday
  day_ends_at smallint default 0 check (day_ends_at between 0 and 300), -- minutes after midnight
  time_zone text check (time_zone ~ '^[A-Za-z0-9_+/-]{1,64}$'),
  onboarding_step text check (char_length(onboarding_step) <= 60),
  onboarding_done_at timestamptz,
  constraint profiles_one_per_user check (id = user_id),
  constraint profiles_required check (
    purged_at is not null
    or (theme is not null and week_start is not null and day_ends_at is not null))
);
select private.register_synced_table('profiles', can_delete => false);

-- One row per notification type. Quiet hours sit on the row of type 'all', the main switch.
create table public.notification_settings (
  like private.synced_row including all,
  type text check (type ~ '^[a-z][a-z0-9_]{0,59}$'),
  enabled boolean default true,
  "time" time,
  follow_ups smallint check (follow_ups between 0 and 10),
  channels text[] check (cardinality(channels) <= 10 and octet_length(channels::text) <= 400),
  quiet_from time,
  quiet_to time,
  constraint notification_settings_required check (
    purged_at is not null or (type is not null and enabled is not null)),
  constraint notification_settings_once unique (user_id, type)
);
select private.register_synced_table('notification_settings', fixed => '{type}');

create table public.devices (
  like private.synced_row including all,
  platform text check (platform in ('android', 'windows', 'web')),
  push_token text check (char_length(push_token) <= 4096),
  app_version text check (char_length(app_version) <= 40),
  last_seen_at timestamptz,
  constraint devices_required check (purged_at is not null or platform is not null)
);
select private.register_synced_table('devices');

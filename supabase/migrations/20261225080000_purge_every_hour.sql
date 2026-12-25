-- What was deleted more than 30 days ago goes for good. Until now nothing called `purge_trash`, so it only stayed hidden.
-- The database's own clock does it, so it needs no key and no other service. Each time it takes up to 100 accounts, and
-- once an hour is plenty: an account whose turn comes later loses nothing by it.

create extension if not exists pg_cron with schema pg_catalog;

-- The same name replaces the job, so this can never run twice side by side.
select cron.schedule('purge-trash', '17 * * * *', 'select public.purge_trash()');

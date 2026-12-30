-- Postgres keeps statistics about each column over everybody's rows: its commonest values and how they sort. Its guesses
-- show through the API (Prefer: count=planned), and Row Level Security doesn't limit them. With a changed app, someone
-- could find out that a certain text exists. So nothing is kept about what people wrote or chose.
-- Queries lose nothing by it: they search by user, id, change number and links.
-- A test makes sure that a new field gets the same.
do $$
declare
  t record;
begin
  for t in
    select f.table_name,
      -- "set statistics" only stops new ones. Giving a column the type it has throws away those that are there.
      string_agg(format('alter column %1$I type %2$s, alter column %1$I set statistics 0',
        f.column_name, format_type(a.atttypid, a.atttypmod)), ', ') as changes
    from private.synced_fields f
    join pg_attribute a on a.attrelid = format('public.%I', f.table_name)::regclass and a.attname = f.column_name
    where f.link_to is null
    group by f.table_name
  loop
    execute format('alter table public.%I %s', t.table_name, t.changes);
  end loop;
end $$;

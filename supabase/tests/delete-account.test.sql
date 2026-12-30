-- Deleting the account needs a sign-in of a moment ago, whatever the app says.
begin;
set local search_path = extensions, public;
select plan(22);

select tests.new_user(name) from unnest(array['a', 'b', 'c', 'd']) name;
select tests.login('a', '2 days');
select tests.push(tests.change('tasks', 'mine', '{"title": "Mine"}'));
select tests.logout();
create temp table before as select tests.fingerprint('a') as f;
grant select on before to public;

create function pg_temp.with_amr(amr jsonb) returns void language sql as $$
  select set_config('request.jwt.claims', (current_setting('request.jwt.claims')::jsonb - 'amr'
    || case when amr is null then '{}' else jsonb_build_object('amr', amr) end)::text, true)
$$;
create function pg_temp.seconds_ago(n int) returns jsonb language sql as $$
  select to_jsonb(floor(extract(epoch from clock_timestamp()))::bigint - n)
$$;
create function pg_temp.refused(name text) returns text language sql as $$
  select throws_ok('select public.delete_account()', '28000', 'sign_in_again', name)
$$;

-- An installed app from before this rule calls it just like this.
select tests.login('a', '2 days');
select pg_temp.refused('Signed in two days ago: refused, although the token is new');
select tests.login('a', '10 minutes 1 second');
select pg_temp.refused('Signed in more than ten minutes ago: refused');

-- Ways to get a fresh entry into the token without knowing the password or reading the email
select tests.login('a', method => m) from (select 'totp' m) x;
select pg_temp.refused('An authenticator that was added just now is no proof');
select tests.login('a', method => 'token_refresh');
select pg_temp.refused('Nor is a refreshed token');
select tests.login('a', method => 'anonymous');
select pg_temp.refused('Nor an anonymous sign-in');
select tests.login('a', method => 'something new');
select pg_temp.refused('Nor a method we don''t know');

-- Tokens that don't look as expected
select tests.login('a');
select pg_temp.with_amr(null);
select pg_temp.refused('No methods in the token');
select pg_temp.with_amr('[]');
select pg_temp.refused('An empty list');
select pg_temp.with_amr('["password"]');
select pg_temp.refused('A method without a time');
select pg_temp.with_amr('{"method": "password"}');
select pg_temp.refused('Not a list');
select pg_temp.with_amr('[{"method": "password", "timestamp": "soon"}]');
select pg_temp.refused('A time that is no number');
select pg_temp.with_amr(jsonb_build_array(
  jsonb_build_object('method', 'totp', 'timestamp', pg_temp.seconds_ago(5)),
  jsonb_build_object('method', 'password', 'timestamp', pg_temp.seconds_ago(3600))));
select pg_temp.refused('A fresh time never counts for another method');

select tests.logout();
select is(tests.fingerprint('a'), (select f from before), 'After all of that nothing is lost');

-- What does count
select tests.login('a', '9 minutes');
select lives_ok('select public.delete_account()', 'A password nine minutes ago');
select lives_ok('select public.delete_account()', 'Again, because the answer was lost');
select tests.login('a', '2 days');
select lives_ok('select public.delete_account()', 'Also much later: an account that is gone is gone');
select tests.logout();
select is((select count(*) from auth.users where id = tests.id('a')), 0::bigint, 'It is');
select tests.login('b', method => 'otp');
select lives_ok('select public.delete_account()', 'A code from an email');
select tests.login('c', method => 'oauth');
select lives_ok('select public.delete_account()', 'Google');
select tests.login('d', '1 day');
select pg_temp.with_amr(jsonb_build_array(
  jsonb_build_object('method', 'otp', 'timestamp', pg_temp.seconds_ago(86400)),
  jsonb_build_object('method', 'password', 'timestamp', pg_temp.seconds_ago(5))));
select lives_ok('select public.delete_account()', 'The newest one counts, wherever it stands');

select tests.become('authenticated');
select throws_ok('select public.delete_account()', '28000', 'not_signed_in', 'Nobody: not signed in');
select tests.logout();
select is((select count(*) from auth.users), 0::bigint, 'Everyone who asked is gone');

select * from finish();
rollback;

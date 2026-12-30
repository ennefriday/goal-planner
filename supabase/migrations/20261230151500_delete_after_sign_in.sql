-- Deleting an account needs a sign-in of a moment ago. The app asks for the password or a code first. This is the
-- check that also holds for a changed app, or for someone who only has an open phone in their hand.
--
-- What is trusted: `amr` in the access token. Supabase Auth signs the token, and writes there how this session was
-- signed in and when (https://supabase.com/docs/guides/auth/jwt-fields). A refresh makes a new token with a new `iat`
-- and leaves the times in `amr` as they were, so `iat` proves nothing.
--
-- Only methods that prove who it is count. Adding an authenticator app to an open session, for one, also gets a fresh
-- time in `amr`.
create function private.signed_in_just_now() returns boolean
language sql stable set search_path = ''
as $$
  select exists (
    select from jsonb_array_elements(case when jsonb_typeof(auth.jwt() -> 'amr') = 'array' then auth.jwt() -> 'amr'
      else '[]' end) used
    where used ->> 'method' in ('password', 'otp', 'recovery', 'magiclink', 'email/signup', 'oauth')
      and case when jsonb_typeof(used -> 'timestamp') = 'number' then
        to_timestamp((used ->> 'timestamp')::double precision) > clock_timestamp() - interval '10 minutes' end)
$$;
revoke all on function private.signed_in_just_now() from public, anon, authenticated, service_role;

-- As before, with that check. An app from before it shows "Something went wrong", and keeps everything it has.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  if not exists (select from auth.users where id = me) then
    return; -- done before, and the answer got lost
  end if;
  if not private.signed_in_just_now() then
    raise exception 'sign_in_again' using errcode = '28000';
  end if;
  perform from public.user_sync where user_id = me for update; -- let a running batch finish
  delete from auth.users where id = me;
end
$$;

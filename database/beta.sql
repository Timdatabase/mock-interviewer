-- Run once in a dedicated Signal project. Only the server may consume credits.
create schema if not exists signal_private;
create table if not exists signal_private.daily_usage (
  account_id uuid references auth.users(id) on delete cascade,
  day date,
  feature text,
  attempts integer not null check(attempts > 0),
  primary key (account_id, day, feature)
);
alter table signal_private.daily_usage enable row level security;
grant usage on schema signal_private to service_role;
grant select, insert, update on signal_private.daily_usage to service_role;

create or replace function public.consume_signal_attempt(account uuid, kind text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  allowance integer := case kind when 'voice' then 3 when 'assistant' then 30 when 'screen' then 10 else 0 end;
begin
  if allowance = 0 then return false; end if;
  insert into signal_private.daily_usage as u (account_id,day,feature,attempts)
  values (account,(now() at time zone 'UTC')::date,kind,1)
  on conflict (account_id,day,feature) do update set attempts=u.attempts+1
    where u.attempts < allowance;
  return found;
end;
$$;
revoke all on function public.consume_signal_attempt(uuid,text) from public, anon, authenticated;
grant execute on function public.consume_signal_attempt(uuid,text) to service_role;

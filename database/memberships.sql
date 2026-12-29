-- Apply after beta.sql. Only the server can enroll accounts or link billing.
create table if not exists public.signal_accounts (
  account_id uuid primary key references auth.users(id) on delete cascade,
  beta_since timestamptz,
  stripe_test_customer text unique
);
alter table public.signal_accounts enable row level security;
revoke all on public.signal_accounts from public, anon, authenticated;
grant select,insert,update on public.signal_accounts to service_role;

create or replace function public.join_signal_beta(account uuid, capacity integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if capacity is null or capacity not between 1 and 10000 then return false; end if;
  lock table public.signal_accounts in share row exclusive mode;
  if exists(select 1 from public.signal_accounts where account_id=account and beta_since is not null) then return true; end if;
  if (select count(*) from public.signal_accounts where beta_since is not null) >= capacity then return false; end if;
  insert into public.signal_accounts(account_id,beta_since) values(account,now())
    on conflict(account_id) do update set beta_since=now();
  return true;
end;
$$;
revoke all on function public.join_signal_beta(uuid,integer) from public,anon,authenticated;
grant execute on function public.join_signal_beta(uuid,integer) to service_role;

create or replace function public.consume_signal_pro_attempt(account uuid, kind text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare
  allowance integer := case kind when 'voice' then 5 when 'assistant' then 50 when 'screen' then 10 else 0 end;
begin
  if allowance=0 then return false; end if;
  insert into signal_private.daily_usage as u(account_id,day,feature,attempts)
  values(account,(now() at time zone 'UTC')::date,kind,1)
  on conflict(account_id,day,feature) do update set attempts=u.attempts+1
    where u.attempts < allowance;
  return found;
end;
$$;
revoke all on function public.consume_signal_pro_attempt(uuid,text) from public,anon,authenticated;
grant execute on function public.consume_signal_pro_attempt(uuid,text) to service_role;

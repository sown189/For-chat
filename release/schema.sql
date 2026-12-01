-- Apply ONLY to a dedicated Finessers Supabase project, not existing business databases.
create table if not exists public.finessers_customers (
 user_id uuid primary key references auth.users(id) on delete cascade,
 stripe_customer text not null unique check (stripe_customer like 'cus_%')
);
create table if not exists public.finessers_usage (
 bucket text primary key,
 used integer not null check (used >= 0)
);
create table if not exists public.finessers_stripe_events (
 event_id text primary key, event_type text not null, received_at timestamptz not null default now()
);
alter table public.finessers_customers enable row level security;
alter table public.finessers_usage enable row level security;
alter table public.finessers_stripe_events enable row level security;
revoke all on public.finessers_customers,public.finessers_usage,public.finessers_stripe_events from anon,authenticated,public;
grant select,insert,update on public.finessers_customers,public.finessers_usage,public.finessers_stripe_events to service_role;
-- Server-only invoker function; both counters are reserved atomically.
create or replace function public.finessers_reserve(p_user uuid) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare global_key text := 'day:' || to_char(now() at time zone 'UTC','YYYY-MM-DD');
 user_key text := 'month:' || p_user::text || ':' || to_char(now() at time zone 'UTC','YYYY-MM');
begin
 insert into public.finessers_usage(bucket,used) values (global_key,0),(user_key,0) on conflict do nothing;
 perform 1 from public.finessers_usage where bucket=global_key for update;
 perform 1 from public.finessers_usage where bucket=user_key for update;
 if (select used from public.finessers_usage where bucket=global_key)>=1000 or (select used from public.finessers_usage where bucket=user_key)>=200 then return false; end if;
 update public.finessers_usage set used=used+1 where bucket in (global_key,user_key);
 return true;
end $$;
revoke execute on function public.finessers_reserve(uuid) from public,anon,authenticated;
grant execute on function public.finessers_reserve(uuid) to service_role;

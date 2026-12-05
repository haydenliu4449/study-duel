-- Study Duel database. Paste the whole file into Supabase → SQL Editor → New query → Run.
-- Safe to re-run: it drops and recreates the views, functions and policies (not the data).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tables
create table if not exists public.profiles (
  id           uuid primary key references auth.users on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 30),
  created_at   timestamptz not null default now()
);
alter table public.profiles add column if not exists color text
  check (color ~ '^#[0-9a-fA-F]{6}$');

-- Every timer action is one row. Rows can be added, never changed or deleted.
create table if not exists public.events (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references auth.users on delete cascade,
  type      text not null check (type in (
              'phase_start','pause','resume','heartbeat',
              'checkin_prompt','checkin_ok','checkin_missed','end')),
  block_id  uuid,                 -- one focus block (25 min) or break
  phase     text check (phase in ('focus','short_break','long_break')),
  ref       uuid,                 -- checkin_ok / checkin_missed → its checkin_prompt
  label     text,
  data      jsonb not null default '{}'::jsonb,
  server_ts timestamptz not null default now()
);
create index if not exists events_user_ts on public.events (user_id, server_ts desc);
create index if not exists events_block on public.events (block_id);
create index if not exists events_ref on public.events (ref);

-- Offline buffer: the app stores events while offline and sends them later. Each event carries
-- data.queued_at (when it happened, in ms, on the server's clock as the app estimates it).
alter table public.events add column if not exists delayed boolean not null default false;
alter table public.events add column if not exists received_at timestamptz not null default now();

-- ---------------------------------------------------------------- server-side guards
-- 1. Time: an event is stamped with the server's clock when it arrives. An event that arrives
--    more than 30 s after it happened (sent from the offline buffer) keeps its own time, but only
--    up to 3 hours back, and is marked delayed = true, so both players can see it in History.
--    A heartbeat older than 3 hours is dropped.
-- 2. At most one heartbeat (= one credited minute) per person per 50 s, across all devices.
-- 3. The user is always the signed-in user.
create or replace function public.events_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  q timestamptz;
begin
  new.user_id := auth.uid();
  new.received_at := now();
  new.server_ts := now();
  new.delayed := false;
  begin
    q := to_timestamp((new.data->>'queued_at')::double precision / 1000.0);
  exception when others then
    q := null;
  end;
  if q is not null and q < now() - interval '30 seconds' then
    if q >= now() - interval '3 hours' then
      new.server_ts := q;
      new.delayed := true;
    elsif new.type = 'heartbeat' then
      return null;
    end if;
  end if;
  if new.type = 'heartbeat' and exists (
       select 1 from public.events e
       where e.user_id = new.user_id and e.type = 'heartbeat'
         and e.server_ts > new.server_ts - interval '50 seconds'
         and e.server_ts < new.server_ts + interval '50 seconds') then
    return null;  -- silently dropped: no extra credit
  end if;
  return new;
end $$;

drop trigger if exists events_guard on public.events;
create trigger events_guard before insert on public.events
  for each row execute function public.events_guard();

-- ---------------------------------------------------------------- table access
-- Newer Supabase projects grant nothing on new tables by default, so grant exactly what the app
-- uses. Row-level security below still limits every row; there is deliberately no update or
-- delete on events.
grant usage on schema public to authenticated;
revoke all on public.profiles, public.events from anon;
grant select, insert, update on public.profiles to authenticated;
grant select, insert on public.events to authenticated;

-- ---------------------------------------------------------------- row-level security
alter table public.profiles enable row level security;
alter table public.events   enable row level security;

drop policy if exists "profiles readable" on public.profiles;
drop policy if exists "profiles insert own" on public.profiles;
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles readable"   on public.profiles for select to authenticated using (true);
create policy "profiles insert own" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "events readable" on public.events;
drop policy if exists "events insert own" on public.events;
create policy "events readable"   on public.events for select to authenticated using (true);
create policy "events insert own" on public.events for insert to authenticated with check (user_id = auth.uid());
-- No update or delete policy exists, so nobody can edit or erase history (not even their own).

-- ---------------------------------------------------------------- scoring
-- Rules: a focus minute counts only if its heartbeat reached the server. A missed check-in
-- (no "I'm here" within 100 s of the prompt, by the server's clock) voids every minute of that
-- block from the last answered check-in (or the block's start) up to the prompt + 100 s.
-- A focus block counts only if it earned at least 10 minutes. Daily cap 14 h (840 min).
-- Days are Pacific time.
drop view if exists public.leaderboard, public.daily_scores, public.block_summary,
                    public.credited_heartbeats, public.latest_status cascade;

create view public.credited_heartbeats with (security_invoker = true) as
select h.*
from public.events h
where h.type = 'heartbeat' and h.phase = 'focus'
  and not exists (
    select 1 from public.events p
    where p.type = 'checkin_prompt' and p.user_id = h.user_id and p.block_id = h.block_id
      and not exists (
        select 1 from public.events ok
        where ok.type = 'checkin_ok' and ok.ref = p.id
          and ok.server_ts <= p.server_ts + interval '100 seconds')
      and h.server_ts <= p.server_ts + interval '100 seconds'
      and h.server_ts > coalesce((
        select max(c.server_ts) from public.events c
        where c.user_id = h.user_id and c.block_id = h.block_id and c.type = 'checkin_ok'
          and c.server_ts < p.server_ts), '-infinity'::timestamptz)
  );

create view public.block_summary with (security_invoker = true) as
with b as (
  select e.user_id, e.block_id,
         min(e.server_ts) as started_at,
         max(e.server_ts) as last_at,
         (array_agg(e.label order by e.server_ts) filter (where e.label is not null))[1] as label,
         count(*) filter (where e.type = 'heartbeat') as heartbeats,
         count(*) filter (where e.type = 'checkin_prompt') as prompts,
         count(*) filter (where e.type = 'checkin_ok') as answered,
         count(*) filter (where e.type = 'pause') as pauses,
         count(*) filter (where e.type = 'heartbeat' and e.delayed) as late_minutes,
         percentile_cont(0.5) within group (order by (e.data->>'reaction_ms')::numeric)
           filter (where e.type = 'checkin_ok') as median_reaction_ms
  from public.events e
  where e.phase = 'focus' and e.block_id is not null
  group by e.user_id, e.block_id
), c as (
  select block_id, count(*) as credited from public.credited_heartbeats group by block_id
)
select b.*,
       coalesce(c.credited, 0) as credited_raw,
       case when coalesce(c.credited, 0) >= 10 then c.credited else 0 end as credited_minutes,
       (b.started_at at time zone 'America/Los_Angeles')::date as day,
       array_remove(array[
         case when b.prompts > b.answered or coalesce(c.credited, 0) < b.heartbeats then 'missed check-in' end,
         case when b.heartbeats > 0 and coalesce(c.credited, 0) < 10 then 'under 10 min' end,
         case when b.late_minutes > 0 then 'synced late' end
       ], null) as flags
from b left join c using (block_id);

create view public.daily_scores with (security_invoker = true) as
select user_id, day,
       least(sum(credited_minutes), 840)::int as minutes,
       sum(credited_minutes)::int as uncapped_minutes,
       count(*) filter (where credited_minutes > 0)::int as blocks
from public.block_summary
group by user_id, day;

-- Each person's most recent event = their live status.
create view public.latest_status with (security_invoker = true) as
select distinct on (user_id) user_id, type, phase, label, data, server_ts
from public.events
order by user_id, server_ts desc;

grant select on public.credited_heartbeats, public.block_summary, public.daily_scores,
                public.latest_status to authenticated;
revoke all on public.credited_heartbeats, public.block_summary, public.daily_scores,
              public.latest_status from anon;

-- ---------------------------------------------------------------- live updates
do $$ begin
  alter publication supabase_realtime add table public.events;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.profiles;
exception when duplicate_object then null; end $$;

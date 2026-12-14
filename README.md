# Study Tracker

A study tracker for a group of friends: Pomodoro timer and stopwatch, a live board of everyone's
hours this week, a dog or tree companion that grows with your study time, and past weeks to look
back on. Installable web app (phone, iPad, laptop), Supabase backend.

It started as a two-person finals duel (Dec 5–13, 2026, see `COMPETITION` in `src/config.js`);
from midnight Pacific after the duel's last day it switches to the weekly tracker by itself.

## Adding friends
Supabase → **Authentication → Sign In / Providers → "Allow new users to sign up" → on** (it was
turned off for the duel). Send them the app link; they create an account and pick a name.
Turn it off again once everyone has joined, if you like.

## Weeks
Weeks run **Sunday 00:00 → Saturday 23:59, Pacific time**. The board on the Timer tab shows the
current week and starts from zero every Sunday; the **Weeks** tab shows any earlier week (‹ ›).
Nothing is deleted at the reset: weeks are just views of the same data.

## Setup (about 15 minutes, once)

### 1. Supabase (database + logins)
1. supabase.com → **New project** (free plan, region West US). Save the database password somewhere.
2. **SQL Editor → New query** → paste all of [`supabase/schema.sql`](supabase/schema.sql) → **Run**.
   It should end with "Success. No rows returned".
3. **Authentication → Sign In / Providers → Email**: turn **off** "Confirm email" (so sign-up works
   instantly, without email links that open in the wrong browser on iPhone).
4. Copy the **Project URL** (`https://<project-id>.supabase.co`, under **Connect** or
   **Project Settings → Data API**) and the **publishable** key (`sb_publishable_…`, Project
   Settings → API Keys; older projects call it the anon key) into
   `src/config.js` (or set them as `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` on Vercel).
   Never use a secret / `service_role` key in this app.

### 2. Vercel (hosting)
vercel.com → sign in with GitHub → **Add New → Project** → import this repo → **Deploy**.
Vite is detected automatically. Every push to `main` redeploys.

### 3. Each player
Open the Vercel URL → **Create account** (email + password) → pick a display name →
install it: iPhone Safari *Share → Add to Home Screen*; Android/desktop Chrome *Install app*.
Sign in on every device you'll study on. Allow notifications in **Settings** on laptops.

### 4. Lock it
Once you have both signed up: **Authentication → Sign In / Providers → "Allow new users to sign up" → off**,
so nobody else can join the scoreboard.

## Rules (what the server counts)
- One credited minute per minute of **running focus time** that reaches the server
  (a "heartbeat"). Breaks and paused time count nothing. At most one heartbeat per 50 s per
  person, across all their devices.
- A focus block counts only if it earns **≥ 10 minutes**. No daily cap. Days are Pacific time,
  and a block counts on the day it started.
- **Offline buffer:** without internet the app keeps timing and saves its updates on the device;
  they sync when it's back online and are credited at the time they happened, if that was within
  the last 3 hours. Those minutes are marked "synced late" in History.
- Every action is an append-only event: nothing can be edited or deleted, by anyone. Both players
  see each other's full history.
- **Stopwatch:** a mode that counts up with no limit; it is scored exactly like a focus block
  (one minute per minute, at least 10 minutes to count) and doesn't advance the Pomodoro cycle.
  Focus timers can be set up to 999 minutes.
- **Companion:** each player picks a dog or a tree (Settings) that grows through 8 stages with
  their study hours **this week**, starting over every Sunday, (0, ¼, 1, 3, 6, 11, 18, 30 h), shown on the scoreboard and Results.
  It moves while that player is studying, and pops with a message when it reaches a new stage.
- **Manual time:** History → *+ Add time* asks to add minutes to a day (with a reason). It counts
  only once someone else approves it; until then the requester can withdraw it. The database
  enforces this: nobody can approve their own request, and a decision can't be changed.
- **During the duel only:** daily winner crowns and a Results tab with the standings; on the day
  after it, a one-off card with the final result.
- Keep the app **open on screen** during focus on phones and iPads; they suspend background web
  apps, and a suspended app sends nothing. On a laptop the tab may be in the background.

## Updating an existing database
Re-run all of `supabase/schema.sql` in the SQL Editor after pulling changes to it (it keeps your
data). Re-running the whole file is the simple way. The per-player color alone needs:
```sql
alter table public.profiles add column if not exists color text check (color ~ '^#[0-9a-fA-F]{6}$');
```

## Change the competition
`src/config.js`: `COMPETITION.start` / `end` (inclusive dates), title, stakes. Push to redeploy.

## Develop
```
npm install
npm test        # timer state machine tests
npm run dev     # http://localhost:5173
```
`supabase/schema.sql` is safe to re-run: it recreates the views, trigger and policies and keeps data.

## How it works
- `src/timer.js`: the Pomodoro state machine (pure, unit-tested). Time comes from timestamps, so
  throttled background tabs don't drift.
- `src/useTimer.js`: runs it from a Web Worker tick, sends events in order, wake lock, sounds.
- `src/useDuel.js`: scores, live status and history, refreshed on every event via Supabase Realtime.
- `supabase/schema.sql`: tables, the insert-only guard trigger, row-level security, and the
  scoring views (`credited_heartbeats` → `block_summary` → `daily_scores`, plus `latest_status`).

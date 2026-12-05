// Pure Pomodoro state machine. Every function takes the state and a wall-clock time and returns
// { state, events, signals }: `events` are rows to insert into the database (the server stamps
// their time), `signals` are things the UI should do (play a sound, show a notification).
// Time is always derived from timestamps, never counted ticks, so throttled or late ticks
// cannot speed the timer up or slow it down.

export const MIN = 60_000;
export const CHECKIN_TIMEOUT_MS = 90_000;

export const PHASE_NAMES = {
  focus: 'Focus',
  short_break: 'Short break',
  long_break: 'Long break',
};

export const DEFAULT_SETTINGS = {
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  longBreakEvery: 4,
  autoStartBreaks: true,
  sound: true,
};

const uuid = () => crypto.randomUUID();

export function newState() {
  return {
    phase: 'focus',
    status: 'idle', // idle | running | paused
    blockId: null,
    durationMs: 0,
    elapsedMs: 0, // accumulated before the current running segment
    segStart: null,
    focusDone: 0, // focus blocks completed in this cycle
    hbSent: 0, // heartbeats (credited minutes) sent for this block
    checkins: [], // elapsed-ms marks at which to ask "still studying?"
    checkinIdx: 0,
    pending: null, // { id, at, blockId } open check-in prompt
    label: '',
  };
}

export function elapsed(s, now) {
  return s.elapsedMs + (s.status === 'running' ? now - s.segStart : 0);
}

export function remaining(s, now) {
  return Math.max(0, s.durationMs - elapsed(s, now));
}

export function phaseMinutes(phase, settings) {
  if (phase === 'focus') return settings.focusMin;
  if (phase === 'short_break') return settings.shortBreakMin;
  return settings.longBreakMin;
}

// One or two check-ins at random points in the middle 76 % of a focus block, at least 3 min apart.
export function pickCheckins(durationMs, rnd = Math.random) {
  if (durationMs < 8 * MIN) return [];
  const lo = 0.12 * durationMs;
  const hi = 0.88 * durationMs;
  if (rnd() < 0.5) return [lo + rnd() * (hi - lo)];
  const mid = (lo + hi) / 2;
  const a = lo + rnd() * Math.max(0, mid - 1.5 * MIN - lo);
  const b = mid + 1.5 * MIN + rnd() * Math.max(0, hi - mid - 1.5 * MIN);
  return [a, b];
}

function event(s, type, now, { data = {}, ...top } = {}) {
  return {
    type,
    block_id: s.blockId,
    phase: s.phase,
    label: s.label || null,
    data: {
      status: s.status,
      remaining_s: Math.round(remaining(s, now) / 1000),
      duration_s: Math.round(s.durationMs / 1000),
      ...data,
    },
    ...top,
  };
}

const out = (state, events = [], signals = []) => ({ state, events, signals });

function startPhase(s, phase, settings, now, rnd) {
  const durationMs = phaseMinutes(phase, settings) * MIN;
  const st = {
    ...s,
    phase,
    status: 'running',
    blockId: uuid(),
    durationMs,
    elapsedMs: 0,
    segStart: now,
    hbSent: 0,
    checkins: phase === 'focus' ? pickCheckins(durationMs, rnd) : [],
    checkinIdx: 0,
  };
  return out(st, [event(st, 'phase_start', now)]);
}

export function startFocus(s, settings, now, rnd = Math.random) {
  if (s.status !== 'idle') return out(s);
  return startPhase(s, 'focus', settings, now, rnd);
}

export function pause(s, now, reason = 'user') {
  if (s.status !== 'running') return out(s);
  const st = { ...s, status: 'paused', elapsedMs: elapsed(s, now), segStart: null };
  return out(st, [event(st, 'pause', now, { data: { reason } })]);
}

export function resume(s, now) {
  if (s.status !== 'paused') return out(s);
  const st = { ...s, status: 'running', segStart: now };
  return out(st, [event(st, 'resume', now)]);
}

// End the current focus block early (minutes already credited stay credited).
export function endFocus(s, now) {
  if (s.status === 'idle' || s.phase !== 'focus') return out(s);
  const ev = event(s, 'end', now, { data: { reason: 'ended_early' } });
  return out({ ...newState(), focusDone: s.focusDone, label: s.label, pending: s.pending }, [ev]);
}

export function skipBreak(s, settings, now, rnd = Math.random) {
  if (s.status === 'idle' || s.phase === 'focus') return out(s);
  const ev = event(s, 'end', now, { data: { reason: 'skipped' } });
  const r = startPhase({ ...s, status: 'idle' }, 'focus', settings, now, rnd);
  return out(r.state, [ev, ...r.events]);
}

export function answerCheckin(s, now) {
  if (!s.pending) return out(s);
  const p = s.pending;
  const ev = {
    ...event(s, 'checkin_ok', now, { data: { reaction_ms: now - p.at } }),
    block_id: p.blockId,
    phase: 'focus',
    ref: p.id,
  };
  return out({ ...s, pending: null }, [ev]);
}

export function tick(s, settings, now, rnd = Math.random) {
  let st = s;
  const events = [];
  const signals = [];

  // 1. Heartbeat: one per whole minute of running focus time.
  if (st.status === 'running' && st.phase === 'focus') {
    const m = Math.floor(Math.min(elapsed(st, now), st.durationMs) / MIN);
    if (m > st.hbSent) {
      st = { ...st, hbSent: m };
      events.push(event(st, 'heartbeat', now, { data: { minute: m } }));
    }
  }

  // 2. Open a random check-in.
  if (
    st.status === 'running' && st.phase === 'focus' && !st.pending &&
    st.checkinIdx < st.checkins.length && elapsed(st, now) >= st.checkins[st.checkinIdx]
  ) {
    const id = uuid();
    st = { ...st, pending: { id, at: now, blockId: st.blockId }, checkinIdx: st.checkinIdx + 1 };
    events.push(event(st, 'checkin_prompt', now, { id }));
    signals.push('checkin');
  }

  // 3. A check-in nobody answered: record it and pause the block.
  if (st.pending && now - st.pending.at > CHECKIN_TIMEOUT_MS) {
    const p = st.pending;
    st = { ...st, pending: null };
    events.push({ ...event(st, 'checkin_missed', now), block_id: p.blockId, phase: 'focus', ref: p.id });
    signals.push('missed');
    if (st.status === 'running' && st.phase === 'focus' && st.blockId === p.blockId) {
      const r = pause(st, now, 'missed_checkin');
      st = r.state;
      events.push(...r.events);
    }
  }

  // 4. Phase finished.
  if (st.status === 'running' && remaining(st, now) === 0) {
    events.push(event(st, 'end', now, { data: { reason: 'complete' } }));
    if (st.phase === 'focus') {
      const focusDone = st.focusDone + 1;
      const next = focusDone % settings.longBreakEvery === 0 ? 'long_break' : 'short_break';
      signals.push('focus_done');
      if (settings.autoStartBreaks) {
        const r = startPhase({ ...st, focusDone }, next, settings, now, rnd);
        st = r.state;
        events.push(...r.events);
      } else {
        st = { ...newState(), focusDone, label: st.label, pending: st.pending, phase: next };
      }
    } else {
      signals.push('break_done');
      st = { ...newState(), focusDone: st.focusDone, label: st.label, pending: st.pending };
    }
  }

  return out(st, events, signals);
}

// Start whatever is next when idle: focus, or a break if auto-start-breaks is off.
export function startNext(s, settings, now, rnd = Math.random) {
  if (s.status !== 'idle') return out(s);
  return startPhase(s, s.phase, settings, now, rnd);
}

export function fmt(ms) {
  const t = Math.ceil(ms / 1000);
  const m = Math.floor(t / 60);
  const sec = t % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function fmtMinutes(min) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

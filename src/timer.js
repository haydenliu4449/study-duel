// Pure Pomodoro state machine. Every function takes the state and a wall-clock time and returns
// { state, events, signals }: `events` are rows to insert into the database (the server stamps
// their time), `signals` are things the UI should do (play a sound, show a notification).
// Time is always derived from timestamps, never counted ticks, so throttled or late ticks
// cannot speed the timer up or slow it down.

export const MIN = 60_000;

export const PHASE_NAMES = {
  focus: 'Focus',
  short_break: 'Short break',
  long_break: 'Long break',
};

// What the mode chips offer. A stopwatch is a focus block with no end: it counts exactly like one.
export const MODE_NAMES = {
  focus: 'Focus',
  stopwatch: 'Stopwatch',
  short_break: 'Short break',
  long_break: 'Long break',
};
export const modeKey = (s) => (s.stopwatch ? 'stopwatch' : s.phase);
export const modeName = (s) => MODE_NAMES[modeKey(s)];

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
    stopwatch: false, // a focus block that counts up with no end
    label: '',
  };
}

export function elapsed(s, now) {
  return s.elapsedMs + (s.status === 'running' ? now - s.segStart : 0);
}

export function remaining(s, now) {
  if (s.stopwatch) return Infinity;
  return Math.max(0, s.durationMs - elapsed(s, now));
}

export function phaseMinutes(phase, settings) {
  if (phase === 'focus') return settings.focusMin;
  if (phase === 'short_break') return settings.shortBreakMin;
  return settings.longBreakMin;
}

function event(s, type, now, { data = {}, ...top } = {}) {
  return {
    type,
    block_id: s.blockId,
    phase: s.phase,
    label: s.label || null,
    data: {
      status: s.status,
      remaining_s: s.stopwatch ? null : Math.round(remaining(s, now) / 1000),
      duration_s: s.stopwatch ? null : Math.round(s.durationMs / 1000),
      elapsed_s: Math.round(elapsed(s, now) / 1000),
      ...(s.stopwatch ? { mode: 'stopwatch' } : {}),
      ...data,
    },
    ...top,
  };
}

const out = (state, events = [], signals = []) => ({ state, events, signals });

// key: a MODE_NAMES key (a phase, or 'stopwatch').
function startPhase(s, key, settings, now, rnd) {
  const stopwatch = key === 'stopwatch';
  const phase = stopwatch ? 'focus' : key;
  const durationMs = stopwatch ? 0 : phaseMinutes(phase, settings) * MIN;
  const st = {
    ...s,
    phase,
    stopwatch,
    status: 'running',
    blockId: uuid(),
    durationMs,
    elapsedMs: 0,
    segStart: now,
    hbSent: 0,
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
  return out({ ...newState(), focusDone: s.focusDone, label: s.label, stopwatch: !!s.stopwatch }, [ev]);
}

export function skipBreak(s, settings, now, rnd = Math.random) {
  if (s.status === 'idle' || s.phase === 'focus') return out(s);
  const ev = event(s, 'end', now, { data: { reason: 'skipped' } });
  const r = startPhase({ ...s, status: 'idle' }, 'focus', settings, now, rnd);
  return out(r.state, [ev, ...r.events]);
}

export function tick(s, settings, now, rnd = Math.random) {
  let st = s;
  const events = [];
  const signals = [];

  // 1. Heartbeat: one per whole minute of running focus time.
  if (st.status === 'running' && st.phase === 'focus') {
    const e = elapsed(st, now);
    const m = Math.floor((st.stopwatch ? e : Math.min(e, st.durationMs)) / MIN);
    if (m > st.hbSent) {
      st = { ...st, hbSent: m };
      events.push(event(st, 'heartbeat', now, { data: { minute: m } }));
    }
  }

  // 2. Phase finished.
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
        st = { ...newState(), focusDone, label: st.label, phase: next };
      }
    } else {
      signals.push('break_done');
      st = { ...newState(), focusDone: st.focusDone, label: st.label };
    }
  }

  return out(st, events, signals);
}

// Choose what Start will begin (only while nothing is running).
export function selectPhase(s, key) {
  if (s.status !== 'idle' || !MODE_NAMES[key]) return out(s);
  return out({ ...s, phase: key === 'stopwatch' ? 'focus' : key, stopwatch: key === 'stopwatch' });
}

// Start any phase now. A running or paused block/break is ended first (minutes already earned in
// a focus block still count if it reached 10). Switching doesn't advance the cycle counter.
export function switchTo(s, key, settings, now, rnd = Math.random) {
  if (!MODE_NAMES[key]) return out(s);
  if (s.status === 'idle') return startPhase(s, key, settings, now, rnd);
  const ev = event(s, 'end', now, { data: { reason: 'switched', to: key } });
  const r = startPhase({ ...s, status: 'idle' }, key, settings, now, rnd);
  return out(r.state, [ev, ...r.events]);
}

// Start whatever is next when idle: focus, or a break if auto-start-breaks is off.
export function startNext(s, settings, now, rnd = Math.random) {
  if (s.status !== 'idle') return out(s);
  return startPhase(s, modeKey(s), settings, now, rnd);
}

// mm:ss, or h:mm:ss from an hour up. Countdowns round up (ceil), stopwatches down (floor).
export function fmt(ms, round = Math.ceil) {
  const t = Math.max(0, round(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export function fmtMinutes(min) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

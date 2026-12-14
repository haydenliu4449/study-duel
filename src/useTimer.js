import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase.js';
import * as T from './timer.js';
import { beep, notify } from './alerts.js';
import { createOutbox } from './outbox.js';

const load = (key, fallback) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
};

// A tick source that keeps ticking in background tabs: timers inside a Worker are throttled far
// less than page timers (which Chrome slows to once a minute in hidden tabs).
function makeTicker(fn) {
  try {
    const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 1000)']));
    const w = new Worker(url);
    w.onmessage = fn;
    return () => { w.terminate(); URL.revokeObjectURL(url); };
  } catch {
    const id = setInterval(fn, 1000);
    return () => clearInterval(id);
  }
}

export function useSettings() {
  const [settings, setSettings] = useState(() => ({ ...T.DEFAULT_SETTINGS, ...load('sd-settings', {}) }));
  useEffect(() => localStorage.setItem('sd-settings', JSON.stringify(settings)), [settings]);
  return [settings, setSettings];
}

export function useTimer(userId, settings) {
  const key = `sd-timer-${userId}`;
  const [state, setState] = useState(() => ({ ...T.newState(), ...load(key, {}) }));
  const [now, setNow] = useState(Date.now());
  const [sync, setSync] = useState({ pending: 0, offline: false, error: null });
  const stateRef = useRef(state);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Events are saved on this device first and sent in order; offline they wait and retry.
  const outbox = useRef(null);
  if (!outbox.current) {
    outbox.current = createOutbox({
      key: `sd-outbox-${userId}`,
      insert: async (e) => {
        const row = { ...e, user_id: userId };
        const res = await supabase.from('events').insert(row).select('received_at');
        // A database that hasn't had the latest schema.sql run lacks received_at: save the event
        // the older way instead of losing it.
        if (res.error && /received_at/.test(res.error.message || '')) {
          return supabase.from('events').insert(row);
        }
        return res;
      },
      onChange: setSync,
    });
  }
  const send = useCallback((events) => { outbox.current.add(events); }, []);
  useEffect(() => {
    const retry = () => outbox.current.flush(true);
    window.addEventListener('online', retry);
    retry();
    return () => window.removeEventListener('online', retry);
  }, []);

  const signal = useCallback((signals) => {
    const s = settingsRef.current;
    for (const sig of signals) {
      if (sig === 'focus_done') {
        if (s.sound) beep('done');
        notify('Focus block done', 'Break time.');
      } else if (sig === 'break_done') {
        if (s.sound) beep('done');
        notify('Break over', 'Start your next focus block.');
      }
    }
  }, []);

  const apply = useCallback((fn) => {
    const r = fn(stateRef.current);
    stateRef.current = r.state;
    setState(r.state);
    localStorage.setItem(key, JSON.stringify(r.state));
    if (r.events.length) send(r.events);
    if (r.signals.length) signal(r.signals);
  }, [key, send, signal]);

  // Tick: heartbeats and phase changes.
  useEffect(() => {
    const onTick = () => {
      const t = Date.now();
      setNow(t);
      apply((s) => T.tick(s, settingsRef.current, t));
      outbox.current.flush();
    };
    onTick();
    const stop = makeTicker(onTick);
    document.addEventListener('visibilitychange', onTick);
    return () => { stop(); document.removeEventListener('visibilitychange', onTick); };
  }, [apply]);

  // Keep the screen awake while a block runs (phones stop the app when the screen locks).
  useEffect(() => {
    if (state.status !== 'running' || !('wakeLock' in navigator)) return;
    let lock = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        if (document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen');
        if (cancelled) lock?.release();
      } catch { /* not allowed right now */ }
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', acquire);
      lock?.release().catch(() => {});
    };
  }, [state.status]);

  // Tab title shows the countdown.
  useEffect(() => {
    document.title = state.status === 'idle'
      ? 'Study Tracker'
      : `${state.stopwatch ? T.fmt(T.elapsed(state, now), Math.floor) : T.fmt(T.remaining(state, now))} · ${T.modeName(state)}${state.status === 'paused' ? ' (paused)' : ''}`;
  }, [state, now]);

  const t = () => Date.now();
  return {
    state,
    now,
    sync,
    remainingMs: T.remaining(state, now),
    start: () => apply((s) => T.startNext(s, settingsRef.current, t())),
    pause: () => apply((s) => T.pause(s, t())),
    resume: () => apply((s) => T.resume(s, t())),
    endFocus: () => apply((s) => T.endFocus(s, t())),
    skipBreak: () => apply((s) => T.skipBreak(s, settingsRef.current, t())),
    selectPhase: (phase) => apply((s) => T.selectPhase(s, phase)),
    switchTo: (phase) => apply((s) => T.switchTo(s, phase, settingsRef.current, t())),
    setLabel: (label) => apply((s) => ({ state: { ...s, label }, events: [], signals: [] })),
  };
}

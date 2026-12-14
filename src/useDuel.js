import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase.js';
import { COMPETITION } from './config.js';

// Everything both players see: names, daily scores, live status, block history.
// Refetches when either player inserts an event (Supabase Realtime), and every 30 s, but only
// while the app is on screen (a hidden app catches up when shown). The block history, the only
// large download, is fetched only while the History tab is open. This keeps data transfer far
// inside Supabase's free 5 GB/month.

export function useDuel({ withBlocks = false } = {}) {
  const [data, setData] = useState({ profiles: [], scores: [], allScores: [], status: [], blocks: [], manual: [], loaded: false });
  const [error, setError] = useState(null);
  const timer = useRef(null);
  const withBlocksRef = useRef(withBlocks);
  withBlocksRef.current = withBlocks;

  const refresh = useCallback(async () => {
    const blocks = withBlocksRef.current;
    const [p, s, st, b, m] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at'),
      // All days (a few rows per person per day): the board, the Weeks tab and the companions use them.
      supabase.from('daily_scores').select('user_id,day,minutes,blocks'),
      supabase.from('latest_status').select('*'),
      blocks
        ? supabase.from('block_summary').select('*') // '*', so an older database still works
          .order('started_at', { ascending: false }).limit(100)
        : Promise.resolve({ data: null, error: null }),
      supabase.from('manual_status').select('*').order('created_at', { ascending: false }).limit(100),
    ]);
    const err = p.error || s.error || st.error || b.error;
    setError(err ? err.message : null);
    if (!err) {
      // manual_status may not exist yet if schema.sql hasn't been re-run: treat as no requests.
      setData((d) => ({ profiles: p.data, allScores: s.data, scores: s.data.filter((r) => r.day >= COMPETITION.start && r.day <= COMPETITION.end), status: st.data, blocks: b.data ?? d.blocks, manual: m.error ? [] : m.data, loaded: true }));
    }
  }, []);

  useEffect(() => {
    const visible = () => document.visibilityState === 'visible';
    refresh();
    const soon = () => {
      if (!visible()) return;
      clearTimeout(timer.current);
      timer.current = setTimeout(refresh, 1500);
    };
    const channel = supabase
      .channel('duel')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'events' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, soon)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'manual_entries' }, soon)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'manual_decisions' }, soon)
      .subscribe();
    const id = setInterval(() => visible() && refresh(), 30_000);
    const onVisible = () => visible() && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', onVisible);
      supabase.removeChannel(channel);
    };
  }, [refresh]);

  // Opening the History tab fetches the history right away.
  useEffect(() => { if (withBlocks) refresh(); }, [withBlocks, refresh]);

  return { ...data, error, refresh };
}

// "Studying · 14 min left", "On break", "Paused", "Last seen 2 h ago".
export function describeStatus(st, now) {
  if (!st) return { text: 'Hasn’t started yet', live: false };
  const age = (now - new Date(st.server_ts).getTime()) / 1000;
  const rawLeft = (st.data?.remaining_s ?? 0) - age;
  const left = Math.max(0, rawLeft);
  const label = st.label ? ` · ${st.label}` : '';
  const running = ['phase_start', 'resume', 'heartbeat', 'checkin_prompt', 'checkin_ok'].includes(st.type)
    && st.data?.status === 'running';
  if (running && st.phase === 'focus' && age < 150 && st.data?.mode === 'stopwatch') {
    const mins = Math.floor(((st.data.elapsed_s ?? 0) + age) / 60);
    const h = Math.floor(mins / 60);
    return { text: `Studying · ${h ? `${h}h ${mins % 60}m` : `${mins} min`} in (stopwatch)${label}`, live: true, kind: 'focus' };
  }
  if (running && st.phase === 'focus' && age < 150) {
    return { text: `Studying · ${Math.ceil(left / 60)} min left${label}`, live: true, kind: 'focus' };
  }
  if (running && st.phase !== 'focus' && rawLeft > -120) {
    return { text: `On a break · ${Math.ceil(left / 60)} min left`, live: true, kind: 'break' };
  }
  if (st.type === 'pause' && age < 3600) {
    return { text: `Paused${st.data?.reason === 'missed_checkin' ? ' (missed a check-in)' : ''}${label}`, live: false, kind: 'paused' };
  }
  return { text: `Last active ${ago(age)}`, live: false, kind: 'idle' };
}

export function ago(sec) {
  if (sec < 90) return 'just now';
  if (sec < 3600) return `${Math.round(sec / 60)} min ago`;
  if (sec < 86400) return `${Math.round(sec / 3600)} h ago`;
  return `${Math.round(sec / 86400)} d ago`;
}

export function todayPacific() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
}

export function daysOfCompetition() {
  const out = [];
  const d = new Date(`${COMPETITION.start}T12:00:00Z`);
  const end = new Date(`${COMPETITION.end}T12:00:00Z`);
  while (d <= end) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase.js';
import { COMPETITION } from './config.js';

// Everything both players see: names, daily scores, live status, block history.
// Refetches when either player inserts an event (Supabase Realtime), and every 30 s.
export function useDuel() {
  const [data, setData] = useState({ profiles: [], scores: [], status: [], blocks: [], loaded: false });
  const [error, setError] = useState(null);
  const timer = useRef(null);

  const refresh = useCallback(async () => {
    const [p, s, st, b] = await Promise.all([
      supabase.from('profiles').select('id, display_name').order('created_at'),
      supabase.from('daily_scores').select('*')
        .gte('day', COMPETITION.start).lte('day', COMPETITION.end),
      supabase.from('latest_status').select('*'),
      supabase.from('block_summary').select('*')
        .order('started_at', { ascending: false }).limit(150),
    ]);
    const err = p.error || s.error || st.error || b.error;
    setError(err ? err.message : null);
    if (!err) {
      setData({ profiles: p.data, scores: s.data, status: st.data, blocks: b.data, loaded: true });
    }
  }, []);

  useEffect(() => {
    refresh();
    const soon = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(refresh, 1500);
    };
    const channel = supabase
      .channel('duel')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'events' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, soon)
      .subscribe();
    const id = setInterval(refresh, 30_000);
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', onVisible);
      supabase.removeChannel(channel);
    };
  }, [refresh]);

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

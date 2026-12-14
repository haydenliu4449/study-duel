import { useState } from 'react';
import { supabase } from '../supabase.js';
import { fmtMinutes } from '../timer.js';
import { playerColor } from '../colors.js';
import { todayPacific } from '../useDuel.js';
import { addDays } from '../weeks.js';

const fmtDay = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

async function decide(entryId, approved, refresh, setErr) {
  const { error } = await supabase.from('manual_decisions').insert({ entry_id: entryId, approved });
  setErr?.(error ? error.message : null);
  refresh();
}

// Banner on the Timer tab: requests waiting for MY decision.
export function PendingForMe({ duel, me }) {
  const [err, setErr] = useState(null);
  const name = (id) => duel.profiles.find((p) => p.id === id)?.display_name || 'Your opponent';
  const waiting = duel.manual.filter((m) => m.status === 'pending' && m.user_id !== me);
  if (!waiting.length) return null;
  return (
    <div className="card pending-me">
      {waiting.map((m) => (
        <div key={m.id} className="req">
          <div>
            <strong style={{ color: playerColor(duel.profiles, m.user_id) }}>{name(m.user_id)}</strong> asks to add{' '}
            <strong>{fmtMinutes(m.minutes)}</strong> on {fmtDay(m.day)}
            <div className="muted small">“{m.reason}”</div>
          </div>
          <div className="buttons">
            <button className="primary" onClick={() => decide(m.id, true, duel.refresh, setErr)}>Approve</button>
            <button onClick={() => confirm('Reject this time?') && decide(m.id, false, duel.refresh, setErr)}>Reject</button>
          </div>
        </div>
      ))}
      {err && <p className="note">{err}</p>}
    </div>
  );
}

// History tab: request form + every request with its status.
export default function ManualTime({ duel, me }) {
  const today = todayPacific();
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13)); // the last two weeks
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState(days.at(-1) || today);
  const [h, setH] = useState(0);
  const [m, setM] = useState(30);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const name = (id) => duel.profiles.find((p) => p.id === id)?.display_name || '?';
  const others = duel.profiles.filter((p) => p.id !== me);
  const other = others.length === 1 ? others[0].display_name : 'a friend';
  const total = Number(h) * 60 + Number(m);

  async function submit(e) {
    e.preventDefault();
    if (total < 1 || total > 720) { setErr('Between 1 minute and 12 hours.'); return; }
    setBusy(true);
    const { error } = await supabase.from('manual_entries').insert({ day, minutes: total, reason: reason.trim(), user_id: me });
    setBusy(false);
    if (error) { setErr(/manual_entries/.test(error.message) ? 'Run the latest schema.sql in Supabase first.' : error.message); return; }
    setErr(null); setReason(''); setOpen(false);
    duel.refresh();
  }

  const label = { pending: 'waiting', approved: 'approved', rejected: 'rejected', withdrawn: 'withdrawn' };
  return (
    <div className="card manual">
      <div className="row-between">
        <h3 style={{ margin: 0 }}>Manual time</h3>
        {!open && <button onClick={() => setOpen(true)}>+ Add time</button>}
      </div>
      {open && (
        <form onSubmit={submit} className="manual-form">
          <p className="muted small">For studying done without the app. It counts once {other === 'a friend' ? 'anyone else' : other} approves it.</p>
          <label>Day
            <select value={days.includes(day) ? day : today} onChange={(e) => setDay(e.target.value)}>
              {days.map((d) => <option key={d} value={d}>{fmtDay(d)}</option>)}
            </select>
          </label>
          <label>Time
            <span className="hm">
              <input type="number" min="0" max="12" value={h} onChange={(e) => setH(e.target.value)} /> h
              <input type="number" min="0" max="59" value={m} onChange={(e) => setM(e.target.value)} /> min
            </span>
          </label>
          <input placeholder="What and why (e.g. library, phone died)" value={reason} maxLength={200}
            onChange={(e) => setReason(e.target.value)} required />
          <div className="buttons">
            <button className="primary" disabled={busy}>Ask {other} to approve</button>
            <button type="button" onClick={() => { setOpen(false); setErr(null); }}>Cancel</button>
          </div>
        </form>
      )}
      {err && <p className="note">{err}</p>}
      {duel.manual.length > 0 && (
        <ul className="history">
          {duel.manual.map((r) => (
            <li key={r.id}>
              <div className="row1">
                <strong style={{ color: playerColor(duel.profiles, r.user_id) }}>{name(r.user_id)}</strong>
                <span className="muted">{fmtDay(r.day)}</span>
                <span className={`credit status-${r.status}`}>{fmtMinutes(r.minutes)} · {label[r.status]}</span>
              </div>
              <div className="row2 muted small">“{r.reason}”</div>
              {r.status === 'pending' && r.user_id === me && (
                <button className="link small" onClick={() => confirm('Withdraw this request?') && decide(r.id, false, duel.refresh, setErr)}>Withdraw</button>
              )}
              {r.status === 'pending' && r.user_id !== me && (
                <div className="buttons left">
                  <button className="primary" onClick={() => decide(r.id, true, duel.refresh, setErr)}>Approve</button>
                  <button onClick={() => confirm('Reject this time?') && decide(r.id, false, duel.refresh, setErr)}>Reject</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

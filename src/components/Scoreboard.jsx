import { describeStatus, todayPacific, daysOfCompetition } from '../useDuel.js';
import { fmtMinutes } from '../timer.js';
import { playerColor } from '../colors.js';
import { standings } from '../stats.js';
import { useState, useEffect } from 'react';
import PlayerCompanion from './PlayerCompanion.jsx';

export default function Scoreboard({ duel, me, now }) {
  const [toast, setToast] = useState(null);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(null), 4500); return () => clearTimeout(t); }, [toast]);
  const today = todayPacific();
  const days = daysOfCompetition();
  const st = standings(duel.profiles, duel.scores, days, today);
  const players = [...duel.profiles].sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : 0));
  const color = (id) => playerColor(duel.profiles, id);
  const name = (id) => duel.profiles.find((p) => p.id === id)?.display_name;
  const maxDay = Math.max(60, ...duel.scores.map((s) => s.minutes));
  const two = players.length === 2;

  let banner = 'No one has studied yet.';
  if (!two) banner = 'Waiting for your opponent to sign up.';
  else if (st.over) banner = st.tie ? 'Final: a dead heat.' : `Final: ${st.leader === me ? 'you win' : `${name(st.leader)} wins`} by ${fmtMinutes(st.margin)}`;
  else if (st.tie && st.players[me]?.total) banner = 'Dead even.';
  else if (st.leader) banner = `${st.leader === me ? 'You lead' : `${name(st.leader)} leads`} by ${fmtMinutes(st.margin)}`;

  return (
    <div className="card">
      {toast && <div className="toast" role="status">{toast}</div>}
      <div className="banner">{banner}</div>
      <div className="players">
        {players.map((p) => {
          const s = describeStatus(duel.status.find((x) => x.user_id === p.id), now);
          const ps = st.players[p.id];
          const todayMin = st.dayResults.find((r) => r.day === today)?.minutes[p.id] || 0;
          return (
            <div key={p.id} className="player" style={{ '--pc': color(p.id) }}>
              <div className="name"><span className="chip" />{p.id === me ? `${p.display_name} (you)` : p.display_name}</div>
              <div className="total">{fmtMinutes(ps.total)}</div>
              <div className="muted small">
                today {fmtMinutes(todayMin)}
                {two && <> · <span title="Days won">👑 {ps.daysWon}</span></>}
              </div>
              <div className={`status ${s.kind || ''}`}><span className={s.live ? 'dot live' : 'dot'} />{s.text}</div>
              <PlayerCompanion duel={duel} profile={p} me={me} active={s.kind === 'focus'} onGrow={setToast} />
            </div>
          );
        })}
      </div>
      <div className="chart" role="img" aria-label="Minutes studied per day, crown marks the day's winner">
        {days.map((d) => {
          const r = st.dayResults.find((x) => x.day === d);
          return (
            <div key={d} className={`day ${d === today ? 'today' : ''}`}>
              <div className="crown" title={r?.winner ? `${name(r.winner)} won this day` : r?.tie ? 'Tied' : ''}>
                {r?.winner ? <span style={{ color: color(r.winner) }}>👑</span> : r?.tie ? <span className="muted">=</span> : ''}
              </div>
              <div className="bars">
                {players.map((p) => {
                  const m = r?.minutes[p.id] || 0;
                  return <div key={p.id} className="b" style={{ height: `${(100 * m) / maxDay}%`, '--pc': color(p.id) }} title={`${p.display_name}: ${fmtMinutes(m)}`} />;
                })}
              </div>
              <div className="dlabel">{new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'narrow', timeZone: 'UTC' })}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

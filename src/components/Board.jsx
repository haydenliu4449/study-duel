import { useEffect, useState } from 'react';
import { describeStatus, todayPacific } from '../useDuel.js';
import { fmtMinutes } from '../timer.js';
import { playerColor } from '../colors.js';
import { weekStart, weekLabel, weekSummary } from '../weeks.js';
import PlayerCompanion from './PlayerCompanion.jsx';
import WeekChart from './WeekChart.jsx';

// This week, for everyone: hours, live status, companion. Resets every Sunday (Pacific).
export default function Board({ duel, me, now }) {
  const [toast, setToast] = useState(null);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(null), 4500); return () => clearTimeout(t); }, [toast]);
  const today = todayPacific();
  const start = weekStart(today);
  const w = weekSummary(duel.profiles, duel.allScores, start, today);
  const players = [...duel.profiles].sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : 0));
  const studying = players.filter((p) => describeStatus(duel.status.find((x) => x.user_id === p.id), now).kind === 'focus').length;

  return (
    <div className="card">
      {toast && <div className="toast" role="status">{toast}</div>}
      <div className="banner">This week · {weekLabel(start)}</div>
      <div className="muted small center" style={{ marginTop: -8, marginBottom: 12 }}>
        Together {fmtMinutes(w.groupTotal)}{studying ? ` · ${studying} studying now` : ''}
      </div>
      <div className="players many">
        {players.map((p) => {
          const s = describeStatus(duel.status.find((x) => x.user_id === p.id), now);
          const pw = w.players[p.id];
          return (
            <div key={p.id} className="player" style={{ '--pc': playerColor(duel.profiles, p.id) }}>
              <div className="name"><span className="chip" />{p.id === me ? `${p.display_name} (you)` : p.display_name}</div>
              <div className="total">{fmtMinutes(pw.total)}</div>
              <div className="muted small">today {fmtMinutes(pw.perDay[today] || 0)}</div>
              <div className={`status ${s.kind || ''}`}><span className={s.live ? 'dot live' : 'dot'} />{s.text}</div>
              <PlayerCompanion duel={duel} profile={p} me={me} active={s.kind === 'focus'} onGrow={setToast} />
            </div>
          );
        })}
      </div>
      <WeekChart duel={duel} players={players} summary={w} today={today} />
    </div>
  );
}

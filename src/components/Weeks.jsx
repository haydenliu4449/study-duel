import { useState } from 'react';
import { todayPacific } from '../useDuel.js';
import { fmtMinutes } from '../timer.js';
import { playerColor } from '../colors.js';
import { addDays, weekStart, weekLabel, weekSummary, firstWeek } from '../weeks.js';
import WeekChart from './WeekChart.jsx';
import Companion from './Companion.jsx';
import { growth, companionOf } from '../companion.js';

const fmtDay = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });

// Browse any week, this one or earlier.
export default function Weeks({ duel, me }) {
  const today = todayPacific();
  const current = weekStart(today);
  const first = firstWeek(duel.allScores, today);
  const [start, setStart] = useState(current);
  const w = weekSummary(duel.profiles, duel.allScores, start, today);
  const players = [...duel.profiles].sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : 0));
  const isCurrent = start === current;

  return (
    <div className="card weeks">
      <div className="week-nav">
        <button aria-label="Previous week" disabled={start <= first} onClick={() => setStart(addDays(start, -7))}>‹</button>
        <div className="center">
          <div className="week-title">{weekLabel(start)}</div>
          <div className="muted small">{isCurrent ? 'This week' : start === addDays(current, -7) ? 'Last week' : `${Math.round((Date.parse(current) - Date.parse(start)) / 604_800_000)} weeks ago`}</div>
        </div>
        <button aria-label="Next week" disabled={isCurrent} onClick={() => setStart(addDays(start, 7))}>›</button>
      </div>
      <div className="center" style={{ margin: '10px 0 4px' }}>
        <span className="muted">Together </span><strong>{fmtMinutes(w.groupTotal)}</strong>
      </div>
      <WeekChart duel={duel} players={players} summary={w} today={today} />
      <table className="stats people">
        <thead><tr><th /><th>Total</th><th>Best day</th><th>Avg/day</th><th>Days</th></tr></thead>
        <tbody>
          {players.map((p) => {
            const s = w.players[p.id];
            return (
              <tr key={p.id}>
                <td style={{ color: playerColor(duel.profiles, p.id), fontWeight: 600 }}>
                  <span className="who">
                    <Companion kind={companionOf(p)} stage={growth(companionOf(p), s.total).stage} color={playerColor(duel.profiles, p.id)} size={30}
                      title={growth(companionOf(p), s.total).name} />
                    {p.id === me ? 'You' : p.display_name}
                  </span>
                </td>
                <td><strong>{fmtMinutes(s.total)}</strong></td>
                <td>{s.bestDay ? `${fmtMinutes(s.bestMinutes)} ${fmtDay(s.bestDay)}` : '–'}</td>
                <td>{fmtMinutes(s.avgPerDay)}</td>
                <td>{s.activeDays}/{isCurrent ? w.elapsed : 7}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!isCurrent && w.groupTotal === 0 && <p className="muted small center">No study time recorded this week.</p>}
    </div>
  );
}

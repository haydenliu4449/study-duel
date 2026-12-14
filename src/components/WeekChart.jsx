import { fmtMinutes } from '../timer.js';
import { playerColor } from '../colors.js';

// Bars per day (Sun–Sat), one bar per person.
export default function WeekChart({ duel, players, summary, today }) {
  const maxDay = Math.max(60, ...players.flatMap((p) => Object.values(summary.players[p.id]?.perDay || {})));
  return (
    <div className="chart" role="img" aria-label="Minutes studied per day this week">
      {summary.days.map((d) => (
        <div key={d} className={`day ${d === today ? 'today' : ''}`}>
          <div className="bars">
            {players.map((p) => {
              const m = summary.players[p.id]?.perDay[d] || 0;
              return <div key={p.id} className="b" style={{ height: `${(100 * m) / maxDay}%`, '--pc': playerColor(duel.profiles, p.id) }} title={`${p.display_name}: ${fmtMinutes(m)}`} />;
            })}
          </div>
          <div className="dlabel">{new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'narrow', timeZone: 'UTC' })}</div>
        </div>
      ))}
    </div>
  );
}

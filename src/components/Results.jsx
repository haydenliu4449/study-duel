import { todayPacific, daysOfCompetition } from '../useDuel.js';
import { fmtMinutes } from '../timer.js';
import { playerColor } from '../colors.js';
import { standings } from '../stats.js';
import { COMPETITION } from '../config.js';
import PlayerCompanion from './PlayerCompanion.jsx';

const fmtDay = (d, opts = { weekday: 'short', month: 'short', day: 'numeric' }) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });

export default function Results({ duel, me }) {
  const days = daysOfCompetition();
  const st = standings(duel.profiles, duel.scores, days, todayPacific());
  const players = [...duel.profiles].sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : 0));
  if (players.length < 2) return <div className="card muted">Results appear once both of you have signed up.</div>;
  const color = (id) => playerColor(duel.profiles, id);
  const name = (id) => duel.profiles.find((p) => p.id === id)?.display_name;
  const winner = st.leader;
  const loser = players.find((p) => p.id !== winner)?.id;

  const rows = [
    ['Total', (p) => fmtMinutes(p.total)],
    ['Days won', (p) => p.daysWon],
    ['Best day', (p) => (p.bestDay ? `${fmtMinutes(p.bestMinutes)} (${fmtDay(p.bestDay, { weekday: 'short' })})` : '–')],
    ['Average per day', (p) => fmtMinutes(p.avgPerDay)],
    ['Longest streak', (p) => `${p.longestStreak} day${p.longestStreak === 1 ? '' : 's'}`],
    ['Focus blocks', (p) => p.blocks],
  ];

  return (
    <div className="card results">
      <div className="muted small center">
        {st.over ? `Final results · ${fmtDay(COMPETITION.start)} – ${fmtDay(COMPETITION.end)}` : `Standings so far · ends ${fmtDay(COMPETITION.end)}, 11:59 pm`}
      </div>
      {st.over ? (
        st.tie ? (
          <div className="winner"><div className="trophy">🤝</div><h2>A perfect tie</h2><p className="muted">{fmtMinutes(st.players[me].total)} each. Split the prizes?</p></div>
        ) : (
          <div className="winner" style={{ '--pc': color(winner) }}>
            <div className="trophy">🏆</div>
            <h2 className="pc">{winner === me ? 'You win!' : `${name(winner)} wins!`}</h2>
            <p>by <strong>{fmtMinutes(st.margin)}</strong></p>
            <p className="muted small">{COMPETITION.stakes} · {loser === me ? 'you owe' : `${name(loser)} owes`} {winner === me ? 'you' : name(winner)} the prize.</p>
          </div>
        )
      ) : (
        <div className="winner small-winner">
          {winner ? <h2 style={{ color: color(winner) }}>{winner === me ? 'You lead' : `${name(winner)} leads`} by {fmtMinutes(st.margin)}</h2> : <h2>Dead even</h2>}
        </div>
      )}

      <div className="pets-big">
        {players.map((p) => (
          <div key={p.id} style={{ '--pc': color(p.id) }}>
            <div className="small center" style={{ color: color(p.id), fontWeight: 600 }}>{p.id === me ? 'You' : p.display_name}</div>
            <PlayerCompanion duel={duel} profile={p} me={me} size={130} />
          </div>
        ))}
      </div>

      <table className="stats">
        <thead><tr><th />{players.map((p) => <th key={p.id} style={{ color: color(p.id) }}>{p.id === me ? 'You' : p.display_name}</th>)}</tr></thead>
        <tbody>
          {rows.map(([label, f]) => (
            <tr key={label}><td className="muted">{label}</td>{players.map((p) => <td key={p.id}>{f(st.players[p.id])}</td>)}</tr>
          ))}
        </tbody>
      </table>

      <h3>Day by day</h3>
      <table className="stats days">
        <tbody>
          {st.dayResults.map((r) => (
            <tr key={r.day}>
              <td className="muted">{fmtDay(r.day)}</td>
              {players.map((p) => (
                <td key={p.id} className={r.winner === p.id ? 'won' : ''} style={r.winner === p.id ? { color: color(p.id) } : undefined}>
                  {r.winner === p.id && '👑 '}{fmtMinutes(r.minutes[p.id])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!st.over && <p className="muted small">Today’s crown is awarded at midnight Pacific.</p>}
    </div>
  );
}

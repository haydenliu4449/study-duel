import { describeStatus, todayPacific, daysOfCompetition } from '../useDuel.js';
import { fmtMinutes } from '../timer.js';
import { playerColor } from '../colors.js';

export default function Scoreboard({ duel, me, now }) {
  const today = todayPacific();
  const days = daysOfCompetition();
  const players = [...duel.profiles].sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : 0));
  const sum = (id, pred = () => true) =>
    duel.scores.filter((s) => s.user_id === id && pred(s)).reduce((a, s) => a + s.minutes, 0);
  const totals = players.map((p) => sum(p.id));
  const maxDay = Math.max(60, ...duel.scores.map((s) => s.minutes));

  let banner = 'No one has studied yet.';
  if (players.length === 2 && (totals[0] || totals[1])) {
    const diff = Math.abs(totals[0] - totals[1]);
    const leader = totals[0] >= totals[1] ? players[0] : players[1];
    banner = diff === 0 ? 'Dead even.' : `${leader.id === me ? 'You lead' : `${leader.display_name} leads`} by ${fmtMinutes(diff)}`;
  } else if (players.length < 2) {
    banner = 'Waiting for your opponent to sign up.';
  }

  return (
    <div className="card">
      <div className="banner">{banner}</div>
      <div className="players">
        {players.map((p, i) => {
          const st = describeStatus(duel.status.find((s) => s.user_id === p.id), now);
          return (
            <div key={p.id} className="player" style={{ '--pc': playerColor(duel.profiles, p.id) }}>
              <div className="name"><span className="chip" />{p.id === me ? `${p.display_name} (you)` : p.display_name}</div>
              <div className="total">{fmtMinutes(totals[i])}</div>
              <div className="muted small">today {fmtMinutes(sum(p.id, (s) => s.day === today))}</div>
              <div className={`status ${st.kind || ''}`}><span className={st.live ? 'dot live' : 'dot'} />{st.text}</div>
            </div>
          );
        })}
      </div>
      <div className="chart" role="img" aria-label="Minutes studied per day">
        {days.map((d) => (
          <div key={d} className={`day ${d === today ? 'today' : ''}`}>
            <div className="bars">
              {players.map((p) => {
                const m = duel.scores.find((s) => s.user_id === p.id && s.day === d)?.minutes || 0;
                return <div key={p.id} className="b" style={{ height: `${(100 * m) / maxDay}%`, '--pc': playerColor(duel.profiles, p.id) }} title={`${p.display_name}: ${fmtMinutes(m)}`} />;
              })}
            </div>
            <div className="dlabel">{new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'narrow', timeZone: 'UTC' })}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

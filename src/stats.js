// Standings from the daily_scores rows: totals, daily winners, best days, streaks.
// Pure (no React, no network) so it can be unit-tested.

// days: every competition day 'YYYY-MM-DD'; today: the current Pacific day.
export function standings(profiles, scores, days, today) {
  const ids = profiles.map((p) => p.id);
  const minutes = (id, d) => scores.find((s) => s.user_id === id && s.day === d)?.minutes || 0;
  const blocks = (id, d) => scores.find((s) => s.user_id === id && s.day === d)?.blocks || 0;
  const over = today > days[days.length - 1];

  const players = Object.fromEntries(ids.map((id) => [id, {
    id, total: 0, daysWon: 0, bestDay: null, bestMinutes: 0, blocks: 0,
    streak: 0, longestStreak: 0, activeDays: 0,
  }]));
  const dayResults = [];

  for (const d of days) {
    if (d > today) break;
    const complete = d < today;
    const row = { day: d, complete, minutes: {}, winner: null, tie: false };
    for (const id of ids) {
      const m = minutes(id, d);
      const p = players[id];
      row.minutes[id] = m;
      p.total += m;
      p.blocks += blocks(id, d);
      if (m > p.bestMinutes) { p.bestMinutes = m; p.bestDay = d; }
      if (m > 0) {
        p.activeDays += 1;
        p.streak += 1;
        p.longestStreak = Math.max(p.longestStreak, p.streak);
      } else if (complete) {
        p.streak = 0; // today without study yet doesn't break a streak until the day is over
      }
    }
    if (complete && ids.length === 2) {
      const [a, b] = ids.map((id) => row.minutes[id]);
      if (a > b) row.winner = ids[0];
      else if (b > a) row.winner = ids[1];
      else if (a > 0) row.tie = true;
      if (row.winner) players[row.winner].daysWon += 1;
    }
    dayResults.push(row);
  }

  let leader = null;
  let margin = 0;
  if (ids.length === 2) {
    const [a, b] = ids.map((id) => players[id].total);
    margin = Math.abs(a - b);
    if (a !== b) leader = a > b ? ids[0] : ids[1];
  }
  const elapsedDays = dayResults.length || 1;
  for (const p of Object.values(players)) p.avgPerDay = p.total / elapsedDays;

  return { players, dayResults, leader, margin, over, tie: ids.length === 2 && !leader };
}

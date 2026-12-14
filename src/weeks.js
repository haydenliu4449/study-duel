// Weeks run Sunday → Saturday, by Pacific calendar day ('YYYY-MM-DD' strings throughout).
export function addDays(day, n) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const weekday = (day) => new Date(`${day}T12:00:00Z`).getUTCDay(); // 0 = Sunday
export const weekStart = (day) => addDays(day, -weekday(day));
export const weekDays = (start) => Array.from({ length: 7 }, (_, i) => addDays(start, i));

const md = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
export function weekLabel(start) {
  const end = addDays(start, 6);
  return start.slice(5, 7) === end.slice(5, 7) ? `${md(start)} – ${Number(end.slice(8))}` : `${md(start)} – ${md(end)}`;
}

// Totals for one week. Players: profiles. scores: daily_scores rows (any days).
export function weekSummary(profiles, scores, start, today) {
  const days = weekDays(start);
  const elapsed = Math.max(1, days.filter((d) => d <= today).length);
  const inWeek = scores.filter((s) => s.day >= days[0] && s.day <= days[6]);
  const players = {};
  for (const p of profiles) {
    const rows = inWeek.filter((s) => s.user_id === p.id);
    const perDay = Object.fromEntries(days.map((d) => [d, rows.find((r) => r.day === d)?.minutes || 0]));
    const total = Object.values(perDay).reduce((a, b) => a + b, 0);
    let bestDay = null;
    for (const d of days) if (perDay[d] > 0 && (!bestDay || perDay[d] > perDay[bestDay])) bestDay = d;
    players[p.id] = {
      total,
      perDay,
      bestDay,
      bestMinutes: bestDay ? perDay[bestDay] : 0,
      avgPerDay: total / elapsed,
      activeDays: days.filter((d) => perDay[d] > 0).length,
      blocks: rows.reduce((a, r) => a + (r.blocks || 0), 0),
    };
  }
  const groupTotal = Object.values(players).reduce((a, p) => a + p.total, 0);
  return { days, players, groupTotal, elapsed };
}

// Earliest week with any data (for "previous week" navigation).
export function firstWeek(scores, today) {
  const first = scores.reduce((m, s) => (s.day < m ? s.day : m), today);
  return weekStart(first);
}

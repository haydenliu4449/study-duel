import assert from 'node:assert/strict';
import test from 'node:test';
import { weekStart, weekDays, weekLabel, weekSummary, firstWeek, addDays } from '../src/weeks.js';

test('weeks run Sunday to Saturday', () => {
  assert.equal(weekStart('2026-12-13'), '2026-12-13'); // Sunday
  assert.equal(weekStart('2026-12-19'), '2026-12-13'); // Saturday, same week
  assert.equal(weekStart('2026-12-20'), '2026-12-20'); // next Sunday = new week
  assert.equal(weekStart('2026-12-12'), '2026-12-06');
  assert.equal(weekStart('2027-01-01'), '2026-12-27'); // across the year end
  assert.deepEqual(weekDays('2026-12-27').slice(-2), ['2027-01-01', '2027-01-02']);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('labels', () => {
  assert.equal(weekLabel('2026-12-13'), 'Dec 13 – 19');
  assert.equal(weekLabel('2026-11-29'), 'Nov 29 – Dec 5');
});

test('summary: only that week, any number of people, averages over elapsed days', () => {
  const P = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const S = [
    { user_id: 'a', day: '2026-12-12', minutes: 999, blocks: 9 }, // previous week
    { user_id: 'a', day: '2026-12-13', minutes: 60, blocks: 2 },
    { user_id: 'a', day: '2026-12-15', minutes: 120, blocks: 4 },
    { user_id: 'b', day: '2026-12-14', minutes: 30, blocks: 1 },
    { user_id: 'a', day: '2026-12-20', minutes: 999, blocks: 9 }, // next week
  ];
  const w = weekSummary(P, S, '2026-12-13', '2026-12-15');
  assert.equal(w.players.a.total, 180);
  assert.equal(w.players.a.bestDay, '2026-12-15');
  assert.equal(w.players.a.blocks, 6);
  assert.equal(w.players.a.activeDays, 2);
  assert.equal(w.elapsed, 3);
  assert.equal(w.players.a.avgPerDay, 60);
  assert.equal(w.players.b.total, 30);
  assert.equal(w.players.c.total, 0);
  assert.equal(w.players.c.bestDay, null);
  assert.equal(w.groupTotal, 210);
  // a finished week averages over all 7 days
  assert.equal(weekSummary(P, S, '2026-12-06', '2026-12-15').elapsed, 7);
});

test('first week with data', () => {
  assert.equal(firstWeek([{ day: '2026-12-05' }, { day: '2026-12-10' }], '2026-12-15'), '2026-11-29');
  assert.equal(firstWeek([], '2026-12-15'), '2026-12-13');
});

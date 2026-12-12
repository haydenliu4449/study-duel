// Run: npm test   (plain Node, no dependencies)
import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../src/timer.js';

const S = { ...T.DEFAULT_SETTINGS };
const MIN = T.MIN;

// Run the tick loop every `step` ms from t0 to t1, collecting events and signals.
function run(state, t0, t1, step = 1000, settings = S, onPrompt = null) {
  const events = [];
  const signals = [];
  let s = state;
  for (let t = t0; t <= t1; t += step) {
    const r = T.tick(s, settings, t);
    s = r.state;
    events.push(...r.events);
    signals.push(...r.signals);
    if (onPrompt && r.signals.includes('checkin')) {
      const a = onPrompt(s, t);
      if (a) { s = a.state; events.push(...a.events); }
    }
  }
  return { state: s, events, signals };
}
const types = (evs) => evs.map((e) => e.type);
const count = (evs, type) => evs.filter((e) => e.type === type).length;

test('a full focus block sends 25 heartbeats, then starts a short break', () => {
  let r = T.startNext(T.newState(), S, 0);
  assert.deepEqual(types(r.events), ['phase_start']);
  const out = run(r.state, 0, 25 * MIN + 2000);
  assert.equal(count(out.events, 'heartbeat'), 25);
  assert.equal(out.state.phase, 'short_break');
  assert.equal(out.state.status, 'running');
  assert.equal(out.state.focusDone, 1);
  const iEnd = out.events.findIndex((e) => e.type === 'end');
  assert.ok(out.events.slice(0, iEnd).filter((e) => e.type === 'heartbeat').length === 25, 'all heartbeats precede end');
});

test('heartbeats are per running minute: pausing stops them', () => {
  let s = T.startNext(T.newState(), S, 0).state;
    let r = run(s, 0, 5 * MIN);
  assert.equal(count(r.events, 'heartbeat'), 5);
  s = T.pause(r.state, 5 * MIN + 10).state;
  r = run(s, 5 * MIN + 10, 30 * MIN);
  assert.equal(count(r.events, 'heartbeat'), 0);
  s = T.resume(r.state, 30 * MIN).state;
  assert.equal(Math.round(T.remaining(s, 30 * MIN) / 1000), 20 * 60); // paused time not counted
  r = run(s, 30 * MIN, 32 * MIN + 500);
  assert.equal(count(r.events, 'heartbeat'), 2);
});

test('a late tick (sleeping laptop) sends one heartbeat, not a burst', () => {
  let s = T.startNext(T.newState(), S, 0).state;
  const r = T.tick(s, S, 10 * MIN + 5);
  assert.equal(count(r.events, 'heartbeat'), 1);
  assert.equal(r.state.hbSent, 10);
});

test('every 4th break is long; break end returns to idle focus', () => {
  let s = T.newState();
  let t = 0;
  for (let i = 1; i <= 4; i++) {
    s = T.startNext(s, S, t).state;
        t += 25 * MIN;
    s = T.tick(s, S, t).state;
    assert.equal(s.phase, i === 4 ? 'long_break' : 'short_break');
    t += (i === 4 ? 15 : 5) * MIN;
    const r = T.tick(s, S, t);
    s = r.state;
    assert.ok(r.signals.includes('break_done'));
    assert.equal(s.status, 'idle');
    assert.equal(s.phase, 'focus');
  }
});

test('skip break starts focus immediately; end block goes idle', () => {
  let s = T.startNext(T.newState(), S, 0).state;
  s = T.tick(s, S, 25 * MIN).state;
  const r = T.skipBreak(s, S, 25 * MIN + 1000);
  assert.deepEqual(types(r.events), ['end', 'phase_start']);
  assert.equal(r.state.phase, 'focus');
  assert.equal(r.state.status, 'running');
  const e = T.endFocus(r.state, 30 * MIN);
  assert.equal(e.events[0].data.reason, 'ended_early');
  assert.equal(e.state.status, 'idle');
});


test('no check-in events are ever produced', () => {
  const s = T.startNext(T.newState(), S, 0).state;
  const r = run(s, 0, 60 * MIN, 1000);
  assert.ok(r.events.every((e) => !e.type.startsWith('checkin')));
  assert.ok(!r.signals.includes('checkin'));
});

test('choose a phase while idle, then start it', () => {
  let s = T.selectPhase(T.newState(), 'long_break').state;
  assert.equal(s.phase, 'long_break');
  const r = T.startNext(s, S, 0);
  assert.equal(r.state.phase, 'long_break');
  assert.equal(r.state.durationMs, 15 * MIN);
  assert.equal(T.selectPhase(r.state, 'focus').state.phase, 'long_break', 'no change while running');
});

test('switch from a running focus block to a break: ends the block, credits kept, cycle not advanced', () => {
  let s = T.startNext(T.newState(), S, 0).state;
  let r = run(s, 0, 12 * MIN);
  assert.equal(count(r.events, 'heartbeat'), 12);
  const sw = T.switchTo(r.state, 'short_break', S, 12 * MIN + 500);
  assert.deepEqual(types(sw.events), ['end', 'phase_start']);
  assert.equal(sw.events[0].phase, 'focus');
  assert.equal(sw.events[0].data.reason, 'switched');
  assert.equal(sw.state.phase, 'short_break');
  assert.equal(sw.state.status, 'running');
  assert.equal(sw.state.focusDone, 0);
  assert.notEqual(sw.state.blockId, r.state.blockId);
  // the break runs out normally, then the app is idle on focus
  const after = run(sw.state, 12 * MIN + 500, 18 * MIN);
  assert.equal(after.state.status, 'idle');
  assert.equal(after.state.phase, 'focus');
});

test('switch from a paused break straight into focus', () => {
  let s = T.switchTo(T.newState(), 'short_break', S, 0).state;
  s = T.pause(s, 60_000).state;
  const sw = T.switchTo(s, 'focus', S, 90_000);
  assert.equal(sw.state.phase, 'focus');
  assert.equal(sw.state.status, 'running');
  assert.equal(T.remaining(sw.state, 90_000), 25 * MIN);
});

test('stopwatch: counts up with no end, one heartbeat per minute for 3 hours', () => {
  let s = T.selectPhase(T.newState(), 'stopwatch').state;
  assert.equal(T.modeKey(s), 'stopwatch');
  const st = T.startNext(s, S, 0);
  assert.equal(st.events[0].data.mode, 'stopwatch');
  assert.equal(st.events[0].phase, 'focus', 'scored like a focus block');
  const r = run(st.state, 0, 3 * 60 * MIN + 500, 5000);
  assert.equal(count(r.events, 'heartbeat'), 180);
  assert.equal(count(r.events, 'end'), 0, 'never finishes on its own');
  assert.equal(r.state.status, 'running');
  assert.equal(r.signals.length, 0);
});

test('stopwatch: pause stops it; Stop ends it and keeps stopwatch selected', () => {
  let s = T.startNext(T.selectPhase(T.newState(), 'stopwatch').state, S, 0).state;
  s = run(s, 0, 20 * MIN).state;
  s = T.pause(s, 20 * MIN).state;
  assert.equal(count(run(s, 20 * MIN, 50 * MIN).events, 'heartbeat'), 0);
  s = T.resume(s, 50 * MIN).state;
  assert.equal(Math.round(T.elapsed(s, 51 * MIN) / MIN), 21);
  const e = T.endFocus(s, 51 * MIN);
  assert.equal(e.events[0].data.reason, 'ended_early');
  assert.equal(e.events[0].data.elapsed_s, 21 * 60);
  assert.equal(e.state.status, 'idle');
  assert.equal(T.modeKey(e.state), 'stopwatch');
  assert.equal(e.state.focusDone, 0, 'a stopwatch does not advance the pomodoro cycle');
});

test('switch from a break to the stopwatch and from the stopwatch to focus', () => {
  let s = T.switchTo(T.newState(), 'short_break', S, 0).state;
  s = T.switchTo(s, 'stopwatch', S, 60_000).state;
  assert.equal(T.modeKey(s), 'stopwatch');
  assert.equal(s.status, 'running');
  s = T.switchTo(s, 'focus', S, 120_000).state;
  assert.equal(T.modeKey(s), 'focus');
  assert.equal(T.remaining(s, 120_000), 25 * MIN);
});

test('focus longer than 90 minutes', () => {
  const s = T.startNext(T.newState(), { ...S, focusMin: 150 }, 0).state;
  const r = run(s, 0, 150 * MIN + 1000, 10_000);
  assert.equal(count(r.events, 'heartbeat'), 150);
  assert.equal(r.state.phase, 'short_break');
});

test('clock format: mm:ss under an hour, h:mm:ss from an hour', () => {
  assert.equal(T.fmt(25 * MIN), '25:00');
  assert.equal(T.fmt(150 * MIN), '2:30:00');
  assert.equal(T.fmt(3_599_400, Math.floor), '59:59');
  assert.equal(T.fmt(3_661_900, Math.floor), '1:01:01');
});

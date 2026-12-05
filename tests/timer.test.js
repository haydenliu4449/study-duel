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
  const out = run(r.state, 0, 25 * MIN + 2000, 1000, S, (s, t) => T.answerCheckin(s, t + 1500));
  assert.equal(count(out.events, 'heartbeat'), 25);
  assert.equal(count(out.events, 'checkin_missed'), 0);
  assert.equal(out.state.phase, 'short_break');
  assert.equal(out.state.status, 'running');
  assert.equal(out.state.focusDone, 1);
  const iEnd = out.events.findIndex((e) => e.type === 'end');
  assert.ok(out.events.slice(0, iEnd).filter((e) => e.type === 'heartbeat').length === 25, 'all heartbeats precede end');
});

test('heartbeats are per running minute: pausing stops them', () => {
  let s = T.startNext(T.newState(), S, 0).state;
  s = { ...s, checkins: [] };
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
  let s = { ...T.startNext(T.newState(), S, 0).state, checkins: [] };
  const r = T.tick(s, S, 10 * MIN + 5);
  assert.equal(count(r.events, 'heartbeat'), 1);
  assert.equal(r.state.hbSent, 10);
});

test('missed check-in: recorded with its prompt id, and the block pauses', () => {
  let s = { ...T.startNext(T.newState(), S, 0).state, checkins: [3 * MIN] };
  const r = run(s, 0, 3 * MIN + 95_000);
  const prompt = r.events.find((e) => e.type === 'checkin_prompt');
  const missed = r.events.find((e) => e.type === 'checkin_missed');
  assert.ok(prompt && prompt.id);
  assert.equal(missed.ref, prompt.id);
  assert.equal(r.state.status, 'paused');
  assert.equal(r.events.at(-1).type, 'pause');
  assert.equal(r.events.at(-1).data.reason, 'missed_checkin');
  assert.ok(r.signals.includes('missed'));
});

test('answered check-in carries ref and reaction time', () => {
  let s = { ...T.startNext(T.newState(), S, 0).state, checkins: [3 * MIN] };
  let r = run(s, 0, 3 * MIN);
  const prompt = r.events.find((e) => e.type === 'checkin_prompt');
  const a = T.answerCheckin(r.state, 3 * MIN + 4200);
  assert.equal(a.events[0].type, 'checkin_ok');
  assert.equal(a.events[0].ref, prompt.id);
  assert.equal(a.events[0].block_id, prompt.block_id);
  assert.equal(a.events[0].data.reaction_ms, 4200);
  assert.equal(a.state.pending, null);
});

test('every 4th break is long; break end returns to idle focus', () => {
  let s = T.newState();
  let t = 0;
  for (let i = 1; i <= 4; i++) {
    s = T.startNext(s, S, t).state;
    s = { ...s, checkins: [] };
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
  let s = { ...T.startNext(T.newState(), S, 0).state, checkins: [] };
  s = T.tick(s, S, 25 * MIN).state;
  const r = T.skipBreak(s, S, 25 * MIN + 1000);
  assert.deepEqual(types(r.events), ['end', 'phase_start']);
  assert.equal(r.state.phase, 'focus');
  assert.equal(r.state.status, 'running');
  const e = T.endFocus(r.state, 30 * MIN);
  assert.equal(e.events[0].data.reason, 'ended_early');
  assert.equal(e.state.status, 'idle');
});

test('check-ins land inside the block, at least 3 min apart', () => {
  for (let i = 0; i < 2000; i++) {
    const c = T.pickCheckins(25 * MIN);
    assert.ok(c.length >= 1 && c.length <= 2);
    for (const x of c) assert.ok(x >= 0.12 * 25 * MIN && x <= 0.88 * 25 * MIN);
    if (c.length === 2) assert.ok(c[1] - c[0] >= 3 * MIN);
  }
});

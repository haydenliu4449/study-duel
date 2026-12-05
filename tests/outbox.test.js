import assert from 'node:assert/strict';
import test from 'node:test';
import { createOutbox } from '../src/outbox.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test('offline: events wait in order, survive a reload, then send once with original times', async () => {
  const storage = mem();
  let t = 1_000_000;
  let online = false;
  const sent = [];
  const insert = async (ev) => {
    if (!online) return { error: { message: 'TypeError: Failed to fetch', code: '' }, status: 0 };
    sent.push(ev);
    return { error: null, status: 201, data: [{ received_at: new Date(t).toISOString() }] };
  };
  let ob = createOutbox({ key: 'q', insert, storage, now: () => t });
  await ob.add([{ type: 'heartbeat' }]);
  t += 60_000;
  await ob.add([{ type: 'heartbeat' }]);
  assert.equal(ob.pending, 2);
  // reload the page
  ob = createOutbox({ key: 'q', insert, storage, now: () => t });
  assert.equal(ob.pending, 2);
  online = true;
  t += 120_000;
  await ob.flush(true);
  assert.equal(ob.pending, 0);
  assert.deepEqual(sent.map((e) => e.data.queued_at), [1_000_000, 1_060_000]);
});

test('a duplicate (already delivered, response lost) is treated as delivered', async () => {
  const insert = async () => ({ error: { code: '23505', message: 'duplicate key' }, status: 409 });
  const ob = createOutbox({ key: 'q', insert, storage: mem(), now: () => 0 });
  await ob.add([{ type: 'pause' }]);
  assert.equal(ob.pending, 0);
});

test('a permanent error drops the event instead of blocking the queue', async () => {
  const sent = [];
  const insert = async (ev) => {
    if (ev.type === 'bad') return { error: { code: '23514', message: 'check violation' }, status: 400 };
    sent.push(ev.type);
    return { error: null, status: 201, data: [] };
  };
  let state;
  const ob = createOutbox({ key: 'q', insert, storage: mem(), now: () => 0, onChange: (s) => { state = s; } });
  await ob.add([{ type: 'bad' }, { type: 'pause' }]);
  assert.deepEqual(sent, ['pause']);
  assert.equal(state.error, null);
});

test('backoff: no retry before the wait is over unless forced', async () => {
  let calls = 0;
  let t = 0;
  const insert = async () => { calls += 1; return { error: { message: 'x', code: '' }, status: 0 }; };
  const ob = createOutbox({ key: 'q', insert, storage: mem(), now: () => t });
  await ob.add([{ type: 'pause' }]);
  assert.equal(calls, 1);
  await ob.flush();
  assert.equal(calls, 1);
  t += 2_500;
  await ob.flush();
  assert.equal(calls, 2);
});

test('clock offset learned from the server is applied to new events', async () => {
  let t = 10_000;
  const sent = [];
  const insert = async (ev) => { sent.push(ev); return { error: null, status: 201, data: [{ received_at: new Date(t + 5_000).toISOString() }] }; };
  const ob = createOutbox({ key: 'q', insert, storage: mem(), now: () => t });
  await ob.add([{ type: 'pause' }]);
  await ob.add([{ type: 'resume' }]);
  assert.equal(sent[1].data.queued_at, t + 5_000);
});

test('insert errors that are not network errors never block or loop the queue', async () => {
  let calls = 0;
  const insert = async () => { calls += 1; return { error: { code: '42703', message: 'column events.received_at does not exist' }, status: 400 }; };
  const ob = createOutbox({ key: 'q', insert, storage: mem(), now: () => 0 });
  await ob.add([{ type: 'heartbeat' }, { type: 'heartbeat' }]);
  assert.equal(calls, 2);
  assert.equal(ob.pending, 0);
});

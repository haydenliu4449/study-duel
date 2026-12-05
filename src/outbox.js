// Offline buffer. Every event is saved on this device first, then sent in order. If the network
// is down the events wait (surviving reloads) and are retried with backoff; each carries the time
// it happened so the server can credit it at the right time (see events_guard in schema.sql).
// Every event has its own id, so a retry after a lost response can never count twice.

const MAX_QUEUE = 3000;

export function isTransient(error, status) {
  if (!error) return false;
  if (!status || status >= 500 || status === 401 || status === 408 || status === 429) return true;
  return !error.code || String(error.code).startsWith('PGRST3'); // fetch failure / expired login
}

export function createOutbox({ key, insert, onChange, storage = globalThis.localStorage, now = () => Date.now() }) {
  let queue = [];
  try { queue = JSON.parse(storage.getItem(key)) || []; } catch { queue = []; }
  let offset = Number(storage.getItem(`${key}-offset`)) || 0; // server clock − device clock, ms
  let busy = false;
  let failures = 0;
  let retryAt = 0;
  let lastError = null;

  const save = () => storage.setItem(key, JSON.stringify(queue));
  const report = () => onChange?.({ pending: queue.length, offline: failures > 0, error: lastError });

  function add(events) {
    for (const e of events) {
      queue.push({
        ...e,
        id: e.id || crypto.randomUUID(),
        data: { ...(e.data || {}), queued_at: now() + offset },
      });
    }
    if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
    save();
    report();
    return flush();
  }

  async function flush(force = false) {
    if (busy || !queue.length) return;
    if (!force && now() < retryAt) return;
    busy = true;
    try {
      while (queue.length) {
        const ev = queue[0];
        const t0 = now();
        let res;
        try {
          res = await insert(ev);
        } catch (err) {
          res = { error: { message: String(err) }, status: 0 };
        }
        const t1 = now();
        const { error, status, data } = res;
        if (error && error.code !== '23505' && isTransient(error, status)) {
          failures += 1;
          lastError = error.message;
          retryAt = now() + Math.min(60_000, 2_000 * 2 ** Math.min(failures - 1, 5));
          break;
        }
        if (error && error.code !== '23505') lastError = error.message; // permanent: drop it
        else lastError = null;
        // Learn the server's clock from a quick round trip.
        const received = data?.[0]?.received_at;
        if (received && t1 - t0 < 2_000) {
          offset = Date.parse(received) - (t0 + t1) / 2;
          storage.setItem(`${key}-offset`, String(Math.round(offset)));
        }
        failures = 0;
        retryAt = 0;
        queue.shift();
        save();
      }
    } finally {
      busy = false;
      report();
    }
  }

  return { add, flush, get pending() { return queue.length; } };
}

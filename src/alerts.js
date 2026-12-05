// Sounds (Web Audio, no files) and system notifications.
let ctx = null;

// Browsers only allow audio after a tap; call this from any button press.
export function unlockAudio() {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* no audio */ }
}

const PATTERNS = {
  checkin: [[880, 0, 0.15], [880, 0.25, 0.15], [880, 0.5, 0.15]],
  missed: [[330, 0, 0.4], [262, 0.45, 0.6]],
  done: [[523, 0, 0.2], [659, 0.22, 0.2], [784, 0.44, 0.35]],
};

export function beep(kind) {
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.02;
  for (const [freq, at, dur] of PATTERNS[kind] || PATTERNS.done) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = freq;
    o.type = 'sine';
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.exponentialRampToValueAtTime(0.3, t0 + at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0 + at);
    o.stop(t0 + at + dur + 0.05);
  }
}

export async function enableNotifications() {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.requestPermission();
}

export async function notify(title, body) {
  if (document.visibilityState === 'visible') return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, { body, tag: 'study-duel', renotify: true, requireInteraction: true });
    else new Notification(title, { body });
  } catch { /* ignore */ }
}

import { fmt, MODE_NAMES, modeKey, modeName, elapsed } from '../timer.js';
import { unlockAudio } from '../alerts.js';

export default function TimerPanel({ timer, settings }) {
  const { state, remainingMs, now } = timer;
  const tap = (fn) => () => { unlockAudio(); fn(); };
  const idle = state.status === 'idle';
  const focus = state.phase === 'focus';
  const sw = !!state.stopwatch;
  const key = modeKey(state);
  const name = modeName(state);
  const el = elapsed(state, now);

  let clockMs;
  let pct;
  if (sw) {
    clockMs = idle ? 0 : el;
    pct = idle ? 0 : 100 * ((el % 3_600_000) / 3_600_000); // bar fills once per hour
  } else {
    const total = state.durationMs || 1;
    clockMs = idle
      ? (focus ? settings.focusMin : state.phase === 'short_break' ? settings.shortBreakMin : settings.longBreakMin) * 60000
      : remainingMs;
    pct = idle ? 0 : 100 * (1 - remainingMs / total);
  }

  return (
    <div className={`card timer ${focus ? 'is-focus' : 'is-break'}`}>
      <div className="modes" role="tablist" aria-label="Timer mode">
        {Object.entries(MODE_NAMES).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={key === k}
            className={`mode ${key === k ? 'on' : ''} ${k === 'focus' || k === 'stopwatch' ? 'm-focus' : 'm-break'}`}
            onClick={tap(() => {
              if (idle) return timer.selectPhase(k);
              if (k === key) return;
              if (focus && !confirm(`End this ${name.toLowerCase()} and start ${label === 'Stopwatch' ? 'a stopwatch' : `a ${label.toLowerCase()}`}? Minutes so far still count if it reached 10 min.`)) return;
              timer.switchTo(k);
            })}>
            {label}
          </button>
        ))}
      </div>
      <div className="phase">
        {name}{state.status === 'paused' ? ' · paused' : ''}
        {!sw && <span className="muted"> · {state.focusDone % settings.longBreakEvery}/{settings.longBreakEvery} this cycle</span>}
        {sw && <span className="muted"> · counts up, no limit</span>}
      </div>
      <div className="clock">{fmt(clockMs, sw ? Math.floor : Math.ceil)}</div>
      <div className="bar"><div style={{ width: `${pct}%` }} /></div>

      <input className="label-input" placeholder="What are you studying? (e.g. Orgo ch. 12)"
        value={state.label} maxLength={60} onChange={(e) => timer.setLabel(e.target.value)} />

      <div className="buttons">
        {idle && <button className="primary big" onClick={tap(timer.start)}>Start {name.toLowerCase()}</button>}
        {state.status === 'running' && <button className="big" onClick={tap(timer.pause)}>Pause</button>}
        {state.status === 'paused' && <button className="primary big" onClick={tap(timer.resume)}>Resume</button>}
        {!idle && focus && (
          <button onClick={tap(() => confirm(sw
            ? 'Stop the stopwatch? The time counts if it reached 10 min.'
            : 'End this focus block now? Minutes so far still count if the block reached 10 min.') && timer.endFocus())}>
            {sw ? 'Stop' : 'End block'}
          </button>
        )}
        {!idle && !focus && <button onClick={tap(timer.skipBreak)}>Skip break</button>}
      </div>
      {!idle && focus && <p className="muted small">Each minute counts once the server receives it. Keep this app open on screen.</p>}
      {timer.sync.offline && timer.sync.pending > 0 && (
        <p className="note">Offline: {timer.sync.pending} update{timer.sync.pending === 1 ? '' : 's'} saved on this device. Keep studying; they’ll sync when you’re back online (anything from the last 3 h still counts, marked “synced late”).</p>
      )}
      {!timer.sync.offline && timer.sync.error && <p className="note">Server refused an update: {timer.sync.error}</p>}
    </div>
  );
}

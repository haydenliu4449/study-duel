import { fmt, PHASE_NAMES, CHECKIN_TIMEOUT_MS } from '../timer.js';
import { unlockAudio } from '../alerts.js';

export default function TimerPanel({ timer, settings }) {
  const { state, remainingMs, now } = timer;
  const tap = (fn) => () => { unlockAudio(); fn(); };
  const idle = state.status === 'idle';
  const focus = state.phase === 'focus';
  const total = state.durationMs || 1;
  const pct = idle ? 0 : 100 * (1 - remainingMs / total);
  const showMs = idle
    ? (focus ? settings.focusMin : state.phase === 'short_break' ? settings.shortBreakMin : settings.longBreakMin) * 60000
    : remainingMs;

  return (
    <div className={`card timer ${focus ? 'is-focus' : 'is-break'}`}>
      <div className="phase">
        {PHASE_NAMES[state.phase]}{state.status === 'paused' ? ' · paused' : ''}
        <span className="muted"> · {state.focusDone % settings.longBreakEvery}/{settings.longBreakEvery} this cycle</span>
      </div>
      <div className="clock">{fmt(showMs)}</div>
      <div className="bar"><div style={{ width: `${pct}%` }} /></div>

      <input className="label-input" placeholder="What are you studying? (e.g. Orgo ch. 12)"
        value={state.label} maxLength={60} onChange={(e) => timer.setLabel(e.target.value)} />

      <div className="buttons">
        {idle && <button className="primary big" onClick={tap(timer.start)}>Start {PHASE_NAMES[state.phase].toLowerCase()}</button>}
        {state.status === 'running' && <button className="big" onClick={tap(timer.pause)}>Pause</button>}
        {state.status === 'paused' && <button className="primary big" onClick={tap(timer.resume)}>Resume</button>}
        {!idle && focus && <button onClick={tap(() => confirm('End this focus block now? Minutes so far still count if the block reached 10 min.') && timer.endFocus())}>End block</button>}
        {!idle && !focus && <button onClick={tap(timer.skipBreak)}>Skip break</button>}
      </div>
      {!idle && focus && <p className="muted small">Each minute counts once the server receives it. Keep this app open on screen.</p>}
      {timer.netError && <p className="note">Can’t reach the server: {timer.netError}. Minutes aren’t counting until it reconnects.</p>}

    </div>
  );
}

export function CheckinModal({ timer }) {
  const { state, now } = timer;
  if (!state.pending) return null;
  const left = Math.max(0, Math.ceil((CHECKIN_TIMEOUT_MS - (now - state.pending.at)) / 1000));
  return (
    <div className="modal-back">
      <div className="modal">
        <h2>Still studying?</h2>
        <p>{left} s to answer</p>
        <button className="primary big" onClick={() => { unlockAudio(); timer.answer(); }}>I’m here</button>
      </div>
    </div>
  );
}

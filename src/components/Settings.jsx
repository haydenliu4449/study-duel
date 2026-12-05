import { useRef, useState } from 'react';
import { supabase } from '../supabase.js';
import { enableNotifications } from '../alerts.js';
import { PRESETS, playerColor } from '../colors.js';

export default function Settings({ settings, setSettings, timerIdle, duel, userId }) {
  const current = playerColor(duel.profiles, userId);
  const [colorErr, setColorErr] = useState(null);
  const [draft, setDraft] = useState(null);
  const debounce = useRef(null);
  async function setColor(color) {
    const { error } = await supabase.from('profiles').update({ color }).eq('id', userId);
    setColorErr(error ? (/color/.test(error.message) ? 'Run the color update in Supabase first (see README).' : error.message) : null);
    duel.refresh();
  }
  const [perm, setPerm] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
  const num = (k, min, max) => (
    <label>{
      { focusMin: 'Focus (min)', shortBreakMin: 'Short break (min)', longBreakMin: 'Long break (min)', longBreakEvery: 'Long break every N blocks' }[k]
    }
      <input type="number" min={min} max={max} value={settings[k]} disabled={!timerIdle}
        onChange={(e) => setSettings({ ...settings, [k]: Math.min(max, Math.max(min, Number(e.target.value) || min)) })} />
    </label>
  );
  return (
    <div className="card settings">
      <h3 style={{ marginTop: 0 }}>Your color</h3>
      <p className="muted small">Shown on both of your devices: your scoreboard card, chart bars, history and timer.</p>
      <div className="swatches">
        {PRESETS.map((c) => (
          <button key={c} aria-label={c} className={`swatch ${c.toLowerCase() === current.toLowerCase() ? 'on' : ''}`}
            style={{ background: c }} onClick={() => setColor(c)} />
        ))}
        <input type="color" value={draft || current} title="Custom color" onChange={(e) => {
          const c = e.target.value;
          setDraft(c);
          clearTimeout(debounce.current);
          debounce.current = setTimeout(() => { setColor(c).then(() => setDraft(null)); }, 500);
        }} />
      </div>
      {colorErr && <p className="note">{colorErr}</p>}
      <h3>Timer</h3>
      {!timerIdle && <p className="muted small">Durations can be changed between blocks.</p>}
      {num('focusMin', 10, 90)}
      {num('shortBreakMin', 1, 30)}
      {num('longBreakMin', 5, 60)}
      {num('longBreakEvery', 2, 8)}
      <label className="check"><input type="checkbox" checked={settings.autoStartBreaks}
        onChange={(e) => setSettings({ ...settings, autoStartBreaks: e.target.checked })} /> Start breaks automatically</label>
      <label className="check"><input type="checkbox" checked={settings.sound}
        onChange={(e) => setSettings({ ...settings, sound: e.target.checked })} /> Sounds</label>
      <div>
        Notifications: <strong>{perm}</strong>{' '}
        {perm === 'default' && <button onClick={async () => setPerm(await enableNotifications())}>Enable</button>}
      </div>
      <h3>Rules</h3>
      <ul className="rules small">
        <li>Only focus time counts: one minute per minute the server receives from your running timer.</li>
        <li>Once or twice per block you’ll be asked “Still studying?”. Miss it (90 s) and the block pauses, and the minutes since your last answered check-in in that block don’t count.</li>
        <li>A focus block counts only if it earns at least 10 minutes. Daily cap 14 h. Days are Pacific time.</li>
        <li>Nothing can be edited or deleted after the fact, and both of you can see every block.</li>
        <li>Keep the app open on screen during focus; a phone stops it in the background.</li>
      </ul>
      <button onClick={() => supabase.auth.signOut()}>Sign out</button>
    </div>
  );
}

import { useRef, useState } from 'react';
import { supabase } from '../supabase.js';
import { enableNotifications } from '../alerts.js';
import { PRESETS, playerColor } from '../colors.js';
import Companion from './Companion.jsx';
import { COMPANIONS, companionOf, growth } from '../companion.js';
import { allTimeMinutes } from './PlayerCompanion.jsx';

export default function Settings({ settings, setSettings, timerIdle, duel, userId }) {
  const current = playerColor(duel.profiles, userId);
  const [colorErr, setColorErr] = useState(null);
  const me = duel.profiles.find((p) => p.id === userId);
  const myCompanion = companionOf(me);
  const myMinutes = allTimeMinutes(duel, userId);
  const [petName, setPetName] = useState(null);
  const [profileErr, setProfileErr] = useState(null);
  async function saveProfile(patch) {
    const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
    setProfileErr(error ? (/companion/.test(error.message) ? 'Run the latest schema.sql in Supabase first.' : error.message) : null);
    duel.refresh();
  }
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
      <NumberField value={settings[k]} min={min} max={max} disabled={!timerIdle}
        onCommit={(v) => setSettings((cur) => ({ ...cur, [k]: v }))} />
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
      <h3>Your companion</h3>
      <p className="muted small">Grows with all of your study time (it keeps growing after the duel). Both of you see it on the scoreboard.</p>
      <div className="companion-pick">
        {Object.entries(COMPANIONS).map(([k, label]) => (
          <button key={k} className={myCompanion === k ? 'on' : ''} onClick={() => saveProfile({ companion: k })}>
            <Companion kind={k} stage={growth(k, myMinutes).stage} color={current} size={72} />
            {label}
          </button>
        ))}
      </div>
      <label>Name (optional)
        <input value={petName ?? me?.companion_name ?? ''} maxLength={20} placeholder={myCompanion === 'dog' ? 'e.g. Biscuit' : 'e.g. Oakley'}
          onChange={(e) => setPetName(e.target.value)}
          onBlur={() => { if (petName !== null) { saveProfile({ companion_name: petName.trim() || null }); setPetName(null); } }}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} style={{ maxWidth: 180 }} />
      </label>
      {profileErr && <p className="note">{profileErr}</p>}
      <h3>Timer</h3>
      {!timerIdle && <p className="muted small">Durations can be changed between blocks.</p>}
      {num('focusMin', 10, 999)}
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
        <li>If you lose internet, keep going: minutes are saved on the device and sync when you’re back (up to 3 h late, marked “synced late”).</li>
        <li>A focus block counts only if it earns at least 10 minutes. Days are Pacific time.</li>
        <li>Nothing can be edited or deleted after the fact, and both of you can see every block.</li>
        <li>Keep the app open on screen during focus; a phone stops it in the background.</li>
      </ul>
      <button onClick={() => supabase.auth.signOut()}>Sign out</button>
    </div>
  );
}

// Lets you type freely (e.g. clear the box, then "45"); the range is applied only when you leave
// the box or press Enter, so partial input like "4" isn't snapped to the minimum mid-typing.
function NumberField({ value, min, max, disabled, onCommit }) {
  const [draft, setDraft] = useState(null);
  const commit = () => {
    if (draft === null) return;
    const n = Math.round(Number(draft));
    if (draft.trim() !== '' && Number.isFinite(n)) onCommit(Math.min(max, Math.max(min, n)));
    setDraft(null);
  };
  return (
    <input type="number" inputMode="numeric" min={min} max={max} disabled={disabled}
      value={draft ?? value}
      onChange={(e) => {
        const v = e.target.value;
        setDraft(v);
        // Arrow buttons / a complete in-range value apply immediately.
        const n = Number(v);
        if (v !== '' && Number.isInteger(n) && n >= min && n <= max) onCommit(n);
      }}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
  );
}

import { useEffect, useState } from 'react';
import { supabase, configured } from './supabase.js';
import { COMPETITION, APP_NAME } from './config.js';
import { trackerMode } from './mode.js';
import { weekStart, weekLabel, addDays } from './weeks.js';
import Board from './components/Board.jsx';
import Weeks from './components/Weeks.jsx';
import { standings } from './stats.js';
import { daysOfCompetition } from './useDuel.js';
import { fmtMinutes } from './timer.js';
import { useTimer, useSettings } from './useTimer.js';
import { useDuel } from './useDuel.js';
import Auth from './components/Auth.jsx';
import NameSetup from './components/NameSetup.jsx';
import TimerPanel from './components/TimerPanel.jsx';
import Scoreboard from './components/Scoreboard.jsx';
import History from './components/History.jsx';
import Settings from './components/Settings.jsx';
import Results from './components/Results.jsx';
import ManualTime, { PendingForMe } from './components/ManualTime.jsx';
import { todayPacific } from './useDuel.js';
import { playerColor, textOn } from './colors.js';

export default function App() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    if (!configured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!configured) return <div className="card auth"><h1>{APP_NAME}</h1><p>Supabase isn’t configured yet: set the URL and anon key in <code>src/config.js</code>.</p></div>;
  if (session === undefined) return <div className="card auth muted">Loading…</div>;
  if (!session) return <Auth />;
  return <Signedin key={session.user.id} userId={session.user.id} />;
}

function Signedin({ userId }) {
  // Before midnight Pacific after the duel's last day: the duel. From then on: the tracker.
  // Re-evaluated on every render (the timer re-renders each second), so it switches by itself.
  const tracker = trackerMode();
  const [tabState, setTab] = useState('timer');
  const tab = tracker && tabState === 'results' ? 'weeks' : !tracker && tabState === 'weeks' ? 'results' : tabState;
  const duel = useDuel({ withBlocks: tab === 'history' });
  const [settings, setSettings] = useSettings();
  const timer = useTimer(userId, settings);
  const [named, setNamed] = useState(false);

  const hasProfile = named || duel.profiles.some((p) => p.id === userId);
  const mine = () => playerColor(duel.profiles, userId);
  const waitingForMe = () => duel.manual.filter((m) => m.status === 'pending' && m.user_id !== userId).length;
  if (duel.loaded && !hasProfile) return <NameSetup userId={userId} onDone={() => { setNamed(true); duel.refresh(); }} />;

  if (tracker) {
    const start = weekStart(todayPacific());
    return (
      <div className="app" style={{ '--focus': mine(), '--on-focus': textOn(mine()) }}>
        <header>
          <div>
            <h1>{APP_NAME}</h1>
            <div className="muted small">Week of {weekLabel(start)} · resets Sunday</div>
          </div>
        </header>
        {duel.error && <p className="note">Database: {duel.error}</p>}
        <nav className="tabs">
          {[['timer', 'Timer'], ['weeks', 'Weeks'], ['history', 'History'], ['settings', 'Settings']].map(([k, l]) => (
            <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>
              {l}{k === 'history' && waitingForMe() > 0 && <span className="badge">{waitingForMe()}</span>}
            </button>
          ))}
        </nav>
        {tab === 'timer' && <DuelFinal duel={duel} me={userId} />}
        {tab === 'timer' && <PendingForMe duel={duel} me={userId} />}
        {tab === 'timer' && <TimerPanel timer={timer} settings={settings} />}
        {tab === 'timer' && <Board duel={duel} me={userId} now={timer.now} />}
        {tab === 'weeks' && <Weeks duel={duel} me={userId} />}
        {tab === 'history' && <ManualTime duel={duel} me={userId} />}
        {tab === 'history' && <History duel={duel} me={userId} />}
        {tab === 'settings' && <Settings settings={settings} setSettings={setSettings} timerIdle={timer.state.status === 'idle'} duel={duel} userId={userId} />}
      </div>
    );
  }

  const over = false;
  const daysLeft = Math.max(0, Math.ceil((new Date(`${COMPETITION.end}T23:59:59-08:00`) - timer.now) / 86400000));
  const myColor = mine();
  const waiting = waitingForMe();
  return (
    <div className="app" style={{ '--focus': myColor, '--on-focus': textOn(myColor) }}>
      <header>
        <div>
          <h1>{COMPETITION.title}</h1>
          <div className="muted small">{COMPETITION.stakes} · {daysLeft} day{daysLeft === 1 ? '' : 's'} left</div>
        </div>
      </header>
      {duel.error && <p className="note">Database: {duel.error}</p>}
      <nav className="tabs">
        {[['timer', 'Timer'], ['results', over ? '🏆 Results' : 'Results'], ['history', 'History'], ['settings', 'Settings']].map(([k, l]) => (
          <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>
            {l}{k === 'history' && waiting > 0 && <span className="badge">{waiting}</span>}
          </button>
        ))}
      </nav>
      {tab === 'timer' && over && <p className="note ended">The duel is over: new study time no longer changes the score. See Results.</p>}
      {tab === 'timer' && <PendingForMe duel={duel} me={userId} />}
      {tab === 'timer' && <TimerPanel timer={timer} settings={settings} />}
      {tab === 'timer' && <Scoreboard duel={duel} me={userId} now={timer.now} />}
      {tab === 'results' && <Results duel={duel} me={userId} />}
      {tab === 'history' && <ManualTime duel={duel} me={userId} />}
      {tab === 'history' && <History duel={duel} me={userId} />}
      {tab === 'settings' && <Settings settings={settings} setSettings={setSettings} timerIdle={timer.state.status === 'idle'} duel={duel} userId={userId} />}
    </div>
  );
}

// The duel's final result, shown on the first day after it (dismissible), then never again.
function DuelFinal({ duel, me }) {
  const [hidden, setHidden] = useState(() => localStorage.getItem('sd-duel-final-seen') === '1');
  const today = todayPacific();
  if (hidden || today !== addDays(COMPETITION.end, 1) || duel.profiles.length < 2) return null;
  const st = standings(duel.profiles.slice(0, 2), duel.scores, daysOfCompetition(), today);
  const name = (id) => (id === me ? 'You' : duel.profiles.find((p) => p.id === id)?.display_name);
  return (
    <div className="card duel-final">
      <div className="trophy">🏆</div>
      <strong>{st.tie ? 'The finals duel ended in a tie!' : `${name(st.leader)} won the finals duel by ${fmtMinutes(st.margin)}`}</strong>
      <div className="muted small">{COMPETITION.stakes}</div>
      <button className="link small" onClick={() => { localStorage.setItem('sd-duel-final-seen', '1'); setHidden(true); }}>Dismiss</button>
    </div>
  );
}

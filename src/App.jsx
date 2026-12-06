import { useEffect, useState } from 'react';
import { supabase, configured } from './supabase.js';
import { COMPETITION } from './config.js';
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

  if (!configured) return <div className="card auth"><h1>Study Duel</h1><p>Supabase isn’t configured yet: set the URL and anon key in <code>src/config.js</code>.</p></div>;
  if (session === undefined) return <div className="card auth muted">Loading…</div>;
  if (!session) return <Auth />;
  return <Signedin key={session.user.id} userId={session.user.id} />;
}

function Signedin({ userId }) {
  const over = todayPacific() > COMPETITION.end;
  const [tab, setTab] = useState(over ? 'results' : 'timer');
  const duel = useDuel({ withBlocks: tab === 'history' });
  const [settings, setSettings] = useSettings();
  const timer = useTimer(userId, settings);
  const [named, setNamed] = useState(false);

  const hasProfile = named || duel.profiles.some((p) => p.id === userId);
  if (duel.loaded && !hasProfile) return <NameSetup userId={userId} onDone={() => { setNamed(true); duel.refresh(); }} />;

  const daysLeft = Math.max(0, Math.ceil((new Date(`${COMPETITION.end}T23:59:59-08:00`) - timer.now) / 86400000));
  const mine = playerColor(duel.profiles, userId);
  const waitingForMe = duel.manual.filter((m) => m.status === 'pending' && m.user_id !== userId).length;
  return (
    <div className="app" style={{ '--focus': mine, '--on-focus': textOn(mine) }}>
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
            {l}{k === 'history' && waitingForMe > 0 && <span className="badge">{waitingForMe}</span>}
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

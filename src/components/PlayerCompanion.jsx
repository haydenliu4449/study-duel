import { useEffect, useState } from 'react';
import Companion from './Companion.jsx';
import { growth, companionOf, COMPANIONS } from '../companion.js';
import { playerColor } from '../colors.js';
import { fmtMinutes } from '../timer.js';

export const allTimeMinutes = (duel, id) =>
  duel.allScores.filter((s) => s.user_id === id).reduce((a, s) => a + s.minutes, 0);

// A player's companion with its stage caption. Celebrates (pop + onGrow message) when the stage
// is higher than the last one this device saw for that player.
export default function PlayerCompanion({ duel, profile, me, active, size = 84, onGrow, caption = true }) {
  const kind = companionOf(profile);
  const g = growth(kind, allTimeMinutes(duel, profile.id));
  const [pop, setPop] = useState(false);

  useEffect(() => {
    if (!duel.loaded) return undefined;
    const key = `sd-stage-${profile.id}-${kind}`;
    const prev = localStorage.getItem(key);
    localStorage.setItem(key, String(g.stage));
    if (prev === null || Number(prev) >= g.stage) return undefined; // first sight, or no growth
    setPop(true);
    const who = profile.id === me ? 'Your' : `${profile.display_name}’s`;
    const pet = profile.companion_name || COMPANIONS[kind].toLowerCase();
    onGrow?.(`${kind === 'dog' ? '🐶' : '🌳'} ${who} ${pet} grew into a ${g.name.toLowerCase()}!`);
    const t = setTimeout(() => setPop(false), 1300);
    return () => clearTimeout(t);
  }, [duel.loaded, g.stage, kind, profile.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const title = `${profile.companion_name || COMPANIONS[kind]}: ${g.name}`;
  return (
    <div className="pet">
      <Companion kind={kind} stage={g.stage} color={playerColor(duel.profiles, profile.id)} active={active} pop={pop} size={size} title={title} />
      {caption && (
        <div className="pet-caption">
          <div className="small">{profile.companion_name ? <><strong>{profile.companion_name}</strong> · </> : null}{g.name}</div>
          <div className="pet-bar"><div style={{ width: `${Math.round(g.progress * 100)}%` }} /></div>
          <div className="muted tiny">{g.minutesToNext === null ? 'Fully grown 🎉' : `${fmtMinutes(g.minutesToNext)} to grow`}</div>
        </div>
      )}
    </div>
  );
}

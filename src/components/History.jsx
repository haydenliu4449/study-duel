import { useState } from 'react';
import { fmtMinutes } from '../timer.js';
import { playerColor } from '../colors.js';

export default function History({ duel, me }) {
  const [who, setWho] = useState('all');
  const name = (id) => duel.profiles.find((p) => p.id === id)?.display_name || '?';
  const rows = duel.blocks.filter((b) => who === 'all' || (who === 'me' ? b.user_id === me : b.user_id !== me));
  return (
    <div className="card">
      <div className="tabs small-tabs">
        {[['all', 'Both'], ['me', 'Me'], ['them', 'Opponent']].map(([k, l]) => (
          <button key={k} className={who === k ? 'active' : ''} onClick={() => setWho(k)}>{l}</button>
        ))}
      </div>
      {rows.length === 0 && <p className="muted">No focus blocks yet.</p>}
      <ul className="history">
        {rows.map((b) => (
          <li key={b.block_id}>
            <div className="row1">
              <strong style={{ color: playerColor(duel.profiles, b.user_id) }}>{name(b.user_id)}</strong>
              <span className="muted">{new Date(b.started_at).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</span>
              <span className="credit">{fmtMinutes(b.credited_minutes)}</span>
            </div>
            <div className="row2 muted small">
              {b.label || 'no label'} · {b.heartbeats} min run · check-ins {b.answered}/{b.prompts}
              {b.median_reaction_ms != null && ` (median ${(b.median_reaction_ms / 1000).toFixed(1)} s)`}
              {b.pauses > 0 && ` · ${b.pauses} pause${b.pauses > 1 ? 's' : ''}`}
            </div>
            {b.flags?.length > 0 && <div className="flags">{b.flags.map((f) => <span key={f} className="flag">{f}</span>)}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}

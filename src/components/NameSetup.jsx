import { useState } from 'react';
import { supabase } from '../supabase.js';

export default function NameSetup({ userId, onDone }) {
  const [name, setName] = useState('');
  const [err, setErr] = useState(null);
  async function save(e) {
    e.preventDefault();
    const { error } = await supabase.from('profiles').upsert({ id: userId, display_name: name.trim() });
    if (error) setErr(error.message);
    else onDone();
  }
  return (
    <div className="card auth">
      <h2>What should the scoreboard call you?</h2>
      <form onSubmit={save}>
        <input value={name} maxLength={30} onChange={(e) => setName(e.target.value)} placeholder="Name" required autoFocus />
        <button className="primary">Save</button>
      </form>
      {err && <p className="note">{err}</p>}
    </div>
  );
}

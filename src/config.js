// Edit these, commit, push: Vercel redeploys on its own.
// The anon key is designed to be public (every visitor's browser receives it); the database's
// row-level security is what protects the data. Never put the service_role key here.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'REPLACE_WITH_PROJECT_URL';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'REPLACE_WITH_ANON_KEY';

// Competition window, inclusive, in Pacific time (the scoring view uses Pacific days too).
export const COMPETITION = {
  start: '2026-12-05',
  end: '2026-12-13',
  title: 'Finals Study Duel',
  stakes: 'Headphones vs. boar bristle brush',
};

export const TIMEZONE = 'America/Los_Angeles';

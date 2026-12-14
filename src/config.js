// Edit these, commit, push: Vercel redeploys on its own.
// The publishable (formerly "anon") key is designed to be public (every visitor's browser receives it); the database's
// row-level security is what protects the data. Never put the service_role key here.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://rvlvsznjayppuinotfsk.supabase.co';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_UxME5sXN_J0Z2HoC3vTXoA_iRPJVUrk';

export const APP_NAME = 'Study Tracker';

// The finals duel, inclusive, in Pacific time. From the day after `end` the app is a weekly
// study tracker for any number of friends (weeks run Sunday–Saturday, Pacific).
export const COMPETITION = {
  start: '2026-12-05',
  end: '2026-12-13',
  title: 'Finals Study Duel',
  stakes: 'Headphones vs. boar bristle brush',
};

export const TIMEZONE = 'America/Los_Angeles';

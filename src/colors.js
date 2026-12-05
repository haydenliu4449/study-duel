// Each player's color, saved on their profile so both devices show the same colors.
export const DEFAULT_COLORS = ['#ff6b4a', '#b98cff']; // first to sign up, second
export const PRESETS = [
  '#ff6b4a', '#ff9f1c', '#fbbf24', '#4ade80', '#2dd4bf', '#4ac0ff',
  '#6366f1', '#b98cff', '#f472b6', '#ef4444', '#e9ebf0', '#a3a3a3',
];

const valid = (c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c);

// profiles are ordered by sign-up time.
export function playerColor(profiles, id) {
  const i = profiles.findIndex((p) => p.id === id);
  const p = profiles[i];
  return valid(p?.color) ? p.color : DEFAULT_COLORS[Math.max(0, i) % DEFAULT_COLORS.length];
}

// Dark or light text, whichever reads better on the color.
export function textOn(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return L > 0.25 ? '#14161c' : '#ffffff';
}

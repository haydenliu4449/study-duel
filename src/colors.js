// Each player's color, saved on their profile so both devices show the same colors.
// By sign-up order, until someone picks their own.
export const DEFAULT_COLORS = ['#ff6b4a', '#b98cff', '#4ade80', '#4ac0ff', '#fbbf24', '#f472b6', '#2dd4bf', '#6366f1'];
export const PRESETS = [
  '#ff6b4a', '#ff9f1c', '#fbbf24', '#4ade80', '#2dd4bf', '#4ac0ff',
  '#6366f1', '#b98cff', '#f472b6', '#ef4444', '#e9ebf0', '#a3a3a3',
];

const valid = (c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c);

// profiles are ordered by sign-up time. Someone without a chosen color gets the default for their
// sign-up position (so existing people keep theirs), moved on to the next free one only if
// someone else already has it. Colors don't repeat.
export function playerColor(profiles, id) {
  const p = profiles.find((x) => x.id === id);
  if (valid(p?.color)) return p.color;
  const used = new Set(profiles.filter((x) => valid(x.color)).map((x) => x.color.toLowerCase()));
  let result = DEFAULT_COLORS[0];
  profiles.forEach((x, i) => {
    if (valid(x.color)) return;
    let c = DEFAULT_COLORS[i % DEFAULT_COLORS.length];
    for (let k = 1; used.has(c) && k <= DEFAULT_COLORS.length; k++) c = DEFAULT_COLORS[(i + k) % DEFAULT_COLORS.length];
    used.add(c);
    if (x.id === id) result = c;
  });
  return result;
}

// Dark or light text, whichever reads better on the color.
export function textOn(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return L > 0.25 ? '#14161c' : '#ffffff';
}

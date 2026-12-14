// Growth stages for the study companion (a dog or a tree), from THIS WEEK's study minutes;
// it starts over every Sunday (see weekMinutes in PlayerCompanion.jsx).
export const THRESHOLD_HOURS = [0, 0.25, 1, 3, 6, 11, 18, 30];

export const STAGE_NAMES = {
  tree: ['Seed', 'Sprout', 'Seedling', 'Sapling', 'Young tree', 'Tree', 'Blossoming tree', 'Fruit tree'],
  dog: ['Sleepy puppy', 'Puppy', 'Playful puppy', 'Young dog', 'Good dog', 'Dapper dog', 'Dog with a house', 'Champion dog'],
};

export const COMPANIONS = { tree: 'Tree', dog: 'Dog' };

export function companionOf(profile) {
  return COMPANIONS[profile?.companion] ? profile.companion : 'tree';
}

// → { stage 0..7, name, minutesToNext (null at the top), progress 0..1 within the stage }
export function growth(kind, minutes) {
  const m = Math.max(0, minutes || 0);
  let stage = 0;
  for (let i = 0; i < THRESHOLD_HOURS.length; i++) if (m >= THRESHOLD_HOURS[i] * 60) stage = i;
  const lo = THRESHOLD_HOURS[stage] * 60;
  const hiH = THRESHOLD_HOURS[stage + 1];
  const names = STAGE_NAMES[kind] || STAGE_NAMES.tree;
  if (hiH === undefined) return { stage, name: names[stage], minutesToNext: null, progress: 1 };
  const hi = hiH * 60;
  return { stage, name: names[stage], minutesToNext: hi - m, progress: (m - lo) / (hi - lo) };
}

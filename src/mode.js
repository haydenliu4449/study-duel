import { COMPETITION } from './config.js';
import { todayPacific } from './useDuel.js';

// true from midnight Pacific after the duel's last day: the app is a weekly study tracker.
export const trackerMode = (today = todayPacific()) => today > COMPETITION.end;

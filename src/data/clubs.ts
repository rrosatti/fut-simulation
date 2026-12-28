// Seed data for the first playable slice. Keep this module independent from UI code
// so it can be replaced by an approved real-data import in a later milestone.
export const clubs: Club[] = [
  { id: 'northbridge', name: 'Northbridge FC', country: 'England', division: 1, level: 78, color: '#cf3f51', stadium: 'Crown Park', capacity: 48200, budget: 61.4, short: 'NFC' },
  { id: 'lakeside', name: 'Lakeside Athletic', country: 'England', division: 1, level: 72, stadium: 'The Lakehouse', capacity: 31400, budget: 38.2, color: '#1d9a83', short: 'LA' },
  { id: 'redmont', name: 'Redmont United', country: 'England', division: 1, level: 68, stadium: 'Montrose Stadium', capacity: 27500, budget: 29.8, color: '#e07b39', short: 'RU' },
  { id: 'oakvale', name: 'Oakvale Rovers', country: 'England', division: 2, level: 63, stadium: 'Oakvale Ground', capacity: 19800, budget: 17.6, color: '#4c78c2', short: 'OR' },
  { id: 'harbor', name: 'Harbor Town', country: 'England', division: 2, level: 58, stadium: 'Tideway Park', capacity: 15400, budget: 12.1, color: '#7357b8', short: 'HT' },
  { id: 'verdant', name: 'Verdant City', country: 'England', division: 2, level: 55, stadium: 'The Gardens', capacity: 12100, budget: 9.7, color: '#5e9d53', short: 'VC' }
];
import type { Club } from '../types';


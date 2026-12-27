const NOUNS = [
  'Shadow', 'Ember', 'Horizon', 'Reckoning', 'Legacy', 'Vortex', 'Covenant', 'Nova', 'Relic', 'Tempest',
  'Phantom', 'Mirage', 'Citadel', 'Eclipse', 'Odyssey', 'Specter', 'Wraith', 'Dynasty', 'Inferno', 'Zenith'
];

const SUFFIXES = ['Chronicles', 'Saga', 'Legacy', 'Universe', 'Files', 'Series'];

// A franchise is the overarching IP; a series is one thread of releases inside it - these
// suffixes read as "one storyline," not the whole brand.
const SERIES_SUFFIXES = ['Trilogy', 'Duology', 'Arc', 'Cycle', 'Collection'];

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function generateFranchiseName(): string {
  return `The ${pick(NOUNS)} ${pick(SUFFIXES)}`;
}

export function generateSeriesName(): string {
  return `The ${pick(NOUNS)} ${pick(SERIES_SUFFIXES)}`;
}

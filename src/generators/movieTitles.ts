const ADJECTIVES = [
  'Silent', 'Broken', 'Last', 'Hidden', 'Endless', 'Burning', 'Lost', 'Golden', 'Fractured', 'Distant',
  'Crimson', 'Forgotten', 'Wild', 'Quiet', 'Final', 'Secret', 'Bitter', 'Restless', 'Shattered', 'Dark',
  'Silver', 'Ruined', 'Unseen', 'Savage', 'Radiant', 'Severed', 'Nameless', 'Tangled', 'Gilded', 'Haunted',
  'Reckless', 'Solitary', 'Vanishing', 'Scarlet', 'Wandering'
];

const NOUNS = [
  'Horizon', 'Promise', 'Shadow', 'Legacy', 'Signal', 'Hour', 'Harbor', 'Echo', 'Reckoning', 'Garden',
  'Storm', 'Letter', 'Kingdom', 'Flame', 'Memory', 'Road', 'Verdict', 'Season', 'Current', 'Line',
  'Mirror', 'Tide', 'Ember', 'Chapter', 'Omen', 'Passage', 'Ruin', 'Pulse', 'Vow', 'Threshold',
  'Compass', 'Wreckage', 'Dawn', 'Covenant', 'Drift'
];

const PROPER_NOUNS = [
  'Marlowe', 'the Vance Estate', 'Ashford', 'the Harrow', 'Calloway', 'Fenwick', 'the Delacroix Line', 'Winslow',
  'the Hollow Pines', 'Ravensworth', 'the Ashcombe House', 'Merrow', 'Blackthorn'
];

const GERUNDS = [
  'Chasing', 'Breaking', 'Burning', 'Losing', 'Finding', 'Running from', 'Waking', 'Holding', 'Letting Go of', 'Becoming'
];

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

// Picks two distinct nouns so "X and Y" titles never land on "Echo and Echo".
function pickTwoDistinct<T>(items: T[]): [T, T] {
  const first = pick(items);
  let second = pick(items);
  while (second === first && items.length > 1) second = pick(items);
  return [first, second];
}

// One function per template, each equally likely - spreading the "X and Y" pattern (the
// one that read as most repetitive/formulaic) across 8 templates instead of 4 roughly
// halves how often it shows up, on top of the larger word pools above.
const TEMPLATES: (() => string)[] = [
  () => `The ${pick(ADJECTIVES)} ${pick(NOUNS)}`,
  () => `${pick(ADJECTIVES)} ${pick(NOUNS)}`,
  () => `The ${pick(NOUNS)} of ${pick(PROPER_NOUNS)}`,
  () => {
    const [a, b] = pickTwoDistinct(NOUNS);
    return `${a} and ${b}`;
  },
  () => `${pick(GERUNDS)} ${pick(NOUNS)}`,
  () => `${pick(PROPER_NOUNS)}'s ${pick(NOUNS)}`,
  () => `The ${pick(NOUNS)}`,
  () => `A ${pick(ADJECTIVES)} ${pick(NOUNS)}`
];

export function generateMovieTitle(): string {
  return pick(TEMPLATES)();
}

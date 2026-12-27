const ADJECTIVES = [
  'Silent', 'Broken', 'Last', 'Hidden', 'Endless', 'Burning', 'Lost', 'Golden', 'Fractured', 'Distant',
  'Crimson', 'Forgotten', 'Wild', 'Quiet', 'Final', 'Secret', 'Bitter', 'Restless', 'Shattered', 'Dark'
];

const NOUNS = [
  'Horizon', 'Promise', 'Shadow', 'Legacy', 'Signal', 'Hour', 'Harbor', 'Echo', 'Reckoning', 'Garden',
  'Storm', 'Letter', 'Kingdom', 'Flame', 'Memory', 'Road', 'Verdict', 'Season', 'Current', 'Line'
];

const PROPER_NOUNS = [
  'Marlowe', 'the Vance Estate', 'Ashford', 'the Harrow', 'Calloway', 'Fenwick', 'the Delacroix Line', 'Winslow'
];

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function generateMovieTitle(): string {
  const template = Math.floor(Math.random() * 4);
  switch (template) {
    case 0:
      return `The ${pick(ADJECTIVES)} ${pick(NOUNS)}`;
    case 1:
      return `${pick(ADJECTIVES)} ${pick(NOUNS)}`;
    case 2:
      return `The ${pick(NOUNS)} of ${pick(PROPER_NOUNS)}`;
    default:
      return `${pick(NOUNS)} and ${pick(NOUNS)}`;
  }
}

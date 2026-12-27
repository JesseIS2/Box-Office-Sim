import { Role } from '../types/Person';

// Same band thresholds as scouting.ts's star tiers, so a performance and a
// pre-release skill tier mean the same thing in the player's head.
interface Band {
  min: number;
  personBlurbs: string[];
  movieBlurbs: string[];
}

const BANDS: Band[] = [
  {
    min: 81,
    personBlurbs: [
      '{name} delivers a career-best turn as {role}.',
      'Critics are already calling {name} the standout of the production.',
      '{name} elevates every scene they touch.'
    ],
    movieBlurbs: [
      'A genuine triumph that will be talked about for years.',
      'An instant classic, firing on every cylinder.',
      'Rarely does a film come together this well.'
    ]
  },
  {
    min: 61,
    personBlurbs: [
      '{name} turns in confident, dependable work as {role}.',
      '{name} is a real asset to this production.',
      '{name} handles the material with real skill.'
    ],
    movieBlurbs: [
      'A well-crafted, satisfying picture.',
      'Solidly entertaining and worth the price of admission.',
      'More hits than misses, and the hits land hard.'
    ]
  },
  {
    min: 41,
    personBlurbs: [
      '{name} gets the job done as {role}, nothing more.',
      "{name}'s work is serviceable but unremarkable.",
      '{name} is competent without ever standing out.'
    ],
    movieBlurbs: [
      'A perfectly watchable film that leaves little impression.',
      'Middle-of-the-road but not without its charms.',
      'Passable entertainment that fades quickly from memory.'
    ]
  },
  {
    min: 21,
    personBlurbs: [
      "{name} struggles to find their footing as {role}.",
      '{name} is visibly out of their depth here.',
      "{name}'s contribution drags the production down."
    ],
    movieBlurbs: [
      'A disappointing misfire with real structural problems.',
      'The seams show throughout - this one needed more work.',
      'An uneven film that never finds its footing.'
    ]
  },
  {
    min: 0,
    personBlurbs: [
      '{name} is badly miscast as {role}.',
      "{name}'s performance is a low point of the production.",
      '{name} never comes close to making this work.'
    ],
    movieBlurbs: [
      'A genuine disaster from start to finish.',
      'One of the worst releases of the year.',
      'There is no saving a film this broken.'
    ]
  }
];

const BREAKOUT_PERSON_BLURBS = [
  'Nobody saw this coming: {name} delivers a stunning breakout turn as {role}.',
  '{name} comes out of nowhere to steal the show as {role}.',
  'An against-the-odds triumph - {name} silences every doubter as {role}.'
];

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function bandFor(score: number): Band {
  return BANDS.find((b) => score >= b.min)!;
}

export function personBlurb(score: number, role: Role, name: string, breakout = false): string {
  const template = pick(breakout ? BREAKOUT_PERSON_BLURBS : bandFor(score).personBlurbs);
  return template.replace('{name}', name).replace('{role}', role);
}

export function movieBlurb(score: number): string {
  return pick(bandFor(score).movieBlurbs);
}

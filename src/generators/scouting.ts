import { Person, Skill } from '../types/Person';

// Deliberately not school letter grades - "C" reads as failing even when the
// person is a perfectly castable budget option, which kills any incentive to
// use them. Neutral tiers + a star count read as "quality level," not pass/fail.
const TIER_BANDS: Array<{ min: number; stars: number; label: string }> = [
  { min: 81, stars: 5, label: 'Legendary' },
  { min: 61, stars: 4, label: 'Elite' },
  { min: 41, stars: 3, label: 'Skilled' },
  { min: 21, stars: 2, label: 'Developing' },
  { min: 0, stars: 1, label: 'Unproven' }
];

// What the player gets to see: true skill shifted by the person's fixed scouting
// noise, so the perceived value is close but never exactly the hidden true value.
export function perceivedSkill(person: Person, skill: Skill): number {
  const value = person.skills[skill] + person.scoutingNoise[skill];
  return Math.min(100, Math.max(1, Math.round(value)));
}

export function skillTier(person: Person, skill: Skill): { stars: number; label: string } {
  const value = perceivedSkill(person, skill);
  const band = TIER_BANDS.find((b) => value >= b.min)!;
  return { stars: band.stars, label: band.label };
}

export function starString(stars: number): string {
  return '★'.repeat(stars) + '☆'.repeat(5 - stars);
}

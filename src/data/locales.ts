// A locale is the story's setting (what the world looks like on screen); a Location
// (locations.ts) is the real-world place you actually shoot it. Picking a location
// whose bestLocales includes the chosen locale shoots cheaper and more convincingly
// than forcing a mismatched one.
export interface Locale {
  id: string;
  name: string;
}

export const LOCALES: Locale[] = [
  { id: 'urban-metropolis', name: 'Urban Metropolis' },
  { id: 'small-town', name: 'Small Town' },
  { id: 'suburban', name: 'Suburban' },
  { id: 'wilderness', name: 'Wilderness' },
  { id: 'desert', name: 'Desert' },
  { id: 'tropical-island', name: 'Tropical Island' },
  { id: 'arctic-snow', name: 'Arctic/Snow' },
  { id: 'historical-period', name: 'Historical Period' },
  { id: 'fantasy-world', name: 'Fantasy World' },
  { id: 'outer-space', name: 'Outer Space' }
];

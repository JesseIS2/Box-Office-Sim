export interface FilmingLocation {
  id: string;
  name: string;
  // Baseline cost of shooting here at all (local labor/permits/logistics), before any
  // locale-fit adjustment.
  costModifier: number;
  // Locale ids this location naturally sells on screen - matching the chosen locale
  // shoots cheaper and more convincingly than forcing a mismatched one.
  bestLocales: string[];
}

export const LOCATIONS: FilmingLocation[] = [
  {
    id: 'los-angeles',
    name: 'Los Angeles',
    costModifier: 1.3,
    bestLocales: ['urban-metropolis', 'suburban', 'desert']
  },
  {
    id: 'atlanta',
    name: 'Atlanta',
    costModifier: 1.0,
    bestLocales: ['urban-metropolis', 'small-town', 'suburban']
  },
  {
    id: 'new-york',
    name: 'New York City',
    costModifier: 1.4,
    bestLocales: ['urban-metropolis']
  },
  {
    id: 'vancouver',
    name: 'Vancouver',
    costModifier: 1.0,
    bestLocales: ['urban-metropolis', 'wilderness', 'arctic-snow']
  },
  {
    id: 'toronto',
    name: 'Toronto',
    costModifier: 1.0,
    bestLocales: ['urban-metropolis', 'suburban', 'small-town']
  },
  {
    id: 'london',
    name: 'London',
    costModifier: 1.3,
    bestLocales: ['urban-metropolis', 'historical-period']
  },
  {
    id: 'prague',
    name: 'Prague',
    costModifier: 0.8,
    bestLocales: ['historical-period', 'fantasy-world']
  },
  {
    id: 'morocco',
    name: 'Morocco',
    costModifier: 0.9,
    bestLocales: ['desert', 'historical-period']
  },
  {
    id: 'iceland',
    name: 'Iceland',
    costModifier: 1.2,
    bestLocales: ['arctic-snow', 'fantasy-world', 'wilderness']
  },
  {
    id: 'new-zealand',
    name: 'New Zealand',
    costModifier: 1.1,
    bestLocales: ['fantasy-world', 'wilderness']
  },
  {
    id: 'australia',
    name: 'Australia',
    costModifier: 1.1,
    bestLocales: ['desert', 'wilderness', 'tropical-island']
  },
  {
    id: 'hawaii',
    name: 'Hawaii',
    costModifier: 1.3,
    bestLocales: ['tropical-island']
  },
  {
    id: 'small-town-usa',
    name: 'Small Town USA',
    costModifier: 0.9,
    bestLocales: ['small-town', 'suburban']
  },
  {
    id: 'soundstage',
    name: 'Soundstage Only',
    costModifier: 0.6,
    bestLocales: ['outer-space', 'fantasy-world']
  }
];

const MATCHED_LOCALE_MULTIPLIER = 0.85;
const MISMATCHED_LOCALE_MULTIPLIER = 1.25;

// A movie can be set across several locales; a location is a good fit as long as it
// naturally sells at least one of them.
export function matchesAnyLocale(location: FilmingLocation, localeIds: string[]): boolean {
  return localeIds.some((id) => location.bestLocales.includes(id));
}

export function localeFitMultiplier(location: FilmingLocation, localeIds: string[]): number {
  return matchesAnyLocale(location, localeIds) ? MATCHED_LOCALE_MULTIPLIER : MISMATCHED_LOCALE_MULTIPLIER;
}

export function effectiveLocationCostFactor(location: FilmingLocation, localeIds: string[]): number {
  return location.costModifier * localeFitMultiplier(location, localeIds);
}

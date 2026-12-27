import { Movie, CrewMember, Character, MarketingStrategy } from '../types/Movie';
import { Person, Role, PRIMARY_SKILL_OF_ROLE } from '../types/Person';
import { Studio } from '../types/Studio';
import { Franchise } from '../types/Franchise';
import { Series } from '../types/Series';
import { GENRES } from '../types/Genre';
import { LOCALES } from '../data/locales';
import { LOCATIONS, matchesAnyLocale } from '../data/locations';
import { computeProductionBudget } from './budget';
import { recommendedDeal } from './deals';
import { computeWritingWeeks, REQUIRED_CREW_ROLES } from './production';
import { generateMovieTitle } from '../generators/movieTitles';
import { generateFranchiseName, generateSeriesName } from '../generators/franchiseNames';
import { randomName } from '../generators/names';
import { hasEnergyForRole, depleteEnergy } from './energy';
import { uid } from '../utils/id';
import { addDays } from '../utils/date';

const GREENLIGHT_CHANCE = 0.5;
const MAX_CONCURRENT_PRODUCTIONS = 5;
// Once a CPU studio's blockbusterFund (see types/Studio.ts) reaches this, it spends the
// whole thing on one real blockbuster attempt instead of its usual modest, cash-proportional
// productions - this is what lets a CPU studio ever compete for a genuine high-gross hit,
// since normal `generateCpuMovie` budgets scale off `cash` and never get anywhere near the
// box office formula's blockbuster-bonus threshold (engine/boxOffice.ts).
const BLOCKBUSTER_FUND_TARGET = 150_000_000;
const FRANCHISE_CHANCE = 0.2; // chance a newly greenlit movie is part of a franchise at all
const REUSE_EXISTING_FRANCHISE_CHANCE = 0.7; // given franchise involvement, prefer continuing one already owned
const NEW_SERIES_IN_EXISTING_FRANCHISE_CHANCE = 0.3; // given reuse, chance to spin off a new series rather than continue one
// CPU studios never generate crossovers on their own (a movie in more than one series) -
// that's a deliberate scope limit, left for the player to do deliberately.
const MARKETING_STRATEGIES: MarketingStrategy[] = ['Minimal', 'Standard', 'Wide', 'Saturation'];
type CrewRole = CrewMember['role'];
// Every non-Director required role (Director's already hired separately above) - a CPU
// studio never greenlights a movie it can't immediately staff, since nothing ever revisits
// a stalled CPU production to backfill it later (see engine/production.ts's CastingStall).
const REQUIRED_OPTIONAL_CREW_ROLES: CrewRole[] = REQUIRED_CREW_ROLES.filter((r) => r !== 'Director');

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function pickSeveral<T>(items: readonly T[], count: number): T[] {
  const shuffled = [...items].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, items.length));
}

function pickCrewMember(
  role: CrewRole,
  people: Person[],
  used: Set<string>,
  affordableSalary: number
): CrewMember | null {
  const candidates = people.filter(
    (p) => p.roles.includes(role as Role) && !used.has(p.id) && p.salaryExpectation <= affordableSalary && hasEnergyForRole(p)
  );
  if (candidates.length === 0) return null;
  const chosen = pick(candidates);
  used.add(chosen.id);
  return { personId: chosen.id, role, deal: recommendedDeal(chosen) };
}

function pickActorCharacter(
  billing: Character['billing'],
  people: Person[],
  used: Set<string>,
  affordableSalary: number
): Character | null {
  const candidates = people.filter(
    (p) => p.roles.includes('Actor') && !used.has(p.id) && p.salaryExpectation <= affordableSalary && hasEnergyForRole(p)
  );
  if (candidates.length === 0) return null;
  const chosen = pick(candidates);
  used.add(chosen.id);
  return {
    id: uid('character'),
    name: randomName().fullName,
    billing,
    gender: chosen.gender,
    actorId: chosen.id,
    actorDeal: recommendedDeal(chosen)
  };
}

interface GeneratedMovie {
  movie: Movie;
  totalCost: number;
  newFranchise?: Franchise;
  newSeries?: Series;
  usedPersonIds: string[];
}

function generateCpuMovie(
  studio: Studio,
  studioFranchises: Franchise[],
  seriesByFranchiseId: Map<string, Series[]>,
  people: Person[],
  peopleById: Map<string, Person>
): GeneratedMovie | null {
  const genres = pickSeveral(GENRES, 1 + Math.floor(Math.random() * 3));
  const locales = pickSeveral(
    LOCALES.map((l) => l.id),
    1 + Math.floor(Math.random() * 2)
  );
  const fittingLocations = LOCATIONS.filter((l) => matchesAnyLocale(l, locales));
  const locationPool = fittingLocations.length > 0 ? fittingLocations : LOCATIONS;
  const locations = pickSeveral(
    locationPool.map((l) => l.id),
    1
  );
  const runtimeMinutes = 90 + Math.floor(Math.random() * 60);

  // A per-hire affordability cap, not a hard budget - keeps the AI from blowing its whole
  // bankroll on a single star while still letting bigger studios cast bigger names.
  const affordableSalary = studio.cash * 0.08;
  const used = new Set<string>();

  const director = pickCrewMember('Director', people, used, affordableSalary * 2);
  if (!director) return null;
  const writer = pickCrewMember('Writer', people, used, affordableSalary * 2);
  if (!writer) return null;

  const crew: CrewMember[] = [director, writer];
  for (const role of REQUIRED_OPTIONAL_CREW_ROLES) {
    const member = pickCrewMember(role, people, used, affordableSalary);
    if (!member) return null; // can't staff every required role right now - skip the week rather than greenlight a movie that will stall forever
    crew.push(member);
  }

  const characters: Character[] = [];
  const lead = pickActorCharacter('Lead', people, used, affordableSalary * 2);
  if (lead) characters.push(lead);
  if (Math.random() < 0.3) {
    const secondLead = pickActorCharacter('Lead', people, used, affordableSalary * 2);
    if (secondLead) characters.push(secondLead);
  }
  const supportingCount = Math.floor(Math.random() * 3);
  for (let i = 0; i < supportingCount; i++) {
    const supporting = pickActorCharacter('Supporting', people, used, affordableSalary);
    if (supporting) characters.push(supporting);
  }

  const budget = computeProductionBudget({ crew, characters, runtimeMinutes, locations, locales }, peopleById);
  if (budget > studio.cash * 0.8) return null; // can't responsibly afford this one, skip the week

  let seriesId: string | undefined;
  let newFranchise: Franchise | undefined;
  let newSeries: Series | undefined;
  if (Math.random() < FRANCHISE_CHANCE) {
    if (studioFranchises.length > 0 && Math.random() < REUSE_EXISTING_FRANCHISE_CHANCE) {
      const franchise = pick(studioFranchises);
      const existingSeries = seriesByFranchiseId.get(franchise.id) ?? [];
      if (existingSeries.length > 0 && Math.random() > NEW_SERIES_IN_EXISTING_FRANCHISE_CHANCE) {
        seriesId = pick(existingSeries).id;
      } else {
        newSeries = { id: uid('series'), name: generateSeriesName(), franchiseId: franchise.id, movieIds: [] };
        seriesId = newSeries.id;
      }
    } else {
      const franchiseId = uid('franchise');
      newSeries = { id: uid('series'), name: generateSeriesName(), franchiseId, movieIds: [] };
      newFranchise = { id: franchiseId, name: generateFranchiseName(), studioId: studio.id, popularity: 50, seriesIds: [newSeries.id] };
      seriesId = newSeries.id;
    }
  }

  const movie: Movie = {
    id: uid('movie'),
    title: generateMovieTitle(),
    genres,
    locales,
    locations,
    characters,
    crew,
    runtimeMinutes,
    budget,
    productionPhase: 'Writing',
    productionWeeksRemaining: computeWritingWeeks({ crew, runtimeMinutes }, peopleById),
    seriesIds: seriesId ? [seriesId] : [],
    studioId: studio.id,
    status: 'InProduction',
    boxOffice: []
  };

  return { movie, totalCost: budget, newFranchise, newSeries, usedPersonIds: Array.from(used) };
}

function pickBestAvailable(role: Role, people: Person[], used: Set<string>): Person | undefined {
  const skill = PRIMARY_SKILL_OF_ROLE[role];
  return [...people]
    .filter((p) => p.roles.includes(role) && !used.has(p.id) && hasEnergyForRole(p))
    .sort((a, b) => b.skills[skill] - a.skills[skill])[0];
}

// A CPU studio with a full blockbusterFund goes after the best talent the industry has,
// regardless of its normal per-hire affordability cap - the fund exists specifically to
// buy this one shot, not to be conserved like `cash` is. Budget still comes out of real
// cast/crew cost (computeProductionBudget), same as any other movie; whatever's left of the
// fund after that becomes the marketing spend, pre-set here so scheduleReadyProductions
// knows not to recompute (and under-fund) it later.
function attemptCpuBlockbuster(
  studio: Studio,
  studioFranchises: Franchise[],
  seriesByFranchiseId: Map<string, Series[]>,
  people: Person[],
  peopleById: Map<string, Person>
): GeneratedMovie | null {
  const fund = studio.blockbusterFund ?? 0;
  if (fund < BLOCKBUSTER_FUND_TARGET) return null;

  const genres = pickSeveral(GENRES, 1 + Math.floor(Math.random() * 3));
  const locales = pickSeveral(
    LOCALES.map((l) => l.id),
    1 + Math.floor(Math.random() * 2)
  );
  const fittingLocations = LOCATIONS.filter((l) => matchesAnyLocale(l, locales));
  const locationPool = fittingLocations.length > 0 ? fittingLocations : LOCATIONS;
  const locations = pickSeveral(
    locationPool.map((l) => l.id),
    Math.min(3, locationPool.length)
  );
  const runtimeMinutes = 120 + Math.floor(Math.random() * 40);

  const used = new Set<string>();
  const crew: CrewMember[] = [];
  for (const role of REQUIRED_CREW_ROLES) {
    const person = pickBestAvailable(role, people, used);
    if (!person) return null; // the industry can't currently staff a tentpole - try again later
    used.add(person.id);
    crew.push({ personId: person.id, role, deal: recommendedDeal(person) });
  }

  const characters: Character[] = [];
  const lead = pickBestAvailable('Actor', people, used);
  if (!lead) return null;
  used.add(lead.id);
  characters.push({
    id: uid('character'),
    name: randomName().fullName,
    billing: 'Lead',
    gender: lead.gender,
    actorId: lead.id,
    actorDeal: recommendedDeal(lead)
  });
  const secondLead = pickBestAvailable('Actor', people, used);
  if (secondLead) {
    used.add(secondLead.id);
    characters.push({
      id: uid('character'),
      name: randomName().fullName,
      billing: 'Lead',
      gender: secondLead.gender,
      actorId: secondLead.id,
      actorDeal: recommendedDeal(secondLead)
    });
  }

  const budget = computeProductionBudget({ crew, characters, runtimeMinutes, locations, locales }, peopleById);
  if (budget > fund) return null; // even the industry's best talent came in over budget this time - skip, fund keeps accumulating

  let seriesId: string | undefined;
  let newFranchise: Franchise | undefined;
  let newSeries: Series | undefined;
  if (studioFranchises.length > 0 && Math.random() < REUSE_EXISTING_FRANCHISE_CHANCE) {
    // A blockbuster leans on an existing franchise when the studio has one - same built-in
    // audience logic as a normal CPU movie, just always preferred rather than a dice roll.
    const franchise = pick(studioFranchises);
    const existingSeries = seriesByFranchiseId.get(franchise.id) ?? [];
    if (existingSeries.length > 0) {
      seriesId = pick(existingSeries).id;
    } else {
      newSeries = { id: uid('series'), name: generateSeriesName(), franchiseId: franchise.id, movieIds: [] };
      seriesId = newSeries.id;
    }
  }

  const movie: Movie = {
    id: uid('movie'),
    title: generateMovieTitle(),
    genres,
    locales,
    locations,
    characters,
    crew,
    runtimeMinutes,
    budget,
    productionPhase: 'Writing',
    productionWeeksRemaining: computeWritingWeeks({ crew, runtimeMinutes }, peopleById),
    seriesIds: seriesId ? [seriesId] : [],
    studioId: studio.id,
    status: 'InProduction',
    boxOffice: [],
    marketingSpend: Math.round((fund - budget) / 100_000) * 100_000,
    marketingStrategy: 'Saturation'
  };

  return { movie, totalCost: fund, newFranchise, newSeries, usedPersonIds: Array.from(used) };
}

export function runCpuStudios(
  studios: Studio[],
  movies: Movie[],
  franchises: Franchise[],
  series: Series[],
  people: Person[],
  currentDate: string
): { movies: Movie[]; studios: Studio[]; franchises: Franchise[]; series: Series[]; people: Person[] } {
  let nextMovies = movies;
  let nextFranchises = franchises;
  let nextSeries = series;
  // Re-read and updated after every hire, so one studio's pick this week is reflected
  // (via depleted energy) before the next studio gets to choose from the same pool.
  let nextPeople = people;

  function applyFranchiseAndSeries(generated: GeneratedMovie) {
    if (generated.newFranchise) {
      nextFranchises = [...nextFranchises, generated.newFranchise];
    } else if (generated.newSeries) {
      const franchiseId = generated.newSeries.franchiseId;
      nextFranchises = nextFranchises.map((f) =>
        f.id === franchiseId ? { ...f, seriesIds: [...f.seriesIds, generated.newSeries!.id] } : f
      );
    }

    if (generated.newSeries) {
      nextSeries = [...nextSeries, { ...generated.newSeries, movieIds: [generated.movie.id] }];
    } else if (generated.movie.seriesIds.length > 0) {
      const seriesId = generated.movie.seriesIds[0];
      nextSeries = nextSeries.map((s) => (s.id === seriesId ? { ...s, movieIds: [...s.movieIds, generated.movie.id] } : s));
    }
  }

  const nextStudios = studios.map((studio) => {
    if (studio.isPlayer) return studio;

    const inProductionCount = nextMovies.filter((m) => m.studioId === studio.id && m.status === 'InProduction').length;
    if (inProductionCount >= MAX_CONCURRENT_PRODUCTIONS) return studio;

    const studioFranchises = nextFranchises.filter((f) => f.studioId === studio.id);
    const studioFranchiseIds = new Set(studioFranchises.map((f) => f.id));
    const seriesByFranchiseId = new Map<string, Series[]>();
    for (const s of nextSeries) {
      if (!studioFranchiseIds.has(s.franchiseId)) continue;
      seriesByFranchiseId.set(s.franchiseId, [...(seriesByFranchiseId.get(s.franchiseId) ?? []), s]);
    }

    const peopleById = new Map(nextPeople.map((p) => [p.id, p]));

    // A fully-funded blockbuster attempt is a deliberate bet, not subject to the ordinary
    // weekly GREENLIGHT_CHANCE coin flip - a studio that's saved up this much goes for it.
    const blockbuster = attemptCpuBlockbuster(studio, studioFranchises, seriesByFranchiseId, nextPeople, peopleById);
    if (blockbuster) {
      nextPeople = depleteEnergy(nextPeople, blockbuster.usedPersonIds);
      nextMovies = [...nextMovies, blockbuster.movie];
      applyFranchiseAndSeries(blockbuster);
      return {
        ...studio,
        blockbusterFund: (studio.blockbusterFund ?? 0) - blockbuster.totalCost,
        movieIds: [...studio.movieIds, blockbuster.movie.id]
      };
    }

    if (Math.random() > GREENLIGHT_CHANCE) return studio;

    const generated = generateCpuMovie(studio, studioFranchises, seriesByFranchiseId, nextPeople, peopleById);
    if (!generated) return studio;

    nextPeople = depleteEnergy(nextPeople, generated.usedPersonIds);
    nextMovies = [...nextMovies, generated.movie];
    applyFranchiseAndSeries(generated);

    return {
      ...studio,
      cash: studio.cash - generated.totalCost,
      movieIds: [...studio.movieIds, generated.movie.id]
    };
  });

  return { movies: nextMovies, studios: nextStudios, franchises: nextFranchises, series: nextSeries, people: nextPeople };
}

// Once a CPU production finishes filming, the studio immediately lines up marketing and
// a release date - it has no UI to leave a finished film sitting on the shelf.
export function scheduleReadyProductions(
  studios: Studio[],
  movies: Movie[],
  currentDate: string
): { movies: Movie[]; studios: Studio[] } {
  let nextMovies = movies;

  const nextStudios = studios.map((studio) => {
    if (studio.isPlayer) return studio;
    let cash = studio.cash;

    nextMovies = nextMovies.map((movie) => {
      if (movie.studioId !== studio.id || movie.status !== 'InProduction' || movie.productionPhase !== 'ReadyForRelease') {
        return movie;
      }
      // A blockbuster attempt (see attemptCpuBlockbuster) already pre-sets both of these from
      // its dedicated fund, not `cash` - don't recompute (and under-fund) its marketing spend.
      let marketingSpend = movie.marketingSpend;
      if (marketingSpend === undefined) {
        marketingSpend = Math.max(0, Math.round((cash * (0.1 + Math.random() * 0.15)) / 100_000) * 100_000);
        cash -= marketingSpend;
      }
      const releaseDate = addDays(currentDate, (2 + Math.floor(Math.random() * 6)) * 7);
      return {
        ...movie,
        status: 'Announced' as const,
        marketingStrategy: movie.marketingStrategy ?? pick(MARKETING_STRATEGIES),
        marketingSpend,
        releaseDate
      };
    });

    return { ...studio, cash };
  });

  return { movies: nextMovies, studios: nextStudios };
}

import { Movie, CrewMember } from '../types/Movie';
import { Person } from '../types/Person';

// Every non-Writer crew role a movie needs filled before it can move from the
// post-writing stall into filming. Writer is handled separately - it's already
// required at greenlight, so it can never be the thing a movie stalls on.
export const REQUIRED_CREW_ROLES: CrewMember['role'][] = ['Director', 'Producer', 'Cinematographer', 'Editor', 'Composer'];

function averageSkill(personIds: string[], skill: 'Writing' | 'Directing', peopleById: Map<string, Person>): number {
  const scores = personIds.map((id) => peopleById.get(id)?.skills[skill]).filter((s): s is number => s !== undefined);
  if (scores.length === 0) return 50; // no one attached yet - assume an average pace
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}

// Higher skill shortens the phase; lower skill drags it out. Keeps the same shape for
// both phases, just with a different per-minute base (filming runs longer than writing).
// The two bases are tuned so a typical ~110-minute movie with average (skill 50) crew
// takes about 13 weeks total from greenlight to ReadyForRelease (5 writing + 8 filming).
function phaseWeeks(runtimeMinutes: number, avgSkill: number, weeksPerMinute: number): number {
  const skillFactor = 1.4 - (avgSkill / 100) * 0.8; // skill 100 -> 0.6x, skill 0 -> 1.4x
  return Math.max(1, Math.round(runtimeMinutes * weeksPerMinute * skillFactor));
}

export function computeWritingWeeks(movie: Pick<Movie, 'crew' | 'runtimeMinutes'>, peopleById: Map<string, Person>): number {
  const writerIds = movie.crew.filter((c) => c.role === 'Writer').map((c) => c.personId);
  const avgSkill = averageSkill(writerIds, 'Writing', peopleById);
  return phaseWeeks(movie.runtimeMinutes, avgSkill, 0.045);
}

export function computeFilmingWeeks(movie: Pick<Movie, 'crew' | 'runtimeMinutes'>, peopleById: Map<string, Person>): number {
  const directorIds = movie.crew.filter((c) => c.role === 'Director').map((c) => c.personId);
  const avgSkill = averageSkill(directorIds, 'Directing', peopleById);
  return phaseWeeks(movie.runtimeMinutes, avgSkill, 0.07);
}

export function isCastingComplete(movie: Pick<Movie, 'crew' | 'characters'>): boolean {
  const hasAllCrew = REQUIRED_CREW_ROLES.every((role) => movie.crew.some((c) => c.role === role));
  const hasAllCast = movie.characters.every((c) => !!c.actorId);
  return hasAllCrew && hasAllCast;
}

// What's blocking a CastingStall, for display - e.g. "Director", "Cinematographer", or a
// character's name when that role/character has no one attached yet.
export function missingRequirements(movie: Pick<Movie, 'crew' | 'characters'>): string[] {
  const missingCrew = REQUIRED_CREW_ROLES.filter((role) => !movie.crew.some((c) => c.role === role));
  const missingCast = movie.characters.filter((c) => !c.actorId).map((c) => c.name);
  return [...missingCrew, ...missingCast];
}

export function advanceProductionPhase(movie: Movie, peopleById: Map<string, Person>): Movie {
  if (movie.status !== 'InProduction') return movie;

  if (movie.productionPhase === 'Writing') {
    const weeksRemaining = movie.productionWeeksRemaining - 1;
    if (weeksRemaining > 0) return { ...movie, productionWeeksRemaining: weeksRemaining };
    return isCastingComplete(movie)
      ? { ...movie, productionPhase: 'Filming', productionWeeksRemaining: computeFilmingWeeks(movie, peopleById) }
      : { ...movie, productionPhase: 'CastingStall', productionWeeksRemaining: 0 };
  }

  if (movie.productionPhase === 'CastingStall') {
    return isCastingComplete(movie)
      ? { ...movie, productionPhase: 'Filming', productionWeeksRemaining: computeFilmingWeeks(movie, peopleById) }
      : movie;
  }

  if (movie.productionPhase === 'Filming') {
    const weeksRemaining = movie.productionWeeksRemaining - 1;
    return weeksRemaining > 0
      ? { ...movie, productionWeeksRemaining: weeksRemaining }
      : { ...movie, productionPhase: 'ReadyForRelease', productionWeeksRemaining: 0 };
  }

  return movie;
}

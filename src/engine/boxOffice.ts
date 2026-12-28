import { Movie, BoxOfficeWeek } from '../types/Movie';
import { Person } from '../types/Person';

const BASE_OPENING = 6_000_000;
const MAX_WEEKS = 16;
const MIN_WEEKLY_GROSS = 200_000;

// Combined budget+marketing spend has to cross this before a movie gets "event movie"
// status (see blockbusterBonus) - ordinary productions (CPU movies rarely spend more than
// a few million on marketing) never approach it, so this only matters to a player
// deliberately chasing a $1B-scale hit.
const BLOCKBUSTER_SPEND_THRESHOLD = 100_000_000;
const BLOCKBUSTER_BONUS_COEFFICIENT = 10_000_000;

function randomInRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

// Diminishing returns on marketing spend - doubling the spend never doubles the result.
function marketingBoost(marketingSpend: number): number {
  return Math.sqrt(marketingSpend / 1_000_000) * 1_500_000;
}

// Bigger, starrier productions open big on hype alone - reviews haven't landed yet when
// people buy opening-weekend tickets, so quality doesn't factor in here (see weekly legs).
function budgetBoost(budget: number): number {
  return Math.sqrt(budget / 10_000_000) * 1_000_000;
}

// A true blockbuster push (huge combined budget+marketing spend) becomes a cultural event,
// not just a bigger ad buy - this is what actually makes a $1B gross reachable, since
// marketingBoost/budgetBoost alone are too diminishing-returns-y to ever get there even at
// absurd spend. Only kicks in once combined spend clears BLOCKBUSTER_SPEND_THRESHOLD, so it
// never touches a normal-size production (player or CPU).
function blockbusterBonus(budget: number, marketingSpend: number): number {
  const combinedSpend = budget + marketingSpend;
  if (combinedSpend <= BLOCKBUSTER_SPEND_THRESHOLD) return 0;
  return Math.sqrt((combinedSpend - BLOCKBUSTER_SPEND_THRESHOLD) / 1_000_000) * BLOCKBUSTER_BONUS_COEFFICIENT;
}

// The studio's own standing with audiences - see gameTick.ts, which nudges
// Studio.reputation up or down after every release based on how well it was reviewed. A
// studio that keeps putting out well-received movies builds a bigger and bigger opening-
// weekend draw over time; a studio coasting on flops sees the opposite. Centered on the
// starting value (50) so a brand-new studio gets neither bonus nor penalty.
function reputationBoost(studioReputation: number): number {
  return (studioReputation - 50) * 150_000;
}

function starPowerBoost(movie: Movie, people: Person[]): number {
  const peopleById = new Map(people.map((p) => [p.id, p]));
  const directorFame = movie.crew
    .filter((c) => c.role === 'Director')
    .map((c) => peopleById.get(c.personId)?.fame ?? 0);
  const leadFame = movie.characters
    .filter((c) => c.billing === 'Lead' && c.actorId)
    .map((c) => peopleById.get(c.actorId!)?.fame ?? 0);

  const allFame = [...directorFame, ...leadFame];
  if (allFame.length === 0) return 0;
  const avgFame = allFame.reduce((a, b) => a + b, 0) / allFame.length;
  return (avgFame / 100) * 8_000_000;
}

// Word of mouth from the review score only affects how a movie holds up week to week -
// not the opening weekend, which is driven by pre-release hype instead. Raised the top end
// from 0.75 to 0.85 so a genuinely great movie can have real legs (run the full MAX_WEEKS
// instead of fizzling out by week 8) - this is what lets an "event movie" blockbuster push
// past $1B rather than getting capped by a short run, same as word-of-mouth hits in
// real life holding far better week-to-week than a mediocre movie's opening-heavy run.
function weeklyRetentionRate(overallScore: number): number {
  return Math.min(0.85, Math.max(0.25, 0.25 + (overallScore / 100) * 0.6));
}

// Called once, the week a movie actually opens (its releaseDate has arrived).
// franchiseBoost is a dollar amount (see engine/franchise.ts's combinedFranchiseBoost) -
// 0 for a standalone film with no built-in audience, or a crossover's stacked total.
// studioReputation defaults to the starting value (50, see generators/studioGenerator.ts)
// so callers that don't track a studio (headless/test code) still get a neutral result.
// seasonalMultiplier comes from data/boxOfficeEvents.ts's activeSeasonalMultiplier - 1 (no
// effect) outside any event window.
export function computeOpeningWeekend(
  movie: Movie,
  people: Person[],
  franchiseBoost = 0,
  studioReputation = 50,
  seasonalMultiplier = 1
): number {
  const opening =
    (BASE_OPENING +
      marketingBoost(movie.marketingSpend ?? 0) +
      budgetBoost(movie.budget) +
      blockbusterBonus(movie.budget, movie.marketingSpend ?? 0) +
      starPowerBoost(movie, people) +
      franchiseBoost +
      reputationBoost(studioReputation)) *
    seasonalMultiplier *
    // Wider than a single week's wobble should be - box office is genuinely unpredictable,
    // not just a formula with a light dusting of noise on top (widened 2026-12-28, per
    // explicit user request for more variability).
    randomInRange(0.7, 1.35);
  return Math.round(Math.max(0, opening));
}

// Called once per subsequent week the movie is still in theaters.
export function computeNextWeekGross(previousGross: number, overallScore: number): number {
  return Math.round(previousGross * weeklyRetentionRate(overallScore) * randomInRange(0.7, 1.3));
}

// How much a single release nudges the studio's own reputation (see Studio.reputation) -
// a good review builds it, a bad one erodes it, scaled down so it drifts gradually across
// many movies rather than swinging wildly on any one release. Clamped by the caller
// (gameTick.ts) to stay within reputation's documented 1-100 range.
export function reputationDelta(overallScore: number): number {
  return (overallScore - 50) / 10;
}

// A run is finished once it hits the week cap or has dwindled to nothing - no more
// weeks get added after that, but the run so far is left on the movie as its history.
export function isBoxOfficeRunFinished(boxOffice: BoxOfficeWeek[]): boolean {
  if (boxOffice.length === 0) return false;
  if (boxOffice.length >= MAX_WEEKS) return true;
  return boxOffice[boxOffice.length - 1].gross < MIN_WEEKLY_GROSS;
}

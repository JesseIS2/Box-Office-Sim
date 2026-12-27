import { Franchise } from '../types/Franchise';
import { Series } from '../types/Series';
import { Movie } from '../types/Movie';

// Popularity moves based on how this entry actually did: review score (quality) and
// opening weekend relative to budget (did it meet expectations). Both are bounded so one
// entry can shift things but never swing popularity wildly in a single release.
export function updateFranchisePopularity(franchise: Franchise, movie: Movie, openingWeekend: number): Franchise {
  const reviewComponent = movie.review ? (movie.review.overallScore - 50) * 0.3 : 0;
  const performanceRatio = movie.budget > 0 ? openingWeekend / movie.budget : 1;
  const boxOfficeComponent = Math.max(-10, Math.min(10, (performanceRatio - 1) * 10));
  const popularity = Math.max(1, Math.min(100, Math.round(franchise.popularity + reviewComponent + boxOfficeComponent)));
  return { ...franchise, popularity };
}

// How much an established franchise's built-in audience adds to opening-weekend hype -
// same order of magnitude as star power/marketing so it matters without dominating.
export function franchiseOpeningBoost(popularity: number): number {
  return (popularity / 100) * 6_000_000;
}

// A movie's distinct Franchises, resolved through whichever Series it belongs to - a
// crossover movie (more than one Series) can resolve to more than one Franchise.
export function franchisesForMovie(
  movie: Movie,
  seriesById: Map<string, Series>,
  franchiseById: Map<string, Franchise>
): Franchise[] {
  const seen = new Set<string>();
  const result: Franchise[] = [];
  for (const seriesId of movie.seriesIds) {
    const franchiseId = seriesById.get(seriesId)?.franchiseId;
    const franchise = franchiseId ? franchiseById.get(franchiseId) : undefined;
    if (franchise && !seen.has(franchise.id)) {
      seen.add(franchise.id);
      result.push(franchise);
    }
  }
  return result;
}

// Crossovers stack their franchises' audiences rather than averaging them - that's the
// whole appeal of a crossover event. Simple sum, no diminishing returns: this only ever
// applies to the rare movie that's deliberately in more than one franchise.
export function combinedFranchiseBoost(popularities: number[]): number {
  return popularities.reduce((sum, popularity) => sum + franchiseOpeningBoost(popularity), 0);
}

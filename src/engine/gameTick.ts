import { Movie } from '../types/Movie';
import { Studio } from '../types/Studio';
import { Franchise } from '../types/Franchise';
import { Series } from '../types/Series';
import { Person } from '../types/Person';
import { GameClock } from '../types/GameClock';
import { AwardEvent } from '../types/Awards';
import { advanceProductionPhase } from './production';
import { runCpuStudios, scheduleReadyProductions } from './cpuStudio';
import { computeMovieReview } from './reviews';
import { computeOpeningWeekend, computeNextWeekGross, isBoxOfficeRunFinished, reputationDelta } from './boxOffice';
import { updateFranchisePopularity, franchisesForMovie, combinedFranchiseBoost } from './franchise';
import { ensureUpcomingEvents, autoSubmitMovies, advanceAwardEvents, processPremieres } from './awards';
import { recoverEnergy } from './energy';
import { addWeeks, parseGameDate } from '../utils/date';
import { activeSeasonalMultiplier } from '../data/boxOfficeEvents';

// Every studio's cut of its own movies' box office gross, credited back to studio.cash as
// it comes in - originally a CPU-only fix (studios had no income besides starting cash and
// would drain to zero and stop producing within ~25 weeks), later extended to the player too
// so box office is a real revenue stream rather than a display-only stat. This share is a
// rough "studio's cut," not real accounting (no participation/marketing netting) - just
// enough to keep production sustainable without studios getting absurdly rich.
export const BOX_OFFICE_REVENUE_SHARE = 0.35;

// On top of their normal cash cut, CPU studios (never the player, who has no equivalent
// auto-saving behavior) also set aside a slice of every box-office dollar into a separate,
// earmarked blockbusterFund (see types/Studio.ts) - this is what eventually lets a CPU
// studio fund a real blockbuster attempt (engine/cpuStudio.ts's attemptCpuBlockbuster)
// instead of staying capped at whatever its day-to-day, cash-proportional productions
// can afford. Doesn't come out of the normal cash share - it's additional, not a smaller
// slice of the same 0.35.
const CPU_BLOCKBUSTER_FUND_SHARE = 0.5;

export interface GameState {
  movies: Movie[];
  studios: Studio[];
  franchises: Franchise[];
  series: Series[];
  people: Person[];
  gameClock: GameClock;
  awardEvents: AwardEvent[];
}

// The single, atomic one-week step - everything else (the "Advance Week" button, jumping
// ahead to a future date) is just this called once or looped. Keeping it pure and
// self-contained means both call sites always see a consistent, fully-advanced state.
export function advanceOneWeek(state: GameState): GameState {
  // Everyone recovers energy before this week's casting happens, so a CPU studio can hire
  // someone who was too drained last week but has since rested.
  let people = recoverEnergy(state.people);
  const peopleById = new Map(people.map((p) => [p.id, p]));
  const nextDate = addWeeks(state.gameClock.currentDate, 1);

  let movies = state.movies.map((m) => (m.status === 'InProduction' ? advanceProductionPhase(m, peopleById) : m));

  const cpuGreenlit = runCpuStudios(state.studios, movies, state.franchises, state.series, people, nextDate);
  movies = cpuGreenlit.movies;
  let studios = cpuGreenlit.studios;
  let franchises = cpuGreenlit.franchises;
  let series = cpuGreenlit.series;
  people = cpuGreenlit.people;
  const seriesById = new Map(series.map((s) => [s.id, s]));
  const studioIsPlayer = new Map(studios.map((s) => [s.id, s.isPlayer]));
  const revenueByStudio = new Map<string, number>();
  const fundByStudio = new Map<string, number>();
  function addRevenue(studioId: string, amount: number) {
    if (amount <= 0) return;
    revenueByStudio.set(studioId, (revenueByStudio.get(studioId) ?? 0) + amount);
    if (!studioIsPlayer.get(studioId)) {
      fundByStudio.set(studioId, (fundByStudio.get(studioId) ?? 0) + amount * CPU_BLOCKBUSTER_FUND_SHARE);
    }
  }

  const studiosById = new Map(studios.map((s) => [s.id, s]));
  const reputationDeltaByStudio = new Map<string, number>();

  movies = movies.map((movie) => {
    if (movie.status === 'Announced' && movie.releaseDate && movie.releaseDate <= nextDate) {
      // A film that already premiered at a festival keeps that score - the wide release
      // doesn't get re-reviewed, it just finally gets a box office run.
      const review = movie.review ?? computeMovieReview(movie, people);
      const franchiseById = new Map(franchises.map((f) => [f.id, f]));
      const movieFranchises = franchisesForMovie(movie, seriesById, franchiseById);
      const reputation = studiosById.get(movie.studioId)?.reputation ?? 50;
      const seasonalMultiplier = activeSeasonalMultiplier(parseGameDate(movie.releaseDate).week, movie.genres);
      const opening = computeOpeningWeekend(
        movie,
        people,
        combinedFranchiseBoost(movieFranchises.map((f) => f.popularity)),
        reputation,
        seasonalMultiplier
      );

      for (const franchise of movieFranchises) {
        const updated = updateFranchisePopularity(franchise, movie, opening);
        franchises = franchises.map((f) => (f.id === updated.id ? updated : f));
      }

      addRevenue(movie.studioId, opening * BOX_OFFICE_REVENUE_SHARE);
      reputationDeltaByStudio.set(
        movie.studioId,
        (reputationDeltaByStudio.get(movie.studioId) ?? 0) + reputationDelta(review.overallScore)
      );
      return { ...movie, status: 'Released' as const, review, boxOffice: [{ week: 1, gross: opening }] };
    }

    if (movie.status === 'Released' && !isBoxOfficeRunFinished(movie.boxOffice)) {
      const previousGross = movie.boxOffice[movie.boxOffice.length - 1].gross;
      const gross = computeNextWeekGross(previousGross, movie.review?.overallScore ?? 50);
      const week = movie.boxOffice.length + 1;
      addRevenue(movie.studioId, gross * BOX_OFFICE_REVENUE_SHARE);
      return { ...movie, boxOffice: [...movie.boxOffice, { week, gross }] };
    }

    return movie;
  });

  if (revenueByStudio.size > 0 || fundByStudio.size > 0 || reputationDeltaByStudio.size > 0) {
    studios = studios.map((s) => {
      const revenue = revenueByStudio.get(s.id);
      const fundGain = fundByStudio.get(s.id);
      const repDelta = reputationDeltaByStudio.get(s.id);
      if (!revenue && !fundGain && !repDelta) return s;
      return {
        ...s,
        cash: s.cash + (revenue ?? 0),
        blockbusterFund: (s.blockbusterFund ?? 0) + (fundGain ?? 0),
        reputation: Math.round(Math.min(100, Math.max(1, s.reputation + (repDelta ?? 0))))
      };
    });
  }

  const cpuScheduled = scheduleReadyProductions(studios, movies, nextDate);
  movies = cpuScheduled.movies;
  studios = cpuScheduled.studios;

  let events = ensureUpcomingEvents(state.awardEvents, nextDate);
  movies = processPremieres(events, movies, people, nextDate);

  const cpuStudioIds = new Set(state.studios.filter((s) => !s.isPlayer).map((s) => s.id));
  events = autoSubmitMovies(events, movies, cpuStudioIds, nextDate);
  events = advanceAwardEvents(events, movies, people, nextDate);

  return { movies, studios, franchises, series, people, gameClock: { currentDate: nextDate }, awardEvents: events };
}

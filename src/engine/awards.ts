import { Movie } from '../types/Movie';
import { Person } from '../types/Person';
import { AwardCategory, AwardEvent, Nominee } from '../types/Awards';
import { AWARD_EVENT_TEMPLATES, datesForTemplate, isBudgetEligible } from '../data/awardEvents';
import { computeMovieReview } from './reviews';
import { uid } from '../utils/id';

const NOMINEE_COUNT = 5;

// Keeps exactly one upcoming/in-progress instance of each template around at all times -
// called on load and after every week advance so new cycles spawn as old ones conclude.
export function ensureUpcomingEvents(events: AwardEvent[], currentDate: string): AwardEvent[] {
  const currentYear = new Date(currentDate).getFullYear();
  const next = [...events];

  for (const template of AWARD_EVENT_TEMPLATES) {
    const hasUpcoming = next.some((e) => e.templateId === template.id && e.winnerDate >= currentDate);
    if (hasUpcoming) continue;

    let year = currentYear;
    let dates = datesForTemplate(template, year);
    if (dates.submissionDeadline < currentDate) {
      year += 1;
      dates = datesForTemplate(template, year);
    }

    next.push({
      id: uid('award'),
      templateId: template.id,
      name: template.name,
      type: template.type,
      budgetRule: template.budgetRule,
      categories: template.categories,
      ...dates,
      submittedMovieIds: [],
      nominees: {},
      winners: {},
      nominationsAnnounced: false,
      winnersAnnounced: false
    });
  }

  return next;
}

interface Candidate {
  personId?: string;
  score: number;
}

function candidateForCategory(category: AwardCategory, movie: Movie): Candidate | null {
  if (!movie.review) return null;

  if (category === 'BestPicture') {
    return { score: movie.review.overallScore };
  }

  const roleByCategory: Partial<Record<AwardCategory, string>> = {
    BestDirector: 'Director',
    BestScreenplay: 'Writer',
    BestCinematography: 'Cinematographer',
    BestEditing: 'Editor',
    BestScore: 'Composer'
  };

  const crewRole = roleByCategory[category];
  if (crewRole) {
    const matches = movie.review.personReviews.filter((pr) => pr.role === crewRole);
    if (matches.length === 0) return null;
    const best = matches.reduce((a, b) => (b.score > a.score ? b : a));
    return { personId: best.personId, score: best.score };
  }

  if (category === 'BestLeadActor' || category === 'BestSupportingActor') {
    const billing = category === 'BestLeadActor' ? 'Lead' : 'Supporting';
    const matches = movie.review.personReviews.filter((pr) => {
      if (pr.role !== 'Actor') return false;
      const character = movie.characters.find((c) => c.actorId === pr.personId);
      return character?.billing === billing;
    });
    if (matches.length === 0) return null;
    const best = matches.reduce((a, b) => (b.score > a.score ? b : a));
    return { personId: best.personId, score: best.score };
  }

  return null;
}

function announceNominees(event: AwardEvent, movies: Movie[]): AwardEvent['nominees'] {
  const submitted = movies.filter(
    (m) => event.submittedMovieIds.includes(m.id) && isBudgetEligible(event.budgetRule, m.budget)
  );
  const nominees: AwardEvent['nominees'] = {};

  for (const category of event.categories) {
    const candidates: Nominee[] = submitted
      .map((movie): Nominee | null => {
        const candidate = candidateForCategory(category, movie);
        if (!candidate) return null;
        return { movieId: movie.id, personId: candidate.personId, score: candidate.score };
      })
      .filter((c): c is Nominee => c !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, NOMINEE_COUNT);

    nominees[category] = candidates;
  }

  return nominees;
}

// Higher score means a better shot at winning, not a guarantee - upsets can and should happen.
function pickWeightedWinner(nominees: Nominee[]): Nominee {
  const weights = nominees.map((n) => n.score ** 2);
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < nominees.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return nominees[i];
  }
  return nominees[nominees.length - 1];
}

function announceWinners(event: AwardEvent): AwardEvent['winners'] {
  const winners: AwardEvent['winners'] = {};
  for (const category of event.categories) {
    const nominees = event.nominees[category];
    if (nominees && nominees.length > 0) {
      winners[category] = pickWeightedWinner(nominees);
    }
  }
  return winners;
}

// Awards shows just consider every eligible release, same as real-world Oscar-style
// qualification - there's no curatorial choice involved, so the player's own movies go in
// automatically here too, exactly like CPU studios'. Festivals are different: they book a
// pre-release premiere (see Movie.premiereEventId) and only take one film at a time, which
// is a genuine choice, so the player still submits to those by hand from the Awards tab;
// CPU studios still get auto-submitted to festivals too, since they have no submission UI.
export function autoSubmitMovies(
  events: AwardEvent[],
  movies: Movie[],
  cpuStudioIds: Set<string>,
  currentDate: string
): AwardEvent[] {
  return events.map((event) => {
    if (currentDate > event.submissionDeadline) return event;

    const newlyEligible = movies
      .filter(
        (m) =>
          (event.type === 'AwardsShow' || cpuStudioIds.has(m.studioId)) &&
          m.status === 'Released' &&
          !event.submittedMovieIds.includes(m.id) &&
          isBudgetEligible(event.budgetRule, m.budget)
      )
      .map((m) => m.id);

    if (newlyEligible.length === 0) return event;
    return { ...event, submittedMovieIds: [...event.submittedMovieIds, ...newlyEligible] };
  });
}

// A movie booked to premiere at a Festival (see premiereEventId) gets its review from that
// festival's showing - treated as happening the moment the festival reveals its nominees,
// so a premiered-but-not-yet-released film can still be judged alongside already-released
// submissions. Already-reviewed movies (wide-released, or already premiered) are untouched.
export function processPremieres(events: AwardEvent[], movies: Movie[], people: Person[], currentDate: string): Movie[] {
  const showingToday = new Set<string>();
  for (const event of events) {
    if (event.type !== 'Festival' || event.nominationsAnnounced || currentDate < event.nominationDate) continue;
    for (const movieId of event.submittedMovieIds) showingToday.add(movieId);
  }
  if (showingToday.size === 0) return movies;

  return movies.map((m) => (showingToday.has(m.id) && !m.review ? { ...m, review: computeMovieReview(m, people) } : m));
}

export function advanceAwardEvents(events: AwardEvent[], movies: Movie[], currentDate: string): AwardEvent[] {
  return events.map((event) => {
    let next = event;

    if (!next.nominationsAnnounced && currentDate >= next.nominationDate) {
      next = { ...next, nominees: announceNominees(next, movies), nominationsAnnounced: true };
    }

    if (next.nominationsAnnounced && !next.winnersAnnounced && currentDate >= next.winnerDate) {
      next = { ...next, winners: announceWinners(next), winnersAnnounced: true };
    }

    return next;
  });
}

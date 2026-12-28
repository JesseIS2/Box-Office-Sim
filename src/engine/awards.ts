import { Movie } from '../types/Movie';
import { Person } from '../types/Person';
import { AwardCategory, AwardEvent, Nominee } from '../types/Awards';
import { AWARD_EVENT_TEMPLATES, datesForTemplate, isBudgetEligible } from '../data/awardEvents';
import { computeMovieReview } from './reviews';
import { uid } from '../utils/id';
import { gameDateYear } from '../utils/date';

const NOMINEE_COUNT = 5;

// Keep this many upcoming/in-progress instances of each template around at all times (not
// just one) - lets the Awards/Festivals tab offer a "year" filter that always has more than
// one real choice, instead of only ever showing a single cycle per event.
const UPCOMING_INSTANCES_PER_TEMPLATE = 3;

export function ensureUpcomingEvents(events: AwardEvent[], currentDate: string): AwardEvent[] {
  const currentYear = gameDateYear(currentDate);
  const next = [...events];

  for (const template of AWARD_EVENT_TEMPLATES) {
    const existing = next.filter((e) => e.templateId === template.id);
    const upcomingCount = existing.filter((e) => e.winnerDate >= currentDate).length;
    const deficit = UPCOMING_INSTANCES_PER_TEMPLATE - upcomingCount;
    if (deficit <= 0) continue;

    // Always append after the latest year already queued for this template, so a later
    // tick never regenerates a year that's already there.
    let year = existing.length > 0 ? Math.max(...existing.map((e) => gameDateYear(e.winnerDate))) + 1 : currentYear;
    if (existing.length === 0 && datesForTemplate(template, year).submissionDeadline < currentDate) {
      year += 1;
    }

    for (let i = 0; i < deficit; i++) {
      const dates = datesForTemplate(template, year);
      next.push({
        id: uid('award'),
        templateId: template.id,
        name: template.name,
        type: template.type,
        budgetRule: template.budgetRule,
        categories: template.categories,
        color: template.color,
        ...dates,
        submittedMovieIds: [],
        nominees: {},
        winners: {},
        nominationsAnnounced: false,
        winnersAnnounced: false
      });
      year += 1;
    }
  }

  return next;
}

interface Candidate {
  personId?: string;
  score: number;
}

// Billing+gender rule for each acting category - every one of these pairs a Billing with
// a Gender (types/Person.ts), so a nominee must match both to qualify. Keeping this as
// data (not a chain of if/else) means a future category split only needs an entry here.
const ACTING_CATEGORY_RULES: Partial<Record<AwardCategory, { billing: 'Lead' | 'Supporting'; gender: string }>> = {
  BestLeadActor: { billing: 'Lead', gender: 'Male' },
  BestLeadActress: { billing: 'Lead', gender: 'Female' },
  BestSupportingActor: { billing: 'Supporting', gender: 'Male' },
  BestSupportingActress: { billing: 'Supporting', gender: 'Female' }
};

function candidateForCategory(category: AwardCategory, movie: Movie, peopleById: Map<string, Person>): Candidate | null {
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

  const actingRule = ACTING_CATEGORY_RULES[category];
  if (actingRule) {
    const matches = movie.review.personReviews.filter((pr) => {
      if (pr.role !== 'Actor') return false;
      const character = movie.characters.find((c) => c.actorId === pr.personId);
      if (character?.billing !== actingRule.billing) return false;
      return peopleById.get(pr.personId)?.gender === actingRule.gender;
    });
    if (matches.length === 0) return null;
    const best = matches.reduce((a, b) => (b.score > a.score ? b : a));
    return { personId: best.personId, score: best.score };
  }

  return null;
}

function announceNominees(event: AwardEvent, movies: Movie[], peopleById: Map<string, Person>): AwardEvent['nominees'] {
  const submitted = movies.filter(
    (m) => event.submittedMovieIds.includes(m.id) && isBudgetEligible(event.budgetRule, m.budget)
  );
  const nominees: AwardEvent['nominees'] = {};

  for (const category of event.categories) {
    const candidates: Nominee[] = submitted
      .map((movie): Nominee | null => {
        const candidate = candidateForCategory(category, movie, peopleById);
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
// automatically here too, exactly like CPU studios'. Eligibility for an AwardsShow is the
// movie's release falling within that event's eligibleYear (the one full calendar year
// before the ceremony's own year) - never submission-deadline-based like a Festival, so a
// movie can never be split across ceremonies or carried over past its one eligible year.
// Festivals are different: they book a pre-release premiere (see Movie.premiereEventId)
// and only take one film at a time, which is a genuine choice, so the player still submits
// to those by hand from the Awards tab; CPU studios still get auto-submitted to festivals
// too, since they have no submission UI.
export function autoSubmitMovies(
  events: AwardEvent[],
  movies: Movie[],
  cpuStudioIds: Set<string>,
  currentDate: string
): AwardEvent[] {
  // A CPU movie should land in at most one Festival total (same "one at a time" rule the
  // player follows by hand via premiereEventId) - tracked across the whole pass, not per
  // event, since this function considers every Festival event in one call.
  const cpuFestivalClaimed = new Set<string>();
  // Every Festival's submission window is open from the start of its year through its own
  // deadline (no lower bound - see the currentDate check below), so on any given week every
  // still-open Festival is checked in the same call and would otherwise all draw from the
  // exact same shared pool of released-and-unclaimed CPU movies. Without a cap, whichever
  // Festival happens to be processed first (events.map runs in a fixed template order,
  // unrelated to whose deadline is soonest) would claim the *entire* pool the very first
  // week any of them become eligible, leaving the other Festivals that year with nothing -
  // capping each Festival's lineup lets the pool stretch across all of them instead.
  const FESTIVAL_TARGET_LINEUP_SIZE = 10;
  for (const event of events) {
    if (event.type !== 'Festival') continue;
    for (const movieId of event.submittedMovieIds) cpuFestivalClaimed.add(movieId);
  }

  return events.map((event) => {
    if (currentDate > event.submissionDeadline) return event;

    let newlyEligible = movies
      .filter((m) => {
        if (m.status !== 'Released') return false;
        if (event.submittedMovieIds.includes(m.id)) return false;
        if (!isBudgetEligible(event.budgetRule, m.budget)) return false;
        if (event.type === 'AwardsShow') {
          return event.eligibleYear !== undefined && m.releaseDate !== undefined && gameDateYear(m.releaseDate) === event.eligibleYear;
        }
        return cpuStudioIds.has(m.studioId) && !cpuFestivalClaimed.has(m.id);
      })
      .map((m) => m.id);

    if (event.type === 'Festival') {
      const remainingSlots = Math.max(0, FESTIVAL_TARGET_LINEUP_SIZE - event.submittedMovieIds.length);
      newlyEligible = newlyEligible.slice(0, remainingSlots);
    }

    if (newlyEligible.length === 0) return event;
    if (event.type === 'Festival') {
      for (const id of newlyEligible) cpuFestivalClaimed.add(id);
    }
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

export function advanceAwardEvents(events: AwardEvent[], movies: Movie[], people: Person[], currentDate: string): AwardEvent[] {
  const peopleById = new Map(people.map((p) => [p.id, p]));
  return events.map((event) => {
    let next = event;

    if (!next.nominationsAnnounced && currentDate >= next.nominationDate) {
      next = { ...next, nominees: announceNominees(next, movies, peopleById), nominationsAnnounced: true };
    }

    if (next.nominationsAnnounced && !next.winnersAnnounced && currentDate >= next.winnerDate) {
      next = { ...next, winners: announceWinners(next), winnersAnnounced: true };
    }

    return next;
  });
}

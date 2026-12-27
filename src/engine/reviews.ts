import { Movie } from '../types/Movie';
import { MovieReview, PersonReview } from '../types/Review';
import { Person, PRIMARY_SKILL_OF_ROLE, Role } from '../types/Person';
import { personBlurb, movieBlurb } from '../generators/reviewBlurbs';

const NOISE_SPREAD = 10;
const WEAKEST_LINK_THRESHOLD = 15;
const WEAKEST_LINK_PULL = 0.3;

// A breakout is a true rarity - someone nobody expected much from suddenly turning in a
// standout turn. Only on the table for people who aren't already known to be good at this
// skill (BREAKOUT_SKILL_CEILING), and even then it almost never fires.
const BREAKOUT_CHANCE = 0.015;
const BREAKOUT_SKILL_CEILING = 50;
const BREAKOUT_BONUS_MIN = 35;
const BREAKOUT_BONUS_MAX = 55;

interface Contribution {
  personId: string;
  role: Role;
  weight: number;
  score: number;
  breakout: boolean;
}

function randomNoise(spread: number): number {
  // Average of 3 uniforms approximates a bell curve.
  return (Math.random() + Math.random() + Math.random() - 1.5) * (spread / 1.5);
}

function genreAffinityBonus(person: Person, movie: Movie): number {
  const relevant = movie.genres.map((g) => person.genreAffinity[g]).filter((v): v is number => v !== undefined);
  if (relevant.length === 0) return 0;
  return relevant.reduce((a, b) => a + b, 0) / relevant.length;
}

function rollBreakoutBonus(trueSkill: number): number {
  if (trueSkill > BREAKOUT_SKILL_CEILING) return 0;
  if (Math.random() >= BREAKOUT_CHANCE) return 0;
  return BREAKOUT_BONUS_MIN + Math.random() * (BREAKOUT_BONUS_MAX - BREAKOUT_BONUS_MIN);
}

function performanceScore(person: Person, role: Role, movie: Movie): { score: number; breakout: boolean } {
  const trueSkill = person.skills[PRIMARY_SKILL_OF_ROLE[role]];
  const breakoutBonus = rollBreakoutBonus(trueSkill);
  const raw = trueSkill + genreAffinityBonus(person, movie) + randomNoise(NOISE_SPREAD) + breakoutBonus;
  const score = Math.min(100, Math.max(1, Math.round(raw)));
  return { score, breakout: breakoutBonus > 0 };
}

export function computeMovieReview(movie: Movie, people: Person[]): MovieReview {
  const peopleById = new Map(people.map((p) => [p.id, p]));
  const contributions: Contribution[] = [];

  const directors = movie.crew.filter((c) => c.role === 'Director');
  const writers = movie.crew.filter((c) => c.role === 'Writer');
  const otherCrew = movie.crew.filter((c) => c.role === 'Cinematographer' || c.role === 'Editor' || c.role === 'Composer');
  const leadActors = movie.characters.filter((c) => c.billing === 'Lead' && c.actorId);
  const supportingActors = movie.characters.filter((c) => c.billing === 'Supporting' && c.actorId);

  function addGroup(entries: { personId: string; role: Role }[], totalWeight: number) {
    if (entries.length === 0) return;
    const weightEach = totalWeight / entries.length;
    for (const entry of entries) {
      const person = peopleById.get(entry.personId);
      if (!person) continue;
      const { score, breakout } = performanceScore(person, entry.role, movie);
      contributions.push({
        personId: entry.personId,
        role: entry.role,
        weight: weightEach,
        score,
        breakout
      });
    }
  }

  addGroup(directors, 0.25);
  addGroup(writers, 0.2);
  addGroup(
    leadActors.map((c) => ({ personId: c.actorId!, role: 'Actor' as Role })),
    0.3
  );
  addGroup(
    supportingActors.map((c) => ({ personId: c.actorId!, role: 'Actor' as Role })),
    0.1
  );
  addGroup(otherCrew, 0.15);

  if (contributions.length === 0) {
    return { overallScore: 1, blurb: movieBlurb(1), personReviews: [] };
  }

  const totalWeight = contributions.reduce((sum, c) => sum + c.weight, 0);
  let overallScore = contributions.reduce((sum, c) => sum + c.score * c.weight, 0) / totalWeight;

  const critical = contributions.filter((c) => c.role === 'Director' || c.role === 'Writer');
  if (critical.length > 0) {
    const criticalAvg = critical.reduce((sum, c) => sum + c.score, 0) / critical.length;
    if (criticalAvg < overallScore - WEAKEST_LINK_THRESHOLD) {
      overallScore -= (overallScore - criticalAvg) * WEAKEST_LINK_PULL;
    }
  }

  overallScore = Math.min(100, Math.max(1, Math.round(overallScore)));

  const personReviews: PersonReview[] = contributions.map((c) => ({
    personId: c.personId,
    role: c.role,
    score: c.score,
    blurb: personBlurb(c.score, c.role, peopleById.get(c.personId)?.name ?? 'This performer', c.breakout),
    breakout: c.breakout
  }));

  return { overallScore, blurb: movieBlurb(overallScore), personReviews };
}

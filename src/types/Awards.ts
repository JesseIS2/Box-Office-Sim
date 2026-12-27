// Every crew position except Producer (a business role, not an artistic one - see
// engine/reviews.ts's weighting, which excludes Producer from the score itself too) gets
// its own category. Acting is further split by billing and by the nominee's own gender
// (Person.gender), matching real-world Actor/Actress-style ceremonies but generalized to
// all 3 genders in types/Person.ts rather than just two.
export const AWARD_CATEGORIES = [
  'BestPicture',
  'BestDirector',
  'BestLeadActorMale',
  'BestLeadActorFemale',
  'BestLeadActorNonBinary',
  'BestSupportingActorMale',
  'BestSupportingActorFemale',
  'BestSupportingActorNonBinary',
  'BestScreenplay',
  'BestCinematography',
  'BestEditing',
  'BestScore'
] as const;

export type AwardCategory = (typeof AWARD_CATEGORIES)[number];

export const AWARD_CATEGORY_LABELS: Record<AwardCategory, string> = {
  BestPicture: 'Best Picture',
  BestDirector: 'Best Director',
  BestLeadActorMale: 'Best Actor (Lead)',
  BestLeadActorFemale: 'Best Actress (Lead)',
  BestLeadActorNonBinary: 'Best Lead Performance (Non-Binary)',
  BestSupportingActorMale: 'Best Actor (Supporting)',
  BestSupportingActorFemale: 'Best Actress (Supporting)',
  BestSupportingActorNonBinary: 'Best Supporting Performance (Non-Binary)',
  BestScreenplay: 'Best Screenplay',
  BestCinematography: 'Best Cinematography',
  BestEditing: 'Best Editing',
  BestScore: 'Best Original Score'
};

export type EventType = 'Festival' | 'AwardsShow';

// Which films a show even considers, based on production budget - festivals don't
// discriminate by budget, but the three awards shows each target a different tier.
export type BudgetRule = 'Any' | 'IndieOnly' | 'BlockbusterOnly';

export interface Nominee {
  movieId: string;
  personId?: string; // absent for movie-level categories like Best Picture
  score: number;
}

export interface AwardEvent {
  id: string;
  templateId: string;
  name: string;
  type: EventType;
  budgetRule: BudgetRule;
  categories: AwardCategory[];
  // Purely a UI accent (left border/badge color) so the 5 festivals are visually
  // distinguishable at a glance - absent on events from before this existed, and on the
  // 3 AwardsShows (which weren't asked to be color-coded).
  color?: string;
  submissionDeadline: string; // ISO date
  nominationDate: string; // ISO date
  winnerDate: string; // ISO date
  submittedMovieIds: string[];
  nominees: Partial<Record<AwardCategory, Nominee[]>>;
  winners: Partial<Record<AwardCategory, Nominee>>;
  nominationsAnnounced: boolean;
  winnersAnnounced: boolean;
}

export const AWARD_CATEGORIES = [
  'BestPicture',
  'BestDirector',
  'BestLeadActor',
  'BestSupportingActor',
  'BestScreenplay',
  'BestCinematography',
  'BestEditing',
  'BestScore'
] as const;

export type AwardCategory = (typeof AWARD_CATEGORIES)[number];

export const AWARD_CATEGORY_LABELS: Record<AwardCategory, string> = {
  BestPicture: 'Best Picture',
  BestDirector: 'Best Director',
  BestLeadActor: 'Best Lead Actor',
  BestSupportingActor: 'Best Supporting Actor',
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
  submissionDeadline: string; // ISO date
  nominationDate: string; // ISO date
  winnerDate: string; // ISO date
  submittedMovieIds: string[];
  nominees: Partial<Record<AwardCategory, Nominee[]>>;
  winners: Partial<Record<AwardCategory, Nominee>>;
  nominationsAnnounced: boolean;
  winnersAnnounced: boolean;
}

// Every crew position except Producer (a business role, not an artistic one - see
// engine/reviews.ts's weighting, which excludes Producer from the score itself too; as of
// 2026-12-28 Producer is also no longer a castable crew role at all, see types/Person.ts)
// gets its own category. Acting is split by billing and by the nominee's own gender
// (Person.gender) into the traditional 4 categories - a Non-Binary variant existed
// 2026-12-26 through 2026-12-28 but was removed: too few Non-Binary parts get cast for it
// to ever have more than one real nominee, which read as a bug, not a reflection of real
// scarcity. Don't reintroduce a Non-Binary acting category without the user asking.
export const AWARD_CATEGORIES = [
  'BestPicture',
  'BestDirector',
  'BestLeadActor',
  'BestLeadActress',
  'BestSupportingActor',
  'BestSupportingActress',
  'BestScreenplay',
  'BestCinematography',
  'BestEditing',
  'BestScore'
] as const;

export type AwardCategory = (typeof AWARD_CATEGORIES)[number];

export const AWARD_CATEGORY_LABELS: Record<AwardCategory, string> = {
  BestPicture: 'Best Picture',
  BestDirector: 'Best Director',
  BestLeadActor: 'Best Actor',
  BestLeadActress: 'Best Actress',
  BestSupportingActor: 'Best Supporting Actor',
  BestSupportingActress: 'Best Supporting Actress',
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
  // AwardsShows only - the single full calendar year whose releases are eligible for this
  // ceremony (always ceremonyYear - 1, see data/awardEvents.ts's datesForTemplate).
  // Festivals never set this; they stay purely submission/budget driven.
  eligibleYear?: number;
  submissionDeadline: string; // "<year>-W<week>", see utils/date.ts
  nominationDate: string;
  winnerDate: string;
  submittedMovieIds: string[];
  nominees: Partial<Record<AwardCategory, Nominee[]>>;
  winners: Partial<Record<AwardCategory, Nominee>>;
  nominationsAnnounced: boolean;
  winnersAnnounced: boolean;
}

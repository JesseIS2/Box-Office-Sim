import { AwardCategory, BudgetRule, EventType } from '../types/Awards';
import { formatGameDate } from '../utils/date';

// A film's production budget (see engine/budget.ts) must fall below this to be eligible
// for the Indie Awards, or at/above this for the Blockbuster Awards. The Oscars
// don't care about budget at all.
export const INDIE_BUDGET_CEILING = 20_000_000;
export const BLOCKBUSTER_BUDGET_FLOOR = 100_000_000;

export function isBudgetEligible(rule: BudgetRule, budget: number): boolean {
  if (rule === 'IndieOnly') return budget < INDIE_BUDGET_CEILING;
  if (rule === 'BlockbusterOnly') return budget >= BLOCKBUSTER_BUDGET_FLOOR;
  return true;
}

// Fictional festivals/awards show, not real-world ones.
export interface AwardEventTemplate {
  id: string;
  name: string;
  type: EventType;
  budgetRule: BudgetRule;
  categories: AwardCategory[];
  color?: string;
  // Festivals only - fixed week-of-year (1-52) offsets, fired once a year. AwardsShows
  // always nominate on Week 1 / announce winners on Week 2 of their own ceremony year
  // instead (see datesForTemplate below), so they don't use these at all.
  submissionWeek?: number;
  nominationWeek?: number;
  winnerWeek?: number;
}

const LEAD_ACTING_CATEGORIES: AwardCategory[] = ['BestLeadActor', 'BestLeadActress'];
const ALL_ACTING_CATEGORIES: AwardCategory[] = [...LEAD_ACTING_CATEGORIES, 'BestSupportingActor', 'BestSupportingActress'];

// Renamed to real cities 2026-12-28, per explicit user request - this overrides the usual
// "fictional places only" convention for festivals specifically (the ids are kept stable
// regardless, see the comment on datesForTemplate/AwardEvent.templateId). All 5 now carry
// the full category set, same as the Oscars - also per explicit request ("not just 2 or 3").
export const AWARD_EVENT_TEMPLATES: AwardEventTemplate[] = [
  {
    id: 'lagoon',
    name: 'New York City Film Festival',
    type: 'Festival',
    budgetRule: 'Any',
    categories: ['BestPicture', 'BestDirector', ...ALL_ACTING_CATEGORIES, 'BestScreenplay', 'BestCinematography', 'BestEditing', 'BestScore'],
    submissionWeek: 6,
    nominationWeek: 8,
    winnerWeek: 9,
    color: '#2a9d8f'
  },
  {
    id: 'riviera',
    name: 'Tokyo Film Festival',
    type: 'Festival',
    budgetRule: 'Any',
    categories: ['BestPicture', 'BestDirector', ...ALL_ACTING_CATEGORIES, 'BestScreenplay', 'BestCinematography', 'BestEditing', 'BestScore'],
    submissionWeek: 14,
    nominationWeek: 16,
    winnerWeek: 17,
    color: '#e76f51'
  },
  {
    id: 'timberline',
    name: 'Paris Film Festival',
    type: 'Festival',
    budgetRule: 'Any',
    categories: ['BestPicture', 'BestDirector', ...ALL_ACTING_CATEGORIES, 'BestScreenplay', 'BestCinematography', 'BestEditing', 'BestScore'],
    submissionWeek: 23,
    nominationWeek: 25,
    winnerWeek: 26,
    color: '#588157'
  },
  {
    id: 'frostlight',
    name: 'Cairo Film Festival',
    type: 'Festival',
    budgetRule: 'Any',
    categories: ['BestPicture', 'BestDirector', ...ALL_ACTING_CATEGORIES, 'BestScreenplay', 'BestCinematography', 'BestEditing', 'BestScore'],
    submissionWeek: 31,
    nominationWeek: 34,
    winnerWeek: 35,
    color: '#457b9d'
  },
  {
    id: 'harborview',
    name: 'Sydney Film Festival',
    type: 'Festival',
    budgetRule: 'Any',
    categories: ['BestPicture', 'BestDirector', ...ALL_ACTING_CATEGORIES, 'BestScreenplay', 'BestCinematography', 'BestEditing', 'BestScore'],
    submissionWeek: 40,
    nominationWeek: 42,
    winnerWeek: 43,
    color: '#e9c46a'
  },
  {
    id: 'indie-awards',
    name: 'The Indie Awards',
    type: 'AwardsShow',
    budgetRule: 'IndieOnly',
    categories: ['BestPicture', 'BestDirector', 'BestScreenplay', ...LEAD_ACTING_CATEGORIES]
  },
  {
    id: 'blockbuster-awards',
    name: 'The Blockbuster Awards',
    type: 'AwardsShow',
    budgetRule: 'BlockbusterOnly',
    categories: ['BestPicture', 'BestDirector', ...LEAD_ACTING_CATEGORIES, 'BestCinematography', 'BestScore']
  },
  {
    id: 'golden-reels',
    name: 'The Oscars',
    type: 'AwardsShow',
    budgetRule: 'Any',
    categories: [
      'BestPicture',
      'BestDirector',
      ...ALL_ACTING_CATEGORIES,
      'BestScreenplay',
      'BestCinematography',
      'BestEditing',
      'BestScore'
    ]
  }
];

// Festivals: fixed week-of-year offsets within `year`, unchanged cycle-to-cycle.
// AwardsShows: nominate on Week 1 / announce winners on Week 2 of `year` (the ceremony
// year), considering only movies released during the *entire prior year* (`eligibleYear`)
// - per explicit user request, so a movie's eligibility always covers its actual release
// year, never splits across ceremonies or carries over indefinitely. Submission (in the
// AwardEvent/autoSubmitMovies sense) still exists for AwardsShows - it's just driven by
// `eligibleYear` instead of a submission window, and `submissionDeadline` is set equal to
// `nominationDate` so autoSubmitMovies' existing "stop once submission closes" guard still
// works unchanged. Festivals don't use eligibleYear at all - they stay purely
// submission/budget driven, exactly as before.
export function datesForTemplate(template: AwardEventTemplate, year: number) {
  if (template.type === 'AwardsShow') {
    return {
      eligibleYear: year - 1,
      submissionDeadline: formatGameDate(year, 1),
      nominationDate: formatGameDate(year, 1),
      winnerDate: formatGameDate(year, 2)
    };
  }
  return {
    submissionDeadline: formatGameDate(year, template.submissionWeek!),
    nominationDate: formatGameDate(year, template.nominationWeek!),
    winnerDate: formatGameDate(year, template.winnerWeek!)
  };
}

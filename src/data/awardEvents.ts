import { AwardCategory, BudgetRule, EventType } from '../types/Awards';

// A film's production budget (see engine/budget.ts) must fall below this to be eligible
// for the Indie Awards, or at/above this for the Blockbuster Awards. The Golden Reels
// don't care about budget at all.
export const INDIE_BUDGET_CEILING = 20_000_000;
export const BLOCKBUSTER_BUDGET_FLOOR = 100_000_000;

export function isBudgetEligible(rule: BudgetRule, budget: number): boolean {
  if (rule === 'IndieOnly') return budget < INDIE_BUDGET_CEILING;
  if (rule === 'BlockbusterOnly') return budget >= BLOCKBUSTER_BUDGET_FLOOR;
  return true;
}

// Fictional festivals/awards show, not real-world ones. Each fires once a year on fixed
// day-of-year offsets; see engine/awards.ts for how instances get spawned from these.
export interface AwardEventTemplate {
  id: string;
  name: string;
  type: EventType;
  budgetRule: BudgetRule;
  categories: AwardCategory[];
  submissionDay: number; // day of year
  nominationDay: number;
  winnerDay: number;
}

export const AWARD_EVENT_TEMPLATES: AwardEventTemplate[] = [
  {
    id: 'lagoon',
    name: 'Lagoon Film Festival',
    type: 'Festival',
    budgetRule: 'Any',
    categories: ['BestPicture', 'BestDirector'],
    submissionDay: 40,
    nominationDay: 55,
    winnerDay: 62
  },
  {
    id: 'riviera',
    name: 'Riviera Film Festival',
    type: 'Festival',
    budgetRule: 'Any',
    categories: ['BestPicture', 'BestDirector', 'BestLeadActor'],
    submissionDay: 100,
    nominationDay: 115,
    winnerDay: 122
  },
  {
    id: 'timberline',
    name: 'Timberline Film Festival',
    type: 'Festival',
    budgetRule: 'Any',
    categories: ['BestPicture', 'BestDirector', 'BestScreenplay'],
    submissionDay: 160,
    nominationDay: 175,
    winnerDay: 182
  },
  {
    id: 'frostlight',
    name: 'Frostlight Film Festival',
    type: 'Festival',
    budgetRule: 'Any',
    categories: ['BestPicture', 'BestDirector', 'BestCinematography'],
    submissionDay: 220,
    nominationDay: 235,
    winnerDay: 242
  },
  {
    id: 'harborview',
    name: 'Harborview Film Festival',
    type: 'Festival',
    budgetRule: 'Any',
    categories: ['BestPicture', 'BestDirector', 'BestEditing'],
    submissionDay: 280,
    nominationDay: 295,
    winnerDay: 302
  },
  {
    id: 'indie-awards',
    name: 'The Indie Awards',
    type: 'AwardsShow',
    budgetRule: 'IndieOnly',
    categories: ['BestPicture', 'BestDirector', 'BestScreenplay', 'BestLeadActor'],
    submissionDay: 70,
    nominationDay: 85,
    winnerDay: 92
  },
  {
    id: 'blockbuster-awards',
    name: 'The Blockbuster Awards',
    type: 'AwardsShow',
    budgetRule: 'BlockbusterOnly',
    categories: ['BestPicture', 'BestDirector', 'BestLeadActor', 'BestCinematography', 'BestScore'],
    submissionDay: 190,
    nominationDay: 205,
    winnerDay: 212
  },
  {
    id: 'golden-reels',
    name: 'The Golden Reels',
    type: 'AwardsShow',
    budgetRule: 'Any',
    categories: [
      'BestPicture',
      'BestDirector',
      'BestLeadActor',
      'BestSupportingActor',
      'BestScreenplay',
      'BestCinematography',
      'BestEditing',
      'BestScore'
    ],
    submissionDay: 320,
    nominationDay: 345,
    winnerDay: 352
  }
];

function dateForDayOfYear(year: number, dayOfYear: number): string {
  const d = new Date(year, 0, 1);
  d.setDate(d.getDate() + (dayOfYear - 1));
  return d.toISOString().slice(0, 10);
}

export function datesForTemplate(template: AwardEventTemplate, year: number) {
  return {
    submissionDeadline: dateForDayOfYear(year, template.submissionDay),
    nominationDate: dateForDayOfYear(year, template.nominationDay),
    winnerDate: dateForDayOfYear(year, template.winnerDay)
  };
}

import { Person } from '../types/Person';
import { Deal } from '../types/Deal';

// How much guaranteed cash one point (1% of box-office gross) is worth to a person
// when they're deciding whether to accept a deal. Points are a gamble - the movie
// might flop - so they're priced well below a naive share of a hit's gross.
const POINT_CASH_VALUE_RATE = 0.12;

// A deal worth less than this fraction of salaryExpectation isn't on the table at
// any odds - below here, negotiating harder doesn't help.
const MIN_VIABLE_RATIO = 0.6;

export function pointCashValue(person: Person): number {
  return person.salaryExpectation * POINT_CASH_VALUE_RATE;
}

export function dealValue(deal: Deal, person: Person): number {
  return deal.salary + deal.points * pointCashValue(person);
}

// The deal the game recommends: all cash, matching the person's expectation exactly.
// Guaranteed to be accepted - the "don't think about it" offer.
export function recommendedDeal(person: Person): Deal {
  return { salary: Math.round(person.salaryExpectation / 1000) * 1000, points: 0 };
}

// 1.0 at or above full expected value, falling off linearly to 0 at MIN_VIABLE_RATIO.
export function acceptanceChance(deal: Deal, person: Person): number {
  const ratio = dealValue(deal, person) / person.salaryExpectation;
  if (ratio >= 1) return 1;
  return Math.max(0, (ratio - MIN_VIABLE_RATIO) / (1 - MIN_VIABLE_RATIO));
}

export function rollDeal(deal: Deal, person: Person): boolean {
  return Math.random() < acceptanceChance(deal, person);
}

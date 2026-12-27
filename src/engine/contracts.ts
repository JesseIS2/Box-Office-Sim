import { Contract } from '../types/Contract';

export const CONTRACT_MOVIE_OPTIONS = [2, 3, 4, 5];

// At most one active contract can exist per (franchise, character name) at a time -
// enforced by checking this before letting the player sign a new one.
export function findActiveContractForCharacter(
  contracts: Contract[],
  franchiseId: string,
  characterName: string
): Contract | undefined {
  return contracts.find((c) => c.franchiseId === franchiseId && c.characterName === characterName && c.moviesRemaining > 0);
}

// The cash paid upfront to cover every movie beyond the one being cast right now - the
// current movie's own cost is still just deal.salary, counted the normal way in its budget.
export function contractPrepaymentCost(totalMovies: number, perMovieSalary: number): number {
  return (totalMovies - 1) * perMovieSalary;
}

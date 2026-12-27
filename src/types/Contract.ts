import { Deal } from './Deal';

// A long-term deal: an actor committed to playing one named character across several
// movies in one Franchise. Paid upfront in full at signing (see engine/contracts.ts) -
// each remaining movie can then cast them into that exact character for free, using the
// same salary/points split locked in at signing. Matched by character name, not a
// persistent character id - there's no other notion of a recurring character in this game.
export interface Contract {
  id: string;
  personId: string;
  franchiseId: string;
  characterName: string;
  moviesRemaining: number;
  totalMovies: number;
  deal: Deal;
}

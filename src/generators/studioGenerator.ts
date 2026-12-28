import { Studio } from '../types/Studio';
import { uid } from '../utils/id';

export const STARTING_BUDGET_OPTIONS = [50_000_000, 100_000_000, 500_000_000, 1_000_000_000, 2_000_000_000] as const;

export function createPlayerStudio(name = 'Untitled Pictures', cash: number = STARTING_BUDGET_OPTIONS[0]): Studio {
  return {
    id: uid('studio'),
    name,
    isPlayer: true,
    cash,
    reputation: 50,
    movieIds: []
  };
}

// Fictional rival studios, not real ones - same reasoning as the fictional festivals/awards.
// Expanded from 5 to 8 (2026-12-28, per explicit user request for a bigger industry overall
// - too few movies were being released per year, Oscar-eligible pool included) - more
// studios greenlighting in parallel is a simpler, more realistic lever than making any one
// studio greenlight faster.
const CPU_STUDIO_NAMES = [
  'Silver Arc Pictures',
  'Northline Entertainment',
  'Vantage Media',
  'Echo Ridge Films',
  'Crown & Anchor Studios',
  'Blackwood Pictures',
  'Harborlight Films',
  'Redstone Media Group'
];

export function createCpuStudios(): Studio[] {
  return CPU_STUDIO_NAMES.map((name) => ({
    id: uid('studio'),
    name,
    isPlayer: false,
    cash: 50_000_000,
    reputation: 50,
    movieIds: [],
    blockbusterFund: 0
  }));
}

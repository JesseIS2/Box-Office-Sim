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
const CPU_STUDIO_NAMES = [
  'Silver Arc Pictures',
  'Northline Entertainment',
  'Vantage Media',
  'Echo Ridge Films',
  'Crown & Anchor Studios'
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

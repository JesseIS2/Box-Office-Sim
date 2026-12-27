import { Character, CrewMember } from '../types/Movie';
import { Person } from '../types/Person';
import { effectiveLocationCostFactor, LOCATIONS } from '../data/locations';

const PRODUCTION_COST_PER_MINUTE = 60_000;
const CAST_COST_OVERHEAD = 1.1; // insurance, union fees, contingency, etc.

export interface BudgetInputs {
  crew: CrewMember[];
  characters: Character[];
  runtimeMinutes: number;
  locations: string[];
  locales: string[];
}

// The production budget is never something the player types in directly - it's always
// the actual cost of who they hired plus a runtime/location-driven production overhead.
export function computeCastCost(
  inputs: Pick<BudgetInputs, 'crew' | 'characters'>,
  peopleById: Map<string, Person>
): number {
  // Falls back to raw salaryExpectation for crew/characters saved before deals existed.
  const crewCost = inputs.crew.reduce(
    (sum, c) => sum + (c.deal?.salary ?? peopleById.get(c.personId)?.salaryExpectation ?? 0),
    0
  );
  const actorCost = inputs.characters.reduce((sum, c) => {
    if (!c.actorId) return sum;
    return sum + (c.actorDeal?.salary ?? peopleById.get(c.actorId)?.salaryExpectation ?? 0);
  }, 0);
  return crewCost + actorCost;
}

function locationCostFactor(locationIds: string[], localeIds: string[]): number {
  if (locationIds.length === 0) return 1;
  const factors = locationIds.map((id) => {
    const location = LOCATIONS.find((l) => l.id === id);
    return location ? effectiveLocationCostFactor(location, localeIds) : 1;
  });
  return factors.reduce((a, b) => a + b, 0) / factors.length;
}

export function computeProductionBudget(inputs: BudgetInputs, peopleById: Map<string, Person>): number {
  const castCost = computeCastCost(inputs, peopleById);
  const factor = locationCostFactor(inputs.locations, inputs.locales);
  const raw = castCost * CAST_COST_OVERHEAD + inputs.runtimeMinutes * PRODUCTION_COST_PER_MINUTE * factor;
  return Math.round(raw / 100_000) * 100_000;
}

import { Person } from '../types/Person';

export const ENERGY_COST_PER_ROLE = 40;
const MAX_ENERGY = 100;

export function hasEnergyForRole(person: Person): boolean {
  return person.energy >= ENERGY_COST_PER_ROLE;
}

// Applied once, at the moment someone is newly hired into a role - not refunded if they're
// later removed, and not re-applied by renegotiating an existing assignment's deal.
export function depleteEnergy(people: Person[], personIds: string[]): Person[] {
  if (personIds.length === 0) return people;
  const ids = new Set(personIds);
  return people.map((p) => (ids.has(p.id) ? { ...p, energy: Math.max(0, p.energy - ENERGY_COST_PER_ROLE) } : p));
}

// Called once per in-game week, for everyone - each person recovers at their own fixed rate.
export function recoverEnergy(people: Person[]): Person[] {
  return people.map((p) => ({ ...p, energy: Math.min(MAX_ENERGY, p.energy + p.energyRecoveryRate) }));
}

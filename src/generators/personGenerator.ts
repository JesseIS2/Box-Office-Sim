import { Gender, Person, PRIMARY_SKILL_OF_ROLE, Role, ROLES, Skill, SKILLS } from '../types/Person';
import { Genre, GENRES } from '../types/Genre';
import { uniqueFullName } from './names';
import { uid } from '../utils/id';

const ROLE_WEIGHTS: Record<Role, number> = {
  Actor: 45,
  Director: 10,
  Writer: 15,
  Cinematographer: 8,
  Editor: 8,
  Composer: 8
};

function weightedRole(exclude?: Role): Role {
  const candidates = ROLES.filter((r) => r !== exclude);
  const totalWeight = candidates.reduce((sum, r) => sum + ROLE_WEIGHTS[r], 0);
  let roll = Math.random() * totalWeight;
  for (const role of candidates) {
    roll -= ROLE_WEIGHTS[role];
    if (roll <= 0) return role;
  }
  return candidates[candidates.length - 1];
}

function randomInRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function clampedNormal(mean: number, spread: number, min = 1, max = 100): number {
  // Average of 3 uniforms approximates a bell curve without pulling in a stats library.
  const noise = (Math.random() + Math.random() + Math.random() - 1.5) * (spread / 1.5);
  return Math.round(Math.min(max, Math.max(min, mean + noise)));
}

function pickRoles(): Role[] {
  const primary = weightedRole();
  const roles = [primary];
  if (Math.random() < 0.15) {
    roles.push(weightedRole(primary));
  }
  return roles;
}

function generateSkills(roles: Role[]): Record<Skill, number> {
  const primarySkills = new Set(roles.map((r) => PRIMARY_SKILL_OF_ROLE[r]));
  const skills = {} as Record<Skill, number>;
  for (const skill of SKILLS) {
    skills[skill] = primarySkills.has(skill) ? clampedNormal(68, 20) : clampedNormal(20, 14);
  }
  // Occasional hidden talent in a skill outside their main roles.
  if (Math.random() < 0.05) {
    const candidates = SKILLS.filter((s) => !primarySkills.has(s));
    const bonusSkill = candidates[Math.floor(Math.random() * candidates.length)];
    skills[bonusSkill] = Math.min(100, skills[bonusSkill] + 25);
  }
  return skills;
}

function generateFame(primarySkillAvg: number): number {
  let fame = primarySkillAvg * 0.4 + randomInRange(0, 40);
  if (Math.random() < 0.05) fame *= 1.4; // breakout star
  return Math.round(Math.min(100, Math.max(1, fame)));
}

function generateGenreAffinity(): Partial<Record<Genre, number>> {
  const count = 1 + Math.floor(Math.random() * 3);
  const shuffled = [...GENRES].sort(() => Math.random() - 0.5);
  const affinity: Partial<Record<Genre, number>> = {};
  for (let i = 0; i < count; i++) {
    affinity[shuffled[i]] = Math.round(randomInRange(-8, 20));
  }
  return affinity;
}

function generateScoutingNoise(fame: number): Record<Skill, number> {
  const noiseRange = Math.max(4, 15 - fame * 0.1);
  const noise = {} as Record<Skill, number>;
  for (const skill of SKILLS) {
    noise[skill] = Math.round(randomInRange(-noiseRange, noiseRange));
  }
  return noise;
}

function generateSalary(primarySkillAvg: number, fame: number): number {
  const raw = 40000 + fame ** 2 * 300 + primarySkillAvg * 2000;
  return Math.round(raw / 1000) * 1000;
}

// Independent of name - the name list isn't split by gender, so there's nothing to key off.
function genderFromRoll(roll: number): Gender {
  return roll < 0.5 ? 'Male' : 'Female';
}

function generateGender(): Gender {
  return genderFromRoll(Math.random());
}

// For migrating a save made before this field existed - a fresh Math.random() pick would
// reassign (and visibly flicker) a person's gender on every load until something else
// happened to re-save them, so this derives a value that's stable across loads instead.
export function deterministicGender(id: string): Gender {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return genderFromRoll((Math.abs(hash) % 1000) / 1000);
}

// Non-Binary was removed as a gender value 2026-12-28 (see types/Person.ts) - any already-
// saved person/character with that old value is remapped here, using the same
// deterministic-hash approach as deterministicGender so a given id always lands on the
// same Male/Female result across reloads instead of flickering.
export function remapLegacyGender(id: string, gender: string | undefined): Gender {
  if (gender === 'Male' || gender === 'Female') return gender;
  return deterministicGender(id);
}

export function generatePerson(usedNames: Set<string>): Person {
  const roles = pickRoles();
  const skills = generateSkills(roles);
  const primarySkills = roles.map((r) => skills[PRIMARY_SKILL_OF_ROLE[r]]);
  const primarySkillAvg = primarySkills.reduce((a, b) => a + b, 0) / primarySkills.length;
  const fame = generateFame(primarySkillAvg);
  const fullName = uniqueFullName(usedNames);

  return {
    id: uid('person'),
    name: fullName,
    gender: generateGender(),
    roles,
    skills,
    scoutingNoise: generateScoutingNoise(fame),
    fame,
    genreAffinity: generateGenreAffinity(),
    salaryExpectation: generateSalary(primarySkillAvg, fame),
    energy: 100,
    energyRecoveryRate: Math.round(randomInRange(8, 20))
  };
}

// The industry is sized in whole pages of the People tab (see components/PeopleTab.tsx's
// PAGE_SIZE) rather than a raw headcount, per explicit user request - keep these two
// constants in sync if either one changes.
const PEOPLE_PAGE_SIZE = 25;
export const INDUSTRY_PAGE_COUNT = 400;
export const DEFAULT_INDUSTRY_SIZE = PEOPLE_PAGE_SIZE * INDUSTRY_PAGE_COUNT;

export function generateIndustry(count = DEFAULT_INDUSTRY_SIZE): Person[] {
  const usedNames = new Set<string>();
  return Array.from({ length: count }, () => generatePerson(usedNames));
}

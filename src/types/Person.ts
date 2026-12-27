import { Genre } from './Genre';

export const ROLES = [
  'Director',
  'Writer',
  'Producer',
  'Actor',
  'Cinematographer',
  'Editor',
  'Composer'
] as const;

export type Role = (typeof ROLES)[number];

export const SKILLS = [
  'Acting',
  'Directing',
  'Writing',
  'Producing',
  'Cinematography',
  'Editing',
  'Composing'
] as const;

export type Skill = (typeof SKILLS)[number];

export const GENDERS = ['Male', 'Female', 'Non-Binary'] as const;

export type Gender = (typeof GENDERS)[number];

export const PRIMARY_SKILL_OF_ROLE: Record<Role, Skill> = {
  Director: 'Directing',
  Writer: 'Writing',
  Producer: 'Producing',
  Actor: 'Acting',
  Cinematographer: 'Cinematography',
  Editor: 'Editing',
  Composer: 'Composing'
};

export interface Person {
  id: string;
  name: string;
  gender: Gender;
  roles: Role[];
  // True skill values (1-100), hidden from the player. The UI only ever shows a
  // fuzzed range/grade derived from these - the reviews after release are what
  // reveal how a person actually performed.
  skills: Record<Skill, number>;
  // Fixed per-person, per-skill offset between true skill and what scouting/buzz leads the
  // player to believe. Lets the UI show a believable-but-imperfect read on talent instead of
  // the exact number - the only way to really know is to see the reviews after release.
  scoutingNoise: Record<Skill, number>;
  fame: number; // 1-100, drives star power and salary expectations
  genreAffinity: Partial<Record<Genre, number>>; // -20..+20 modifier applied to effective skill when working in that genre
  salaryExpectation: number;
  // Being cast in a role costs energy (see engine/energy.ts) - a person too drained can't
  // be hired until they've recovered, so the same stars can't fill every production at once.
  energy: number; // 0-100
  energyRecoveryRate: number; // regained per in-game week, fixed per person
}

import { Genre } from './Genre';
import { Gender, Role } from './Person';
import { MovieReview } from './Review';
import { Deal } from './Deal';

export type MarketingStrategy = 'Minimal' | 'Standard' | 'Wide' | 'Saturation';

export type MovieStatus = 'InProduction' | 'Announced' | 'Released';

// Sub-stages of 'InProduction'. Writing and Filming each take a number of weeks driven
// by the relevant crew's skill and the runtime (see engine/production.ts); CastingStall
// is a pause between them with no weeks ticking down until every crew role and character
// has someone attached. ReadyForRelease means production is done and it can be scheduled.
export type ProductionPhase = 'Writing' | 'CastingStall' | 'Filming' | 'ReadyForRelease';

export type Billing = 'Lead' | 'Supporting';

// Non-acting crew: one person filling one role.
export interface CrewMember {
  personId: string;
  role: Exclude<Role, 'Actor'>;
  deal: Deal;
}

// A role in the story, defined at the pitch stage before anyone is cast in it.
// actorId/actorDeal are filled in later, during casting - which stays open for the life
// of the movie (see CastingBrowser), not just at creation time.
export interface Character {
  id: string;
  name: string;
  billing: Billing;
  // Optional, not enforced against the actor cast in the role - purely informational for
  // the player's own casting choices and flavor, same spirit as genreAffinity being a
  // nudge rather than a hard rule. Absent on characters from saves made before this field
  // existed.
  gender?: Gender;
  actorId?: string;
  actorDeal?: Deal;
}

export interface BoxOfficeWeek {
  week: number;
  gross: number;
}

export interface Movie {
  id: string;
  title: string;
  genres: Genre[]; // 1-3
  locales: string[]; // the story's setting(s) (see data/locales.ts) - decided at the pitch stage
  locations: string[]; // real-world filming locations (see data/locations.ts) - decided against the locales
  characters: Character[];
  crew: CrewMember[];
  runtimeMinutes: number;
  budget: number;
  productionPhase: ProductionPhase;
  productionWeeksRemaining: number; // counts down during Writing/Filming; frozen (0) during CastingStall
  // Marketing and release are decided later, once production is underway and the
  // schedule is clearer - not at the pitch stage. See ReleaseScheduler.
  marketingSpend?: number;
  marketingStrategy?: MarketingStrategy;
  releaseDate?: string; // ISO date
  // The Series this movie belongs to - usually zero or one, but more than one means a
  // crossover (and, since each Series has its own Franchise, a crossover can span
  // multiple Franchises). See types/Series.ts.
  seriesIds: string[];
  studioId: string;
  status: MovieStatus;
  // A movie can be booked to premiere at a Festival before its wide release - its review
  // then comes from that festival showing instead of from the eventual theatrical release.
  // premiereEventId is set at submission time; review is filled in once the festival's
  // nomination date (its "showing") arrives. See engine/awards.ts's processPremieres.
  premiereEventId?: string;
  premiereEventName?: string;
  review?: MovieReview;
  boxOffice: BoxOfficeWeek[];
}

import { Genre } from '../types/Genre';

// Recurring, in-fiction calendar events that nudge opening weekends up (never down) while
// they're running - same week-of-year-offset idea as the Festivals in data/awardEvents.ts,
// but these don't get their own AwardEvent records; they're just a multiplier looked up at
// release time (see engine/boxOffice.ts's computeOpeningWeekend / activeSeasonalMultiplier
// below). Some are general (every movie releasing that week gets the bump), some are
// genre-specific, and the windows are sized in weeks, not single-week spikes, per explicit
// user request ("some should last multiple weeks, like the summer season"). Kept
// non-overlapping across different genres/general so multipliers rarely stack more than
// one deep; activeSeasonalMultiplier caps the combined result regardless.
export interface BoxOfficeEventTemplate {
  id: string;
  name: string;
  startWeek: number; // inclusive, week-of-year (1-52)
  endWeek: number; // inclusive
  multiplier: number;
  genre?: Genre; // undefined = boosts every movie releasing in the window, regardless of genre
}

export const BOX_OFFICE_EVENT_TEMPLATES: BoxOfficeEventTemplate[] = [
  { id: 'spring-break', name: 'Spring Break', startWeek: 11, endWeek: 13, multiplier: 1.2, genre: 'Family' },
  { id: 'summer-season', name: 'Summer Blockbuster Season', startWeek: 22, endWeek: 35, multiplier: 1.25 },
  { id: 'horror-season', name: 'Horror Season', startWeek: 40, endWeek: 43, multiplier: 1.4, genre: 'Horror' },
  { id: 'awards-season', name: 'Awards Season', startWeek: 44, endWeek: 48, multiplier: 1.2, genre: 'Biopic' },
  { id: 'holiday-season', name: 'Holiday Box Office Rush', startWeek: 49, endWeek: 52, multiplier: 1.3 }
];

const MAX_COMBINED_MULTIPLIER = 1.6;

// The combined multiplier for a movie with the given genres releasing on the given
// week-of-year - 1 (no effect) if nothing's running. Multiple matching events (a general
// one plus a genre one, say) stack multiplicatively, capped so an unlucky pile-up never
// gets out of hand.
export function activeSeasonalMultiplier(week: number, genres: readonly Genre[]): number {
  const combined = BOX_OFFICE_EVENT_TEMPLATES.reduce((acc, event) => {
    if (week < event.startWeek || week > event.endWeek) return acc;
    if (event.genre && !genres.includes(event.genre)) return acc;
    return acc * event.multiplier;
  }, 1);
  return Math.min(MAX_COMBINED_MULTIPLIER, combined);
}

// Which events (if any) are currently boosting a release this week - purely for display
// (see components/Dashboard.tsx or a movie's own page), not used in the gross calculation
// itself.
export function activeSeasonalEvents(week: number, genres: readonly Genre[]): BoxOfficeEventTemplate[] {
  return BOX_OFFICE_EVENT_TEMPLATES.filter(
    (event) => week >= event.startWeek && week <= event.endWeek && (!event.genre || genres.includes(event.genre))
  );
}

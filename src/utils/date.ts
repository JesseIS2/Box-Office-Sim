// The in-game calendar is just numbered weeks, 52 per year - no real-world calendar dates
// anywhere. Dates are formatted as "<year>-W<week>" (week zero-padded to 2 digits, e.g.
// "2027-W01") specifically so plain string comparison (<, <=, >, >=, ===, Array.sort) still
// sorts/compares correctly everywhere the rest of the codebase already does that - don't
// switch any date field to a {year,week} object, every comparison in this codebase relies
// on these staying plain, lexicographically-ordered strings.
export const WEEKS_PER_YEAR = 52;
export const START_YEAR = 2027;

export function formatGameDate(year: number, week: number): string {
  return `${year}-W${String(week).padStart(2, '0')}`;
}

export function parseGameDate(date: string): { year: number; week: number } {
  const [yearStr, weekStr] = date.split('-W');
  return { year: Number(yearStr), week: Number(weekStr) };
}

export function gameDateYear(date: string): number {
  return parseGameDate(date).year;
}

function toWeekIndex(date: string): number {
  const { year, week } = parseGameDate(date);
  return year * WEEKS_PER_YEAR + (week - 1);
}

export function addWeeks(date: string, weeks: number): string {
  const index = toWeekIndex(date) + weeks;
  const year = Math.floor(index / WEEKS_PER_YEAR);
  const week = (index % WEEKS_PER_YEAR) + 1;
  return formatGameDate(year, week);
}

// b - a, in whole weeks.
export function weeksBetween(a: string, b: string): number {
  return toWeekIndex(b) - toWeekIndex(a);
}

export function startingGameDate(): string {
  return formatGameDate(START_YEAR, 1);
}

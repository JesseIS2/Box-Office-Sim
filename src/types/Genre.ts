// Alphabetized (2026-12-28, per explicit user request) - keep any future genre addition
// in alphabetical order too, rather than appending it at the end.
export const GENRES = [
  'Action',
  'Adventure',
  'Animation',
  'Biopic',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Family',
  'Fantasy',
  'History',
  'Horror',
  'Monster',
  'Musical',
  'Mystery',
  'Romance',
  'Sci-Fi',
  'Thriller',
  'Western'
] as const;

export type Genre = (typeof GENRES)[number];

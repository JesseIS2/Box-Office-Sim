export const GENRES = [
  'Action',
  'Comedy',
  'Drama',
  'Horror',
  'Sci-Fi',
  'Fantasy',
  'Romance',
  'Thriller',
  // Animation is a genre for now; it's a strong candidate for a deeper mechanic later
  // (its own production pipeline/skill set) rather than just a tag.
  'Animation',
  'Documentary',
  'Musical',
  'Western',
  'Crime',
  'Adventure',
  'Family',
  'History',
  'Biopic',
  'Mystery',
  'Monster'
] as const;

export type Genre = (typeof GENRES)[number];

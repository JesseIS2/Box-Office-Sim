import { Genre } from '../types/Genre';

// A flat-color square + genre-hinting icon per movie, standing in for real poster art -
// matches the reference UI's list-row thumbnail pattern (see ui_reference_notes memory).
// Color is picked per-movie (hashed from id) rather than per-genre - the reference's own
// thumbnails vary color row-to-row even for the same genre, with the icon carrying the
// genre meaning instead.
const THUMBNAIL_COLORS = ['#2a9d8f', '#e9c46a', '#52b788', '#e76f51', '#d6336c', '#4895ef', '#9c6ade', '#e63946'];

const GENRE_ICONS: Record<Genre, string> = {
  Action: '💥',
  Comedy: '😂',
  Drama: '🎭',
  Horror: '👻',
  'Sci-Fi': '🛸',
  Fantasy: '🐉',
  Romance: '❤️',
  Thriller: '🔪',
  Animation: '🎨',
  Documentary: '🎥',
  Musical: '🎵',
  Western: '🤠',
  Crime: '🕵️',
  Adventure: '🧭',
  Family: '🏡',
  History: '📜',
  Biopic: '🖋️',
  Mystery: '🔍',
  Monster: '🦖'
};

function hashString(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function movieThumbnailColor(movieId: string): string {
  return THUMBNAIL_COLORS[hashString(movieId) % THUMBNAIL_COLORS.length];
}

export function movieThumbnailIcon(genres: Genre[]): string {
  return GENRE_ICONS[genres[0]] ?? '🎬';
}

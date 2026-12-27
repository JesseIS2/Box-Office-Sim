import { Genre } from '../types/Genre';
import { movieThumbnailColor, movieThumbnailIcon } from '../utils/movieThumbnail';

interface MovieThumbnailProps {
  movieId: string;
  genres: Genre[];
  size?: 'small' | 'medium' | 'large';
}

export function MovieThumbnail({ movieId, genres, size = 'medium' }: MovieThumbnailProps) {
  const sizeClass = size === 'medium' ? '' : ` movie-thumbnail-${size}`;
  return (
    <div className={`movie-thumbnail${sizeClass}`} style={{ background: movieThumbnailColor(movieId) }}>
      {movieThumbnailIcon(genres)}
    </div>
  );
}

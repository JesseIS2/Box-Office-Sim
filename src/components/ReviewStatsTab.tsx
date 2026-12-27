import { Movie } from '../types/Movie';
import { Studio } from '../types/Studio';
import { MovieThumbnail } from './MovieThumbnail';

interface ReviewStatsTabProps {
  movies: Movie[];
  studios: Studio[];
  playerStudioId: string;
  onSelectMovie: (movieId: string) => void;
}

function reviewColor(score: number): string {
  if (score >= 61) return 'stat-up';
  if (score <= 40) return 'stat-down';
  return '';
}

export function ReviewStatsTab({ movies, studios, playerStudioId, onSelectMovie }: ReviewStatsTabProps) {
  const studioById = new Map(studios.map((s) => [s.id, s]));
  const reviewed = [...movies.filter((m) => m.review)].sort(
    (a, b) => (b.review?.overallScore ?? 0) - (a.review?.overallScore ?? 0)
  );

  if (reviewed.length === 0) {
    return <p className="placeholder-note">No films have been reviewed yet.</p>;
  }

  return (
    <div className="movie-grid">
      {reviewed.map((movie, i) => (
        <div key={movie.id} className={movie.studioId === playerStudioId ? 'movie-card stats-row-player' : 'movie-card'}>
          <div className="person-roster-header">
            <span className="rank-badge">{i + 1}</span>
            <MovieThumbnail movieId={movie.id} genres={movie.genres} />
            <div>
              <button type="button" className="person-name-link" onClick={() => onSelectMovie(movie.id)}>
                {movie.title}
              </button>
              <div className="movie-meta">{studioById.get(movie.studioId)?.name ?? 'Unknown Studio'}</div>
            </div>
          </div>
          <div className="movie-meta">Genres: {movie.genres.join(', ')}</div>
          <div className={`movie-meta ${reviewColor(movie.review!.overallScore)}`}>Score: {movie.review?.overallScore}/100</div>
          <div className="movie-meta stats-blurb">{movie.review?.blurb}</div>
        </div>
      ))}
    </div>
  );
}

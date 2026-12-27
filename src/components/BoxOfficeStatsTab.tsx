import { Movie } from '../types/Movie';
import { Studio } from '../types/Studio';
import { formatMoney } from '../utils/format';
import { MovieThumbnail } from './MovieThumbnail';

interface BoxOfficeStatsTabProps {
  movies: Movie[];
  studios: Studio[];
  playerStudioId: string;
  onSelectMovie: (movieId: string) => void;
}

function totalGross(movie: Movie): number {
  return movie.boxOffice.reduce((sum, w) => sum + w.gross, 0);
}

function reviewColor(score: number): string {
  if (score >= 61) return 'stat-up';
  if (score <= 40) return 'stat-down';
  return '';
}

export function BoxOfficeStatsTab({ movies, studios, playerStudioId, onSelectMovie }: BoxOfficeStatsTabProps) {
  const studioById = new Map(studios.map((s) => [s.id, s]));
  const released = [...movies.filter((m) => m.status === 'Released')].sort((a, b) => totalGross(b) - totalGross(a));

  if (released.length === 0) {
    return <p className="placeholder-note">No films have released yet.</p>;
  }

  return (
    <div className="movie-grid">
      {released.map((movie, i) => (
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
          <div className="movie-meta">Total Gross: {formatMoney(totalGross(movie))}</div>
          <div className={movie.review ? `movie-meta ${reviewColor(movie.review.overallScore)}` : 'movie-meta'}>
            Review: {movie.review ? `${movie.review.overallScore}/100` : '-'}
          </div>
        </div>
      ))}
    </div>
  );
}

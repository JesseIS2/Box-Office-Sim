import { Movie } from '../types/Movie';
import { Studio } from '../types/Studio';
import { isBoxOfficeRunFinished } from '../engine/boxOffice';
import { formatMoney } from '../utils/format';
import { MovieThumbnail } from './MovieThumbnail';

interface WeeklyChartTabProps {
  movies: Movie[];
  studios: Studio[];
  playerStudioId: string;
  onSelectMovie: (movieId: string) => void;
}

export function WeeklyChartTab({ movies, studios, playerStudioId, onSelectMovie }: WeeklyChartTabProps) {
  const studioById = new Map(studios.map((s) => [s.id, s]));
  const inTheaters = [...movies.filter((m) => m.status === 'Released' && !isBoxOfficeRunFinished(m.boxOffice))].sort(
    (a, b) => b.boxOffice[b.boxOffice.length - 1].gross - a.boxOffice[a.boxOffice.length - 1].gross
  );

  if (inTheaters.length === 0) {
    return <p className="placeholder-note">Nothing is currently playing in theaters.</p>;
  }

  return (
    <div className="movie-grid">
      {inTheaters.map((movie, i) => {
        const latest = movie.boxOffice[movie.boxOffice.length - 1];
        const previous = movie.boxOffice.length > 1 ? movie.boxOffice[movie.boxOffice.length - 2] : null;
        const changePct = previous ? Math.round(((latest.gross - previous.gross) / previous.gross) * 100) : null;
        const total = movie.boxOffice.reduce((sum, w) => sum + w.gross, 0);
        return (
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
            <div className="movie-meta">Week {latest.week}</div>
            <div className="movie-meta">
              This Week: {formatMoney(latest.gross)}
              {changePct !== null && (
                <span className={changePct >= 0 ? 'stat-up' : 'stat-down'}> ({changePct >= 0 ? '+' : ''}{changePct}%)</span>
              )}
            </div>
            <div className="movie-meta">Opening Gross: {formatMoney(movie.boxOffice[0]?.gross ?? 0)}</div>
            <div className="movie-meta">Total Gross: {formatMoney(total)}</div>
          </div>
        );
      })}
    </div>
  );
}

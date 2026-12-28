import { useMemo, useState } from 'react';
import { Movie } from '../types/Movie';
import { Studio } from '../types/Studio';
import { BOX_OFFICE_REVENUE_SHARE } from '../engine/gameTick';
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

// The movie's first week on release - already tracked in boxOffice (week 1 is always the
// opening weekend), just surfaced here as its own column rather than buried in the run.
function openingGross(movie: Movie): number {
  return movie.boxOffice[0]?.gross ?? 0;
}

// What the studio actually took home from this movie's run - see engine/gameTick.ts, which
// credits this same share of every week's gross back to studio.cash as it comes in.
function studioRevenue(movie: Movie): number {
  return totalGross(movie) * BOX_OFFICE_REVENUE_SHARE;
}

function reviewColor(score: number): string {
  if (score >= 61) return 'stat-up';
  if (score <= 40) return 'stat-down';
  return '';
}

type SortBy = 'totalGross' | 'openingGross' | 'revenue' | 'review' | 'title';

const SORT_LABELS: Record<SortBy, string> = {
  totalGross: 'Total Gross',
  openingGross: 'Opening Gross',
  revenue: 'Revenue',
  review: 'Review',
  title: 'Title'
};

export function BoxOfficeStatsTab({ movies, studios, playerStudioId, onSelectMovie }: BoxOfficeStatsTabProps) {
  const [sortBy, setSortBy] = useState<SortBy>('totalGross');
  const studioById = new Map(studios.map((s) => [s.id, s]));

  const released = useMemo(() => {
    const list = movies.filter((m) => m.status === 'Released');
    return list.sort((a, b) => {
      switch (sortBy) {
        case 'openingGross':
          return openingGross(b) - openingGross(a);
        case 'revenue':
          return studioRevenue(b) - studioRevenue(a);
        case 'review':
          return (b.review?.overallScore ?? -1) - (a.review?.overallScore ?? -1);
        case 'title':
          return a.title.localeCompare(b.title);
        case 'totalGross':
        default:
          return totalGross(b) - totalGross(a);
      }
    });
  }, [movies, sortBy]);

  if (released.length === 0) {
    return <p className="placeholder-note">No films have released yet.</p>;
  }

  return (
    <div className="casting-browser">
      <div className="people-toolbar">
        <label>
          Sort by:{' '}
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortBy)}>
            {(Object.keys(SORT_LABELS) as SortBy[]).map((key) => (
              <option key={key} value={key}>
                {SORT_LABELS[key]}
              </option>
            ))}
          </select>
        </label>
        <span className="people-count">{released.length} films</span>
      </div>

      <div className="casting-table-wrap">
        <table className="people-table">
          <thead>
            <tr>
              <th></th>
              <th>Title</th>
              <th>Studio</th>
              <th>Genres</th>
              <th>Opening Gross</th>
              <th>Total Gross</th>
              <th>Revenue</th>
              <th>Review</th>
            </tr>
          </thead>
          <tbody>
            {released.map((movie, i) => (
              <tr key={movie.id} className={movie.studioId === playerStudioId ? 'stats-row-player' : ''}>
                <td>
                  <span className="rank-badge">{i + 1}</span>
                </td>
                <td>
                  <div className="person-roster-header">
                    <MovieThumbnail movieId={movie.id} genres={movie.genres} />
                    <button type="button" className="person-name-link" onClick={() => onSelectMovie(movie.id)}>
                      {movie.title}
                    </button>
                  </div>
                </td>
                <td>{studioById.get(movie.studioId)?.name ?? 'Unknown Studio'}</td>
                <td>{movie.genres.join(', ')}</td>
                <td>{formatMoney(openingGross(movie))}</td>
                <td>{formatMoney(totalGross(movie))}</td>
                <td>{formatMoney(studioRevenue(movie))}</td>
                <td className={movie.review ? reviewColor(movie.review.overallScore) : ''}>
                  {movie.review ? `${movie.review.overallScore}/100` : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

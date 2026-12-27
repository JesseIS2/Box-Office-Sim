import { useState } from 'react';
import { Franchise } from '../types/Franchise';
import { Series } from '../types/Series';
import { Contract } from '../types/Contract';
import { Movie } from '../types/Movie';
import { Studio } from '../types/Studio';
import { Person } from '../types/Person';
import { MovieThumbnail } from './MovieThumbnail';

interface FranchisesTabProps {
  franchises: Franchise[];
  series: Series[];
  contracts: Contract[];
  people: Person[];
  movies: Movie[];
  studios: Studio[];
  playerStudioId: string;
  onSelectFranchise: (franchiseId: string) => void;
  onSelectMovie: (movieId: string) => void;
}

function formatMoney(amount: number): string {
  return `$${amount.toLocaleString()}`;
}

function totalGross(movie: Movie): number {
  return movie.boxOffice.reduce((sum, w) => sum + w.gross, 0);
}

export function FranchisesTab({
  franchises,
  series,
  contracts,
  people,
  movies,
  studios,
  playerStudioId,
  onSelectFranchise,
  onSelectMovie
}: FranchisesTabProps) {
  const [onlyMine, setOnlyMine] = useState(false);
  const movieById = new Map(movies.map((m) => [m.id, m]));
  const studioById = new Map(studios.map((s) => [s.id, s]));
  const personById = new Map(people.map((p) => [p.id, p]));

  if (franchises.length === 0) {
    return (
      <p className="placeholder-note">
        No franchises yet - start one (with its first series) when creating a movie, or add an existing movie to a
        new series from the Dashboard.
      </p>
    );
  }

  const visible = onlyMine ? franchises.filter((f) => f.studioId === playerStudioId) : franchises;
  const sorted = [...visible].sort((a, b) => b.popularity - a.popularity);

  return (
    <div>
      <div className="people-toolbar">
        <label>
          <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
          Only my franchises
        </label>
      </div>

      {sorted.length === 0 ? (
        <p className="placeholder-note">You don't own any franchises yet.</p>
      ) : (
        <div className="movie-grid">
          {sorted.map((franchise) => {
        const franchiseSeries = series.filter((s) => s.franchiseId === franchise.id);
        const franchiseContracts = contracts.filter((c) => c.franchiseId === franchise.id && c.moviesRemaining > 0);
        return (
          <div key={franchise.id} className="movie-card">
            <h3>
              <button type="button" className="person-name-link" onClick={() => onSelectFranchise(franchise.id)}>
                {franchise.name}
              </button>
            </h3>
            <div className="movie-meta">{studioById.get(franchise.studioId)?.name ?? 'Unknown Studio'}</div>
            <div className="movie-meta movie-production-phase">Popularity: {franchise.popularity}/100</div>
            {franchiseContracts.length > 0 && (
              <ul className="box-office-weeks">
                {franchiseContracts.map((c) => (
                  <li key={c.id}>
                    {personById.get(c.personId)?.name ?? 'Unknown'} signed as {c.characterName} - {c.moviesRemaining}{' '}
                    movie{c.moviesRemaining === 1 ? '' : 's'} left
                  </li>
                ))}
              </ul>
            )}
            {franchiseSeries.length === 0 ? (
              <p className="placeholder-note">No series yet.</p>
            ) : (
              franchiseSeries.map((s) => (
                <div key={s.id} className="franchise-series">
                  <h4>{s.name}</h4>
                  <ul className="box-office-weeks">
                    {s.movieIds.map((movieId) => {
                      const movie = movieById.get(movieId);
                      if (!movie) return null;
                      const crossover = movie.seriesIds.length > 1;
                      return (
                        <li key={movieId} className="franchise-series-movie">
                          <MovieThumbnail movieId={movie.id} genres={movie.genres} size="small" />
                          <button type="button" className="person-name-link" onClick={() => onSelectMovie(movieId)}>
                            {movie.title}
                          </button>{' '}
                          - {movie.status}
                          {movie.review && ` - ${movie.review.overallScore}/100`}
                          {movie.status === 'Released' && ` - ${formatMoney(totalGross(movie))}`}
                          {crossover && ' - (crossover)'}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            )}
          </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { Franchise } from '../types/Franchise';
import { Series } from '../types/Series';
import { Movie } from '../types/Movie';
import { Studio } from '../types/Studio';
import { Contract } from '../types/Contract';
import { Person } from '../types/Person';
import { Gauge } from './Gauge';
import { formatMoney } from '../utils/format';
import { MovieThumbnail } from './MovieThumbnail';

interface FranchisePageProps {
  franchise: Franchise;
  series: Series[];
  movies: Movie[];
  studios: Studio[];
  contracts: Contract[];
  people: Person[];
  onBack: () => void;
  onSelectMovie?: (movieId: string) => void;
  onSelectPerson?: (personId: string) => void;
}

function totalGross(movie: Movie): number {
  return movie.boxOffice.reduce((sum, w) => sum + w.gross, 0);
}

export function FranchisePage({
  franchise,
  series,
  movies,
  studios,
  contracts,
  people,
  onBack,
  onSelectMovie,
  onSelectPerson
}: FranchisePageProps) {
  const movieById = new Map(movies.map((m) => [m.id, m]));
  const personById = new Map(people.map((p) => [p.id, p]));
  const studio = studios.find((s) => s.id === franchise.studioId);
  const franchiseSeries = series.filter((s) => s.franchiseId === franchise.id);
  const franchiseContracts = contracts.filter((c) => c.franchiseId === franchise.id && c.moviesRemaining > 0);
  const franchiseMovies = franchiseSeries.flatMap((s) =>
    s.movieIds.map((id) => movieById.get(id)).filter((m): m is Movie => !!m)
  );
  const combinedGross = franchiseMovies.reduce((sum, m) => sum + totalGross(m), 0);

  return (
    <div className="franchise-page hub-page">
      <button type="button" className="hub-back" onClick={onBack}>
        ← Back
      </button>
      <div className="profile-grid">
        <div className="card profile-identity-card">
          <div className="avatar-circle avatar-large">{franchise.name.slice(0, 2).toUpperCase()}</div>
          <h2>{franchise.name}</h2>
          <div className="movie-meta">{studio?.name ?? 'Unknown Studio'}</div>
        </div>

        <div className="card">
          <Gauge label="Popularity" value={franchise.popularity} />
        </div>

        <div className="stat-card-row">
          <div className="stat-card">
            <div className="stat-card-value">{franchiseMovies.length}</div>
            <div className="stat-card-label">Movies</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-value">{formatMoney(combinedGross)}</div>
            <div className="stat-card-label">Combined Gross</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-value">{franchiseContracts.length}</div>
            <div className="stat-card-label">Active Contracts</div>
          </div>
        </div>

        {franchiseContracts.length > 0 && (
          <div className="card">
            <h3>Long-Term Contracts</h3>
            <ul className="box-office-weeks">
              {franchiseContracts.map((c) => (
                <li key={c.id}>
                  {onSelectPerson ? (
                    <button type="button" className="person-name-link" onClick={() => onSelectPerson(c.personId)}>
                      {personById.get(c.personId)?.name ?? 'Unknown'}
                    </button>
                  ) : (
                    personById.get(c.personId)?.name ?? 'Unknown'
                  )}{' '}
                  signed as {c.characterName} - {c.moviesRemaining} movie{c.moviesRemaining === 1 ? '' : 's'} left
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="card profile-filmography-card">
          <h3>Series</h3>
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
                        {onSelectMovie ? (
                          <button type="button" className="person-name-link" onClick={() => onSelectMovie(movieId)}>
                            {movie.title}
                          </button>
                        ) : (
                          movie.title
                        )}{' '}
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
      </div>
    </div>
  );
}

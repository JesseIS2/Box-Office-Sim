import { useState } from 'react';
import { Movie } from '../types/Movie';
import { Studio } from '../types/Studio';
import { Franchise } from '../types/Franchise';
import { Series } from '../types/Series';
import { Person } from '../types/Person';
import { missingRequirements } from '../engine/production';
import { franchisesForMovie } from '../engine/franchise';
import { BOX_OFFICE_REVENUE_SHARE } from '../engine/gameTick';
import { formatMoney } from '../utils/format';
import { MovieThumbnail } from './MovieThumbnail';

interface MoviePageProps {
  movie: Movie;
  studios: Studio[];
  series: Series[];
  franchises: Franchise[];
  people: Person[];
  onBack: () => void;
  onSelectPerson?: (personId: string) => void;
  onSelectFranchise?: (franchiseId: string) => void;
  // Only passed when this is the player's own in-production movie - a CPU movie or a
  // released one gets a read-only page.
  onOpenCasting?: () => void;
  onOpenScheduler?: () => void;
  // True when scheduling is specifically blocked on a pending festival premiere (as
  // opposed to just not being the player's movie, or already released) - shown as a note
  // in place of the Schedule Release button, which App.tsx withholds in this case.
  awaitingFestivalPremiere?: boolean;
}

function totalGross(movie: Movie): number {
  return movie.boxOffice.reduce((sum, w) => sum + w.gross, 0);
}

function productionStatusLabel(movie: Movie): string {
  if (movie.status === 'Released') return 'Released';
  if (movie.status === 'Announced') return `Announced - releases ${movie.releaseDate}`;
  switch (movie.productionPhase) {
    case 'Writing':
      return `Writing (${movie.productionWeeksRemaining} week${movie.productionWeeksRemaining === 1 ? '' : 's'} left)`;
    case 'CastingStall':
      return `Stalled - waiting on: ${missingRequirements(movie).join(', ')}`;
    case 'Filming':
      return `Filming (${movie.productionWeeksRemaining} week${movie.productionWeeksRemaining === 1 ? '' : 's'} left)`;
    case 'ReadyForRelease':
      return 'Ready for release';
    default:
      return movie.productionPhase;
  }
}

export function MoviePage({
  movie,
  studios,
  series,
  franchises,
  people,
  onBack,
  onSelectPerson,
  onSelectFranchise,
  onOpenCasting,
  onOpenScheduler,
  awaitingFestivalPremiere
}: MoviePageProps) {
  const [reviewExpanded, setReviewExpanded] = useState(false);
  const studio = studios.find((s) => s.id === movie.studioId);
  const peopleById = new Map(people.map((p) => [p.id, p]));
  const seriesById = new Map(series.map((s) => [s.id, s]));
  const franchiseById = new Map(franchises.map((f) => [f.id, f]));
  const movieFranchises = franchisesForMovie(movie, seriesById, franchiseById);

  function personLink(personId: string) {
    const person = peopleById.get(personId);
    if (!person) return 'Unknown';
    return onSelectPerson ? (
      <button type="button" className="person-name-link" onClick={() => onSelectPerson(personId)}>
        {person.name}
      </button>
    ) : (
      person.name
    );
  }

  return (
    <div className="movie-page hub-page">
      <button type="button" className="hub-back" onClick={onBack}>
        ← Back
      </button>
      <div className="profile-grid">
        <div className="card profile-identity-card">
          <MovieThumbnail movieId={movie.id} genres={movie.genres} size="large" />
          <h2>{movie.title}</h2>
          <div className="movie-meta">{movie.genres.join(', ')}</div>
          <div className="movie-meta">{studio?.name ?? 'Unknown Studio'}</div>
        </div>

        <div className="card">
          <h3>Status</h3>
          <div className="movie-meta movie-production-phase">{productionStatusLabel(movie)}</div>
          <div className="movie-meta">Budget: {formatMoney(movie.budget)}</div>
          <div className="movie-meta">Runtime: {movie.runtimeMinutes} min</div>
          {(onOpenCasting || onOpenScheduler) && (
            <div className="movie-card-actions">
              {onOpenCasting && (
                <button type="button" onClick={onOpenCasting}>
                  Cast &amp; Crew
                </button>
              )}
              {onOpenScheduler && (
                <button type="button" onClick={onOpenScheduler}>
                  {movie.status === 'Announced' ? 'Change Release Plan' : 'Schedule Release'}
                </button>
              )}
            </div>
          )}
          {awaitingFestivalPremiere && (
            <div className="movie-meta">
              Booked to premiere at {movie.premiereEventName} - its release can be scheduled once that premiere has
              happened.
            </div>
          )}
        </div>

        {movieFranchises.length > 0 && (
          <div className="card">
            <h3>Franchise</h3>
            {movieFranchises.map((f) => (
              <div key={f.id} className="movie-meta">
                {onSelectFranchise ? (
                  <button type="button" className="person-name-link" onClick={() => onSelectFranchise(f.id)}>
                    {f.name}
                  </button>
                ) : (
                  f.name
                )}{' '}
                - Popularity {f.popularity}/100
              </div>
            ))}
          </div>
        )}

        {movie.review && (
          <div className="card">
            <h3>Review</h3>
            <button
              type="button"
              className="movie-review-score movie-review-toggle"
              onClick={() => setReviewExpanded((v) => !v)}
            >
              {movie.review.overallScore}/100
            </button>
            <div className="movie-review-blurb">{movie.review.blurb}</div>
            {reviewExpanded && (
              <ul className="box-office-weeks">
                {movie.review.personReviews.map((pr) => (
                  <li key={pr.personId}>
                    {personLink(pr.personId)} ({pr.role}) - {pr.score}/100
                    {pr.breakout ? ' - Breakout!' : ''}
                    <div className="movie-meta">{pr.blurb}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="card profile-filmography-card">
          <h3>Cast</h3>
          {movie.characters.length === 0 ? (
            <p className="placeholder-note">No characters yet.</p>
          ) : (
            <ul className="box-office-weeks">
              {movie.characters.map((c) => (
                <li key={c.id}>
                  {c.name} ({c.billing}
                  {c.gender ? `, ${c.gender}` : ''}){c.actorId ? <> - {personLink(c.actorId)}</> : ' - uncast'}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card profile-filmography-card">
          <h3>Crew</h3>
          {movie.crew.length === 0 ? (
            <p className="placeholder-note">No crew yet.</p>
          ) : (
            <ul className="box-office-weeks">
              {movie.crew.map((c) => (
                <li key={`${c.personId}-${c.role}`}>
                  {c.role} - {personLink(c.personId)}
                </li>
              ))}
            </ul>
          )}
        </div>

        {movie.boxOffice.length > 0 && (
          <div className="card profile-filmography-card">
            <h3>Box Office</h3>
            <ul className="box-office-weeks">
              {movie.boxOffice.map((w) => (
                <li key={w.week}>
                  Week {w.week}: {formatMoney(w.gross)}
                </li>
              ))}
            </ul>
            <div className="movie-meta">Opening Gross: {formatMoney(movie.boxOffice[0]?.gross ?? 0)}</div>
            <div className="movie-meta">Total Gross: {formatMoney(totalGross(movie))}</div>
            <div className="movie-meta">Revenue (studio's cut): {formatMoney(totalGross(movie) * BOX_OFFICE_REVENUE_SHARE)}</div>
          </div>
        )}

      </div>
    </div>
  );
}

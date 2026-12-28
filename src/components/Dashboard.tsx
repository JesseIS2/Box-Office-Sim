import { useState } from 'react';
import { Movie, ProductionPhase } from '../types/Movie';
import { Studio } from '../types/Studio';
import { Franchise } from '../types/Franchise';
import { Series } from '../types/Series';
import { Person } from '../types/Person';
import { AwardEvent } from '../types/Awards';
import { missingRequirements } from '../engine/production';
import { addWeeks } from '../utils/date';
import { formatMoney } from '../utils/format';
import { MovieThumbnail } from './MovieThumbnail';

const WATCH_WINDOW_WEEKS = 3;

// Stalled productions and ones waiting on a release date surface first - that's what
// actually needs a decision this week, ahead of ones already chugging along on their own.
const PHASE_PRIORITY: Record<ProductionPhase, number> = {
  CastingStall: 0,
  ReadyForRelease: 1,
  Filming: 2,
  Writing: 3
};

function productionPhaseLabel(movie: Movie): string {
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

interface DashboardProps {
  movies: Movie[];
  studios: Studio[];
  franchises: Franchise[];
  series: Series[];
  people: Person[];
  awardEvents: AwardEvent[];
  currentDate: string;
  playerStudioId: string;
  onAddToSeries: (movieId: string, seriesId: string) => void;
  onCreateSeries: (movieId: string, seriesName: string, franchiseChoice: string, newFranchiseName?: string) => void;
  // Casting and release scheduling are now separate pushed pages (see App.tsx's page
  // stack) rather than inline panels - Dashboard just opens them.
  onOpenCasting: (movieId: string) => void;
  onOpenScheduler: (movieId: string) => void;
  onNavigate: (tab: 'Awards' | 'Festivals') => void;
  onSelectMovie: (movieId: string) => void;
  onSelectFranchise: (franchiseId: string) => void;
}

export function Dashboard({
  movies,
  studios,
  franchises,
  series,
  people,
  awardEvents,
  currentDate,
  playerStudioId,
  onAddToSeries,
  onCreateSeries,
  onOpenCasting,
  onOpenScheduler,
  onNavigate,
  onSelectMovie,
  onSelectFranchise
}: DashboardProps) {
  const [creatingSeriesMovieId, setCreatingSeriesMovieId] = useState<string | null>(null);
  const [newSeriesName, setNewSeriesName] = useState('');
  const [newSeriesFranchiseChoice, setNewSeriesFranchiseChoice] = useState('');
  const [newFranchiseNameDraft, setNewFranchiseNameDraft] = useState('');

  const studio = studios.find((s) => s.id === playerStudioId);
  const peopleById = new Map(people.map((p) => [p.id, p]));
  const playerMovies = movies.filter((m) => m.studioId === playerStudioId);
  const franchiseById = new Map(franchises.map((f) => [f.id, f]));
  const seriesById = new Map(series.map((s) => [s.id, s]));
  const playerFranchises = franchises.filter((f) => f.studioId === playerStudioId);
  const playerSeries = series.filter((s) => franchiseById.get(s.franchiseId)?.studioId === playerStudioId);

  function resetSeriesDraft() {
    setCreatingSeriesMovieId(null);
    setNewSeriesName('');
    setNewSeriesFranchiseChoice('');
    setNewFranchiseNameDraft('');
  }

  const releasingThisWeek = playerMovies.filter((m) => m.status === 'Released' && m.releaseDate === currentDate);

  const inProduction = [...playerMovies.filter((m) => m.status === 'InProduction')].sort(
    (a, b) => PHASE_PRIORITY[a.productionPhase] - PHASE_PRIORITY[b.productionPhase]
  );

  const watchDeadline = addWeeks(currentDate, WATCH_WINDOW_WEEKS);
  const movieById = new Map(movies.map((m) => [m.id, m]));
  const eventsToWatch = awardEvents
    .filter((e) => {
      const playerSubmitted = e.submittedMovieIds.some((id) => movieById.get(id)?.studioId === playerStudioId);
      const submissionsOpenSoon = !e.nominationsAnnounced && e.submissionDeadline >= currentDate && e.submissionDeadline <= watchDeadline;
      const nominationsSoon = !e.nominationsAnnounced && e.nominationDate >= currentDate && e.nominationDate <= watchDeadline;
      const winnersSoon = !e.winnersAnnounced && e.winnerDate >= currentDate && e.winnerDate <= watchDeadline;
      return playerSubmitted || submissionsOpenSoon || nominationsSoon || winnersSoon;
    })
    .sort((a, b) => a.submissionDeadline.localeCompare(b.submissionDeadline));

  function nextMilestone(event: AwardEvent): string {
    if (!event.winnersAnnounced && event.winnerDate <= watchDeadline && event.nominationsAnnounced) {
      return `Winners announced ${event.winnerDate}`;
    }
    if (!event.nominationsAnnounced && event.nominationDate <= watchDeadline) {
      return `Nominations ${event.nominationDate}`;
    }
    if (!event.nominationsAnnounced && event.submissionDeadline >= currentDate) {
      return `Submissions close ${event.submissionDeadline}`;
    }
    return `Winners announced ${event.winnerDate}`;
  }

  return (
    <div className="dashboard">
      {studio && (
        <section className="dashboard-section">
          <h2>{studio.name}</h2>
          <div className="movie-meta studio-cash">Cash: {formatMoney(studio.cash)}</div>
          <div className="movie-meta">Reputation: {studio.reputation}/100</div>
        </section>
      )}

      {releasingThisWeek.length > 0 && (
        <section className="dashboard-section">
          <h2>Releasing This Week</h2>
          <div className="movie-grid">
            {releasingThisWeek.map((movie) => (
              <div key={movie.id} className="movie-card">
                <div className="person-roster-header">
                  <MovieThumbnail movieId={movie.id} genres={movie.genres} />
                  <h3>
                    <button type="button" className="person-name-link" onClick={() => onSelectMovie(movie.id)}>
                      {movie.title}
                    </button>
                  </h3>
                </div>
                {movie.review && (
                  <>
                    <div className="movie-review-score">{movie.review.overallScore}/100</div>
                    <div className="movie-review-blurb">{movie.review.blurb}</div>
                    {movie.review.personReviews
                      .filter((pr) => pr.breakout)
                      .map((pr) => (
                        <div key={pr.personId} className="breakout-badge">
                          Breakout performance - {peopleById.get(pr.personId)?.name ?? 'Unknown'} ({pr.role}):{' '}
                          {pr.blurb}
                        </div>
                      ))}
                  </>
                )}
                <div className="movie-meta">Opening weekend: {formatMoney(movie.boxOffice[0]?.gross ?? 0)}</div>
              </div>
            ))}
          </div>
        </section>
      )}


      <section className="dashboard-section">
        <h2>In Production ({inProduction.length})</h2>
        {inProduction.length === 0 ? (
          <p className="placeholder-note">Nothing in production - head to Create Movie to greenlight something.</p>
        ) : (
          <div className="movie-grid">
            {inProduction.map((movie) => {
              return (
              <div key={movie.id} className="movie-card">
                <div className="person-roster-header">
                  <MovieThumbnail movieId={movie.id} genres={movie.genres} />
                  <h3>
                    <button type="button" className="person-name-link" onClick={() => onSelectMovie(movie.id)}>
                      {movie.title}
                    </button>
                  </h3>
                </div>
                <div className="movie-meta">{movie.genres.join(', ')}</div>
                <div className="movie-meta">Budget: {formatMoney(movie.budget)}</div>
                <div className="movie-meta">
                  Crew: {movie.crew.length} - Cast: {movie.characters.filter((c) => c.actorId).length}/
                  {movie.characters.length}
                </div>
                <div className="movie-meta movie-production-phase">{productionPhaseLabel(movie)}</div>

                {movie.seriesIds.length > 0 && (
                  <div className="movie-meta">
                    {movie.seriesIds.map((seriesId) => {
                      const s = seriesById.get(seriesId);
                      if (!s) return null;
                      const f = franchiseById.get(s.franchiseId);
                      return (
                        <div key={seriesId}>
                          {s.name} (
                          {f ? (
                            <button type="button" className="person-name-link" onClick={() => onSelectFranchise(f.id)}>
                              {f.name}
                            </button>
                          ) : (
                            'Unknown Franchise'
                          )}
                          {f ? `, Popularity: ${f.popularity}` : ''})
                        </div>
                      );
                    })}
                  </div>
                )}
                <div className="franchise-assign">
                  {creatingSeriesMovieId === movie.id ? (
                    <>
                      <input
                        type="text"
                        placeholder="Series name"
                        value={newSeriesName}
                        onChange={(e) => setNewSeriesName(e.target.value)}
                      />
                      <select
                        value={newSeriesFranchiseChoice}
                        onChange={(e) => setNewSeriesFranchiseChoice(e.target.value)}
                      >
                        <option value="" disabled>
                          Franchise…
                        </option>
                        {playerFranchises.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                        <option value="NEW">+ New franchise…</option>
                      </select>
                      {newSeriesFranchiseChoice === 'NEW' && (
                        <input
                          type="text"
                          placeholder="Franchise name"
                          value={newFranchiseNameDraft}
                          onChange={(e) => setNewFranchiseNameDraft(e.target.value)}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (newSeriesName.trim() && newSeriesFranchiseChoice) {
                            onCreateSeries(movie.id, newSeriesName.trim(), newSeriesFranchiseChoice, newFranchiseNameDraft.trim());
                            resetSeriesDraft();
                          }
                        }}
                      >
                        Create
                      </button>
                      <button type="button" onClick={resetSeriesDraft}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const value = e.target.value;
                        if (value === 'NEW') {
                          setCreatingSeriesMovieId(movie.id);
                        } else if (value) {
                          onAddToSeries(movie.id, value);
                        }
                        e.target.value = '';
                      }}
                    >
                      <option value="" disabled>
                        Add to series…
                      </option>
                      {playerSeries
                        .filter((s) => !movie.seriesIds.includes(s.id))
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({franchiseById.get(s.franchiseId)?.name ?? 'Unknown'})
                          </option>
                        ))}
                      <option value="NEW">+ New series…</option>
                    </select>
                  )}
                </div>

                <div className="movie-card-actions">
                  <button type="button" onClick={() => onOpenCasting(movie.id)}>
                    Cast &amp; Crew
                  </button>
                  {movie.productionPhase === 'ReadyForRelease' && (
                    <button type="button" onClick={() => onOpenScheduler(movie.id)}>
                      Schedule Release
                    </button>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="dashboard-section">
        <h2>Awards &amp; Festivals to Watch</h2>
        {eventsToWatch.length === 0 ? (
          <p className="placeholder-note">Nothing on the calendar in the next {WATCH_WINDOW_WEEKS} weeks.</p>
        ) : (
          <ul className="watch-list">
            {eventsToWatch.map((event) => (
              <li key={event.id} className="watch-item">
                <div>
                  <strong>{event.name}</strong> <span className="award-type">({event.type})</span>
                  <div className="movie-meta">{nextMilestone(event)}</div>
                </div>
                <button type="button" onClick={() => onNavigate(event.type === 'Festival' ? 'Festivals' : 'Awards')}>
                  View
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

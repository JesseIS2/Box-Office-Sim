import { useMemo, useState } from 'react';
import { AwardEvent, BudgetRule } from '../types/Awards';
import { Movie } from '../types/Movie';
import { isBudgetEligible, INDIE_BUDGET_CEILING, BLOCKBUSTER_BUDGET_FLOOR } from '../data/awardEvents';
import { gameDateYear } from '../utils/date';
import { confirmDialog } from '../utils/confirmDialog';

const BUDGET_RULE_LABELS: Record<BudgetRule, string> = {
  Any: 'Any budget',
  IndieOnly: `Budget under $${(INDIE_BUDGET_CEILING / 1_000_000).toFixed(0)}M`,
  BlockbusterOnly: `Budget $${(BLOCKBUSTER_BUDGET_FLOOR / 1_000_000).toFixed(0)}M+`
};

interface AwardsTabProps {
  events: AwardEvent[];
  movies: Movie[];
  currentDate: string;
  playerStudioId: string;
  onSubmit: (eventId: string, movieId: string) => void;
  onUnsubmit: (eventId: string, movieId: string) => void;
  onSelectEvent: (eventId: string) => void;
}

function sortedEvents(events: AwardEvent[]): AwardEvent[] {
  return [...events].sort((a, b) => a.nominationDate.localeCompare(b.nominationDate));
}

function yearOf(event: AwardEvent): number {
  return gameDateYear(event.nominationDate);
}

export function AwardsTab({ events, movies, currentDate, playerStudioId, onSubmit, onUnsubmit, onSelectEvent }: AwardsTabProps) {
  const movieById = new Map(movies.map((m) => [m.id, m]));

  const years = useMemo(() => {
    const distinct = Array.from(new Set(events.map(yearOf))).sort((a, b) => a - b);
    return distinct;
  }, [events]);
  const currentYear = gameDateYear(currentDate);
  const [yearFilter, setYearFilter] = useState<number | 'All'>(currentYear);

  const visibleEvents = sortedEvents(events).filter((event) => yearFilter === 'All' || yearOf(event) === yearFilter);

  return (
    <div className="awards-list">
      {years.length > 1 && (
        <div className="people-toolbar">
          <label>
            Year:{' '}
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value === 'All' ? 'All' : Number(e.target.value))}
            >
              <option value="All">All upcoming</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {visibleEvents.map((event) => {
        // Awards shows need no manual submission at all - eligible releases (the player's
        // included) go in automatically, same as CPU studios (see engine/awards.ts's
        // autoSubmitMovies). Only festivals involve a real choice: booking a pre-release
        // premiere, one at a time, so that's the only submission UI left to show.
        const eligibleMovies =
          event.type !== 'Festival'
            ? []
            : movies.filter((m) => {
                if (m.studioId !== playerStudioId) return false;
                if (event.submittedMovieIds.includes(m.id)) return false;
                if (!isBudgetEligible(event.budgetRule, m.budget)) return false;
                if (m.status === 'Released') return true;
                if (m.premiereEventId) return false;
                // A movie that already has its wide release scheduled can't also be booked
                // for a pre-release festival premiere - the two are mutually exclusive
                // (schedule a release first, or book a premiere first, never both at once).
                if (m.releaseDate) return false;
                return m.status === 'InProduction' && m.productionPhase === 'ReadyForRelease';
              });
        const canSubmit = currentDate <= event.submissionDeadline;
        const canUnsubmit = event.type === 'Festival' && canSubmit && !event.nominationsAnnounced;
        const submittedMovies = event.submittedMovieIds.map((id) => movieById.get(id)).filter((m): m is Movie => !!m);

        return (
          <div
            key={event.id}
            className="award-card"
            style={event.color ? { borderLeft: `4px solid ${event.color}` } : undefined}
          >
            <h3>
              <button type="button" className="person-name-link" onClick={() => onSelectEvent(event.id)}>
                {event.name} {yearOf(event)}
              </button>{' '}
              <span className="award-type">({event.type})</span>
            </h3>
            <div className="movie-meta">Eligibility: {BUDGET_RULE_LABELS[event.budgetRule]}</div>
            <div className="movie-meta">Submissions close: {event.submissionDeadline}</div>
            <div className="movie-meta">Nominations: {event.nominationDate}</div>
            <div className="movie-meta">Winners announced: {event.winnerDate}</div>

            {submittedMovies.length === 0 ? (
              <div className="movie-meta">No films submitted yet.</div>
            ) : (
              <ul className="box-office-weeks">
                {submittedMovies.map((movie) => (
                  <li key={movie.id}>
                    {movie.title}
                    {movie.studioId === playerStudioId && canUnsubmit && (
                      <button
                        type="button"
                        className="remove-btn"
                        onClick={async () => {
                          if (await confirmDialog(`Unsubmit "${movie.title}" from ${event.name}?`)) {
                            onUnsubmit(event.id, movie.id);
                          }
                        }}
                      >
                        Unsubmit
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {event.type === 'Festival' && canSubmit && !event.nominationsAnnounced && (
              <div className="award-submit">
                <select
                  defaultValue=""
                  onChange={async (e) => {
                    const movieId = e.target.value;
                    e.target.value = '';
                    if (!movieId) return;
                    const movie = movieById.get(movieId);
                    if (!movie) return;
                    const isPremiere = movie.status !== 'Released';
                    const confirmed = await confirmDialog(
                      isPremiere
                        ? `Submit "${movie.title}" to ${event.name}? This books it as that festival's premiere - only one festival can be booked per film, and its review will come from this showing.`
                        : `Submit "${movie.title}" to ${event.name}?`
                    );
                    if (confirmed) onSubmit(event.id, movieId);
                  }}
                >
                  <option value="" disabled>
                    Submit a film…
                  </option>
                  {eligibleMovies.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                      {m.status !== 'Released' ? ' (premiere)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {event.nominationsAnnounced ? (
              <button type="button" className="btn-add" onClick={() => onSelectEvent(event.id)}>
                {event.winnersAnnounced ? '🏆 View Ceremony' : '🎬 View Nominees'}
              </button>
            ) : (
              <p className="placeholder-note">Nominations announce on {event.nominationDate}.</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

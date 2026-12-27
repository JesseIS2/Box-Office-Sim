import { AwardEvent, BudgetRule } from '../types/Awards';
import { Movie } from '../types/Movie';
import { isBudgetEligible, INDIE_BUDGET_CEILING, BLOCKBUSTER_BUDGET_FLOOR } from '../data/awardEvents';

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
  onSelectEvent: (eventId: string) => void;
}

function sortedEvents(events: AwardEvent[]): AwardEvent[] {
  return [...events].sort((a, b) => a.nominationDate.localeCompare(b.nominationDate));
}

export function AwardsTab({ events, movies, currentDate, playerStudioId, onSubmit, onSelectEvent }: AwardsTabProps) {
  return (
    <div className="awards-list">
      {sortedEvents(events).map((event) => {
        const eligibleMovies = movies.filter((m) => {
          // Only the player can hand-pick a submission - CPU studios submit their own
          // movies automatically (see engine/awards.ts's autoSubmitCpuMovies).
          if (m.studioId !== playerStudioId) return false;
          if (event.submittedMovieIds.includes(m.id)) return false;
          if (!isBudgetEligible(event.budgetRule, m.budget)) return false;
          if (m.status === 'Released') return true;
          // Only festivals accept a pre-release premiere booking, and only one at a time.
          if (event.type !== 'Festival' || m.premiereEventId) return false;
          return m.status === 'Announced' || (m.status === 'InProduction' && m.productionPhase === 'ReadyForRelease');
        });
        const canSubmit = currentDate <= event.submissionDeadline;

        return (
          <div key={event.id} className="award-card">
            <h3>
              <button type="button" className="person-name-link" onClick={() => onSelectEvent(event.id)}>
                {event.name}
              </button>{' '}
              <span className="award-type">({event.type})</span>
            </h3>
            <div className="movie-meta">Eligibility: {BUDGET_RULE_LABELS[event.budgetRule]}</div>
            <div className="movie-meta">Submissions close: {event.submissionDeadline}</div>
            <div className="movie-meta">Nominations: {event.nominationDate}</div>
            <div className="movie-meta">Winners announced: {event.winnerDate}</div>
            <div className="movie-meta">{event.submittedMovieIds.length} film(s) submitted</div>

            {canSubmit && !event.nominationsAnnounced && (
              <div className="award-submit">
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) onSubmit(event.id, e.target.value);
                    e.target.value = '';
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

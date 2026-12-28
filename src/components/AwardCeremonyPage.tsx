import { useEffect, useRef, useState } from 'react';
import { AwardCategory, AwardEvent, AWARD_CATEGORY_LABELS, Nominee } from '../types/Awards';
import { Movie } from '../types/Movie';
import { Person } from '../types/Person';
import { gameDateYear } from '../utils/date';

interface AwardCeremonyPageProps {
  event: AwardEvent;
  movies: Movie[];
  people: Person[];
  onBack: () => void;
}

// One beat of the reveal sequence - a flat timeline across every category so the whole
// show can be driven by a single advancing index instead of nested per-category state.
type Step =
  | { kind: 'categoryStart'; category: AwardCategory }
  | { kind: 'nominee'; category: AwardCategory; nominee: Nominee }
  | { kind: 'winnerBuildup'; category: AwardCategory }
  | { kind: 'winner'; category: AwardCategory; nominee: Nominee };

// How long to hold on the step just revealed before advancing to the next one - the
// suspense is in the pacing, not the content.
const STEP_DELAY_MS: Record<Step['kind'], number> = {
  categoryStart: 500,
  nominee: 650,
  winnerBuildup: 1400,
  winner: 2200
};

// Reveal order, least to most prestigious - Best Picture is always the closing category,
// same as most real ceremonies build toward it last. This is presentation-only: it never
// touches engine/awards.ts, which should stay purely about deciding nominees/winners.
const CATEGORY_PRESTIGE_ORDER: AwardCategory[] = [
  'BestScore',
  'BestEditing',
  'BestCinematography',
  'BestScreenplay',
  'BestSupportingActor',
  'BestSupportingActress',
  'BestLeadActor',
  'BestLeadActress',
  'BestDirector',
  'BestPicture'
];

function orderedCategories(categories: AwardCategory[]): AwardCategory[] {
  return [...categories].sort((a, b) => CATEGORY_PRESTIGE_ORDER.indexOf(a) - CATEGORY_PRESTIGE_ORDER.indexOf(b));
}

function buildSteps(event: AwardEvent): Step[] {
  const steps: Step[] = [];
  for (const category of orderedCategories(event.categories)) {
    const nominees = event.nominees[category];
    if (!nominees || nominees.length === 0) continue;
    steps.push({ kind: 'categoryStart', category });
    for (const nominee of nominees) steps.push({ kind: 'nominee', category, nominee });
    const winner = event.winners[category];
    if (winner) {
      steps.push({ kind: 'winnerBuildup', category });
      steps.push({ kind: 'winner', category, nominee: winner });
    }
  }
  return steps;
}

export function AwardCeremonyPage({ event, movies, people, onBack }: AwardCeremonyPageProps) {
  const movieById = new Map(movies.map((m) => [m.id, m]));
  const personById = new Map(people.map((p) => [p.id, p]));
  const steps = buildSteps(event);

  // -1 = nothing revealed yet (the "Start the Ceremony" screen).
  const [revealedCount, setRevealedCount] = useState(steps.length === 0 ? 0 : -1);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (revealedCount < 0 || revealedCount >= steps.length) return;
    const delay = STEP_DELAY_MS[steps[revealedCount].kind];
    timeoutRef.current = setTimeout(() => setRevealedCount((c) => c + 1), delay);
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealedCount, steps.length]);

  function nomineeLabel(nominee: Nominee): string {
    const movie = movieById.get(nominee.movieId)?.title ?? 'Unknown film';
    if (!nominee.personId) return movie;
    const person = personById.get(nominee.personId)?.name ?? 'Unknown';
    return `${person} - ${movie}`;
  }

  function skipToEnd() {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setRevealedCount(steps.length);
  }

  function restart() {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setRevealedCount(-1);
  }

  const started = revealedCount >= 0;
  const finished = started && revealedCount >= steps.length;
  const visible = steps.slice(0, Math.max(revealedCount, 0));

  // Group the revealed beats back into per-category blocks for rendering.
  const categoryBlocks: { category: AwardCategory; nominees: Nominee[]; winnerRevealed: boolean; winner?: Nominee; buildup: boolean }[] = [];
  for (const step of visible) {
    let block = categoryBlocks.find((b) => b.category === step.category);
    if (!block) {
      block = { category: step.category, nominees: [], winnerRevealed: false, buildup: false };
      categoryBlocks.push(block);
    }
    if (step.kind === 'nominee') block.nominees.push(step.nominee);
    if (step.kind === 'winnerBuildup') block.buildup = true;
    if (step.kind === 'winner') {
      block.winnerRevealed = true;
      block.winner = step.nominee;
    }
  }

  return (
    <div className="award-ceremony hub-page">
      <button type="button" className="hub-back" onClick={onBack}>
        ← Back
      </button>

      <div className="card ceremony-header" style={event.color ? { borderLeft: `4px solid ${event.color}` } : undefined}>
        <h2>
          {event.name} {gameDateYear(event.nominationDate)} <span className="award-type">({event.type})</span>
        </h2>
        <div className="movie-meta">
          {/* AwardsShows auto-enter every eligible release - there's no real "submission" choice
              for those, unlike a Festival premiere the player or a CPU studio actively books,
              so the wording reflects that instead of implying anyone chose to enter. */}
          {event.type === 'AwardsShow'
            ? `${event.submittedMovieIds.length} movie(s) eligible`
            : `${event.submittedMovieIds.length} film(s) submitted`}
        </div>
      </div>

      {steps.length === 0 && (
        <p className="placeholder-note">
          Nominations haven't been announced yet - check back on {event.nominationDate}.
        </p>
      )}

      {steps.length > 0 && !started && (
        <div className="ceremony-stage ceremony-start">
          <button type="button" className="btn-add ceremony-start-button" onClick={() => setRevealedCount(0)}>
            ▶ Start the Ceremony
          </button>
        </div>
      )}

      {started && (
        <div className="ceremony-stage">
          {categoryBlocks.map((block) => (
            <div key={block.category} className="card ceremony-category">
              <h3>{AWARD_CATEGORY_LABELS[block.category]}</h3>
              <ul className="ceremony-nominee-list">
                {block.nominees.map((n) => {
                  const isWinner = block.winnerRevealed && block.winner?.movieId === n.movieId && block.winner?.personId === n.personId;
                  return (
                    <li
                      key={`${n.movieId}-${n.personId ?? ''}`}
                      className={isWinner ? 'ceremony-nominee ceremony-nominee-winner' : 'ceremony-nominee'}
                    >
                      {isWinner && <span className="ceremony-trophy">🏆</span>}
                      {nomineeLabel(n)}
                    </li>
                  );
                })}
              </ul>
              {block.buildup && !block.winnerRevealed && (
                <div className="ceremony-suspense">And the winner is…</div>
              )}
            </div>
          ))}

          <div className="ceremony-controls">
            {!finished && (
              <button type="button" onClick={skipToEnd}>
                Skip to the End
              </button>
            )}
            {finished && (
              <button type="button" className="btn-add" onClick={restart}>
                ▶ Watch Again
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

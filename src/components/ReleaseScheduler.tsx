import { useState } from 'react';
import { MarketingStrategy, Movie } from '../types/Movie';
import { Studio } from '../types/Studio';
import { addWeeks, weeksBetween, parseGameDate } from '../utils/date';
import { activeSeasonalEvents } from '../data/boxOfficeEvents';
import { MoneyInput } from './MoneyInput';

const MARKETING_STRATEGIES: MarketingStrategy[] = ['Minimal', 'Standard', 'Wide', 'Saturation'];

// Shown as a starting point the moment a strategy is picked - the player can still edit
// the actual spend afterward, this just saves having to know what's "typical" for each tier.
const STRATEGY_DEFAULT_SPEND: Record<MarketingStrategy, number> = {
  Minimal: 500_000,
  Standard: 5_000_000,
  Wide: 20_000_000,
  Saturation: 60_000_000
};

function formatMoney(amount: number): string {
  return `$${amount.toLocaleString()}`;
}

interface ReleaseSchedulerProps {
  movie: Movie;
  studio: Studio;
  currentDate: string;
  onSchedule: (movieId: string, marketingStrategy: MarketingStrategy, marketingSpend: number, releaseDate: string) => void;
  onCancel: () => void;
}

export function ReleaseScheduler({ movie, studio, currentDate, onSchedule, onCancel }: ReleaseSchedulerProps) {
  const [marketingStrategy, setMarketingStrategy] = useState<MarketingStrategy>(movie.marketingStrategy ?? 'Standard');
  const [marketingSpend, setMarketingSpend] = useState(
    movie.marketingSpend ?? STRATEGY_DEFAULT_SPEND[movie.marketingStrategy ?? 'Standard']
  );
  const [weeksFromNow, setWeeksFromNow] = useState(
    movie.releaseDate ? Math.max(1, weeksBetween(currentDate, movie.releaseDate)) : 13
  );
  const releaseDate = addWeeks(currentDate, weeksFromNow);
  const seasonalEvents = activeSeasonalEvents(parseGameDate(releaseDate).week, movie.genres);
  const [error, setError] = useState<string | null>(null);
  const alreadyScheduled = movie.status === 'Announced';

  // Re-scheduling only ever charges/refunds the difference from what was already spent -
  // the original marketingSpend was already deducted from cash when first scheduled.
  const alreadyCommitted = movie.marketingSpend ?? 0;
  const additionalCost = marketingSpend - alreadyCommitted;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (additionalCost > studio.cash) {
      setError(`${studio.name} only has ${formatMoney(studio.cash)} on hand.`);
      return;
    }
    if (weeksFromNow < 1) {
      setError('Release date cannot be in the past.');
      return;
    }
    onSchedule(movie.id, marketingStrategy, marketingSpend, releaseDate);
  }

  return (
    <form className="release-scheduler" onSubmit={handleSubmit}>
      <label className="field">
        Marketing Strategy
        <select
          value={marketingStrategy}
          onChange={(e) => {
            const strategy = e.target.value as MarketingStrategy;
            setMarketingStrategy(strategy);
            setMarketingSpend(STRATEGY_DEFAULT_SPEND[strategy]);
          }}
        >
          {MARKETING_STRATEGIES.map((strategy) => (
            <option key={strategy} value={strategy}>
              {strategy}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        Marketing Spend
        <MoneyInput value={marketingSpend} onChange={setMarketingSpend} />
      </label>

      <label className="field">
        Weeks From Now
        <input
          type="number"
          min={1}
          value={weeksFromNow}
          onChange={(e) => setWeeksFromNow(Math.max(1, Number(e.target.value) || 1))}
        />
      </label>
      <div className="movie-meta">Releases {releaseDate}</div>
      {seasonalEvents.length > 0 && (
        <div className="movie-meta stat-up">
          {seasonalEvents.map((e) => e.name).join(', ')} will be running - a bigger opening is likely.
        </div>
      )}

      {alreadyScheduled && (
        <div className="movie-meta">
          {additionalCost >= 0
            ? `This will cost an additional ${formatMoney(additionalCost)} now.`
            : `This will refund ${formatMoney(-additionalCost)} now.`}
        </div>
      )}

      {error && <div className="form-error">{error}</div>}

      <div className="wizard-nav">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="submit-button">
          {alreadyScheduled ? 'Update Release Plan' : 'Schedule Release'}
        </button>
      </div>
    </form>
  );
}

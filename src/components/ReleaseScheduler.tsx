import { useState } from 'react';
import { MarketingStrategy, Movie } from '../types/Movie';
import { Studio } from '../types/Studio';
import { addDays } from '../utils/date';

const MARKETING_STRATEGIES: MarketingStrategy[] = ['Minimal', 'Standard', 'Wide', 'Saturation'];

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
  const [marketingStrategy, setMarketingStrategy] = useState<MarketingStrategy>('Standard');
  const [marketingSpend, setMarketingSpend] = useState(5_000_000);
  const [releaseDate, setReleaseDate] = useState(addDays(currentDate, 90));
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (marketingSpend > studio.cash) {
      setError(`${studio.name} only has ${formatMoney(studio.cash)} on hand.`);
      return;
    }
    if (releaseDate < currentDate) {
      setError('Release date cannot be in the past.');
      return;
    }
    onSchedule(movie.id, marketingStrategy, marketingSpend, releaseDate);
  }

  return (
    <form className="release-scheduler" onSubmit={handleSubmit}>
      <label className="field">
        Marketing Strategy
        <select value={marketingStrategy} onChange={(e) => setMarketingStrategy(e.target.value as MarketingStrategy)}>
          {MARKETING_STRATEGIES.map((strategy) => (
            <option key={strategy} value={strategy}>
              {strategy}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        Marketing Spend
        <input
          type="number"
          min={0}
          step={500_000}
          value={marketingSpend}
          onChange={(e) => setMarketingSpend(Number(e.target.value))}
        />
      </label>

      <label className="field">
        Release Date
        <input type="date" min={currentDate} value={releaseDate} onChange={(e) => setReleaseDate(e.target.value)} />
      </label>

      {error && <div className="form-error">{error}</div>}

      <div className="wizard-nav">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="submit-button">
          Schedule Release
        </button>
      </div>
    </form>
  );
}

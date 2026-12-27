import { useState } from 'react';
import { STARTING_BUDGET_OPTIONS } from '../generators/studioGenerator';

interface NewGamePageProps {
  onBack: () => void;
  onBegin: (studioName: string, startingBudget: number) => void;
}

function formatBudgetLabel(amount: number): string {
  if (amount >= 1_000_000_000) {
    const billions = amount / 1_000_000_000;
    return `$${billions % 1 === 0 ? billions.toFixed(0) : billions.toFixed(1)}B`;
  }
  return `$${Math.round(amount / 1_000_000)}M`;
}

// Framed as difficulty, not just a cash pile - a bigger starting budget means an easier,
// more forgiving early game (more room to hire top talent and market aggressively) and a
// smaller one means a tighter, more deliberate one.
function difficultyLabel(amount: number): string {
  const index = STARTING_BUDGET_OPTIONS.indexOf(amount as (typeof STARTING_BUDGET_OPTIONS)[number]);
  return ['Hard', 'Normal', 'Easy', 'Very Easy', 'Sandbox'][index] ?? '';
}

export function NewGamePage({ onBack, onBegin }: NewGamePageProps) {
  const [studioName, setStudioName] = useState('');
  const [startingBudget, setStartingBudget] = useState<number>(STARTING_BUDGET_OPTIONS[1]);

  const canBegin = studioName.trim().length > 0;

  return (
    <div className="new-game-page">
      <h1>Found Your Studio</h1>

      <div className="card new-game-card">
        <label className="new-game-label">
          Studio Name
          <input
            type="text"
            className="movie-creator-title-input"
            placeholder="e.g. Untitled Pictures"
            value={studioName}
            onChange={(e) => setStudioName(e.target.value)}
            maxLength={60}
          />
        </label>
      </div>

      <div className="card new-game-card">
        <div className="new-game-label">Starting Budget</div>
        <div className="budget-option-row">
          {STARTING_BUDGET_OPTIONS.map((amount) => (
            <button
              key={amount}
              type="button"
              className={amount === startingBudget ? 'budget-option budget-option-selected' : 'budget-option'}
              onClick={() => setStartingBudget(amount)}
            >
              <span className="budget-option-amount">{formatBudgetLabel(amount)}</span>
              <span className="budget-option-difficulty">{difficultyLabel(amount)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="new-game-controls">
        <button type="button" onClick={onBack}>
          ← Back
        </button>
        <button
          type="button"
          className="btn-add"
          disabled={!canBegin}
          onClick={() => onBegin(studioName.trim(), startingBudget)}
        >
          Begin
        </button>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { SaveSlotMeta } from '../storage/storage';
import { formatMoney } from '../utils/format';
import { parseGameDate } from '../utils/date';

export interface SaveSlotPreview extends SaveSlotMeta {
  currentDate?: string;
  cash?: number;
}

interface MainMenuPageProps {
  slots: SaveSlotPreview[];
  onNewGame: () => void;
  onContinue: (slotId: string) => void;
  onDelete: (slotId: string) => void;
}

export function MainMenuPage({ slots, onNewGame, onContinue, onDelete }: MainMenuPageProps) {
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);

  const sorted = [...slots].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="main-menu">
      <h1>Box Office Sim</h1>

      <div className="card main-menu-new-game">
        <button type="button" className="btn-add main-menu-new-game-button" onClick={onNewGame}>
          + Start New Game
        </button>
      </div>

      {sorted.length > 0 && (
        <div className="main-menu-saves">
          <h2>Continue a Studio</h2>
          {sorted.map((slot) => (
            <div key={slot.id} className="card save-slot-card">
              <div className="save-slot-info">
                <div className="save-slot-name">{slot.studioName}</div>
                <div className="movie-meta">Started with {formatMoney(slot.startingBudget)}</div>
                {slot.currentDate && (
                  <div className="movie-meta">
                    Year {parseGameDate(slot.currentDate).year}, Week {parseGameDate(slot.currentDate).week}
                  </div>
                )}
                {slot.cash !== undefined && <div className="movie-meta">Cash: {formatMoney(slot.cash)}</div>}
              </div>
              <div className="save-slot-actions">
                <button type="button" className="btn-add" onClick={() => onContinue(slot.id)}>
                  Continue
                </button>
                {confirmingDeleteId === slot.id ? (
                  <button
                    type="button"
                    className="btn-remove-icon"
                    onClick={() => {
                      onDelete(slot.id);
                      setConfirmingDeleteId(null);
                    }}
                  >
                    Confirm Delete?
                  </button>
                ) : (
                  <button type="button" onClick={() => setConfirmingDeleteId(slot.id)}>
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

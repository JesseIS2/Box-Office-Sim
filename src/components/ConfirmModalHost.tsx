import { useEffect, useState } from 'react';
import { ConfirmRequest, registerConfirmListener } from '../utils/confirmDialog';

export function ConfirmModalHost() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);

  useEffect(() => {
    registerConfirmListener(setRequest);
    return () => registerConfirmListener(null);
  }, []);

  if (!request) return null;

  return (
    <div className="confirm-modal-overlay">
      <div className="confirm-modal">
        <p>{request.message}</p>
        <div className="confirm-modal-actions">
          <button type="button" onClick={() => request.resolve(false)}>
            Cancel
          </button>
          <button type="button" className="submit-button" onClick={() => request.resolve(true)}>
            OK
          </button>
        </div>
      </div>
    </div>
  );
}

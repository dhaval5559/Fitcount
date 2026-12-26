import React from 'react';
import { useFitness } from '../context/FitnessContext';

export default function ConfirmDialog() {
  const { confirmState, resolveConfirm } = useFitness();
  if (!confirmState) return null;

  return (
    <div className="modal-backdrop" role="presentation" onClick={() => resolveConfirm(false)}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id="confirm-title">{confirmState.title || 'Are you sure?'}</h3>
        <p>{confirmState.message}</p>
        <div className="modal__actions">
          <button type="button" className="btn btn--ghost" onClick={() => resolveConfirm(false)}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${confirmState.danger ? 'btn--danger' : 'btn--primary'}`}
            onClick={() => resolveConfirm(true)}
          >
            {confirmState.confirmLabel || 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}

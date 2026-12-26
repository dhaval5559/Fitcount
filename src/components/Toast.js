import React from 'react';
import { FiCheckCircle, FiAlertCircle, FiX } from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';

export default function Toast() {
  const { toast, showToast } = useFitness();
  if (!toast) return null;
  const isError = toast.type === 'error';
  return (
    <div className={`toast ${isError ? 'toast--error' : ''}`} role="status">
      {isError ? <FiAlertCircle /> : <FiCheckCircle />}
      <span>{toast.message}</span>
      <button type="button" aria-label="Dismiss notification" onClick={() => showToast(null)}>
        <FiX />
      </button>
    </div>
  );
}

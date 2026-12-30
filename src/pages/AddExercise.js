import React, { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FiCheckCircle, FiClock } from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import { formatDisplayDate } from '../utils/calculations';
import { formatAmount } from '../utils/exerciseData';
import ExerciseForm from '../components/ExerciseForm';

export default function AddExercise() {
  const { exercises, todayTotals, deleteExerciseRecord } = useFitness();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const editId = searchParams.get('edit');
  const recordToEdit = useMemo(
    () => (editId ? exercises.find((item) => item.id === editId) || null : null),
    [editId, exercises]
  );

  const todayEntries = useMemo(
    () =>
      [...todayTotals.records].sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      ),
    [todayTotals]
  );

  function handleSaved() {
    if (recordToEdit) {
      setSearchParams({});
      navigate('/history');
    } else {
      navigate('/');
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">Manual Entry</span>
          <h2>{recordToEdit ? 'Edit Exercise' : 'Add Exercise'}</h2>
          <p className="muted">
            Log your workouts manually. You can add multiple exercises on the same date or
            enter past dates.
          </p>
        </div>
      </div>

      <div className="form-layout">
        <div>
          <ExerciseForm
            key={recordToEdit?.id || 'new'}
            initialRecord={recordToEdit}
            onSaved={handleSaved}
            onCancel={recordToEdit ? () => navigate('/history') : undefined}
          />
          <div className="hint-card">
            <FiCheckCircle />
            <div>
              <strong>Automatically saved to your private database</strong>
              <p>
                Every entry updates your dashboard, monthly tracker, calendar and goal progress
                instantly across your devices. Values are only combined when their units match.
              </p>
            </div>
          </div>
        </div>

        <section className="card">
          <div className="card__head">
            <h3>
              <FiClock /> Today's Logged Exercises
            </h3>
            <span className="badge badge--green">{todayEntries.length} entries</span>
          </div>
          {todayEntries.length === 0 ? (
            <p className="muted empty-text">Nothing logged today yet.</p>
          ) : (
            <ul className="activity-list">
              {todayEntries.map((item) => (
                <li key={item.id} className="activity-list__item">
                  <div>
                    <strong>{item.name}</strong>
                    <span className="muted">
                      {item.category} · {formatAmount(item.value, item.unit)}
                      {item.notes ? ` · ${item.notes}` : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="icon-text-btn icon-text-btn--danger"
                    onClick={() => deleteExerciseRecord(item.id)}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="muted tiny-text">{formatDisplayDate(todayTotals.date)}</p>
        </section>
      </div>
    </div>
  );
}

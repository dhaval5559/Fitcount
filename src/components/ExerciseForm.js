import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FiCheck, FiPlus, FiPlusCircle, FiTrendingUp } from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import {
  CATEGORIES,
  CATEGORY_MET,
  formatCalories,
  getAllExercises,
  getExercisesByCategory,
  UNITS,
} from '../utils/exerciseData';
import { estimateRecordCalories, getTodayString } from '../utils/calculations';

const VALUE_LABELS = {
  Reps: 'Count (Reps)',
  KM: 'Distance (KM, decimals allowed)',
  Minutes: 'Duration (Minutes, decimals allowed)',
  Seconds: 'Duration (Seconds, decimals allowed)',
};

export default function ExerciseForm({ initialRecord = null, onSaved, onCancel }) {
  const {
    customExercises,
    weightKg,
    addExerciseRecord,
    updateExerciseRecord,
    addCustomExerciseRecord,
  } = useFitness();

  const isEditing = Boolean(initialRecord);
  const [category, setCategory] = useState(initialRecord?.category || 'Push-ups');
  const [name, setName] = useState(initialRecord?.name || 'Normal Push-ups');
  const [value, setValue] = useState(initialRecord ? String(initialRecord.value) : '');
  const [date, setDate] = useState(initialRecord?.date || getTodayString());
  const [notes, setNotes] = useState(initialRecord?.notes || '');
  const [error, setError] = useState('');

  const [showCustom, setShowCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState('Other Exercises');
  const [customUnit, setCustomUnit] = useState('Reps');
  const [customMet, setCustomMet] = useState('');
  const [customError, setCustomError] = useState('');

  const options = useMemo(
    () => getExercisesByCategory(category, customExercises),
    [category, customExercises]
  );

  // Keep the selected exercise valid whenever the category changes.
  useEffect(() => {
    if (!options.some((item) => item.name === name)) {
      setName(options[0]?.name || '');
    }
  }, [options, name]);

  // Reset fields if the user switches between editing different records.
  useEffect(() => {
    if (initialRecord) {
      setCategory(initialRecord.category);
      setName(initialRecord.name);
      setValue(String(initialRecord.value));
      setDate(initialRecord.date);
      setNotes(initialRecord.notes || '');
      setError('');
    }
  }, [initialRecord]);

  const selectedExercise = getAllExercises(customExercises).find((item) => item.name === name);
  const unit = selectedExercise?.unit || 'Reps';
  const numericValue = Number(value);
  const estimatedKcal =
    value !== '' && Number.isFinite(numericValue) && numericValue > 0
      ? estimateRecordCalories(
          { name, category, unit, value: numericValue, date },
          { weightKg, customExercises }
        )
      : 0;

  function handleCategoryChange(nextCategory) {
    setCategory(nextCategory);
    const first = getExercisesByCategory(nextCategory, customExercises)[0];
    setName(first?.name || '');
    setError('');
  }

  const lastSubmitRef = useRef({ key: '', at: 0 });

  function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (!name) {
      setError('Please choose an exercise.');
      return;
    }
    const numericValue = Number(value);
    if (value === '' || !Number.isFinite(numericValue) || numericValue <= 0) {
      setError('Enter a value greater than 0.');
      return;
    }
    if (!date) {
      setError('Please choose a date.');
      return;
    }

    const payload = {
      name,
      category,
      unit,
      value: numericValue,
      date,
      notes: notes.trim(),
    };

    // Prevent accidental double-clicks from creating duplicate records or XP.
    const signature = JSON.stringify([isEditing ? initialRecord.id : '', payload]);
    const now = Date.now();
    if (lastSubmitRef.current.key === signature && now - lastSubmitRef.current.at < 800) {
      return;
    }
    lastSubmitRef.current = { key: signature, at: now };

    try {
      const saved = isEditing
        ? updateExerciseRecord(initialRecord.id, payload)
        : addExerciseRecord(payload);
      if (!isEditing) {
        setValue('');
        setNotes('');
      }
      onSaved?.(saved);
    } catch (err) {
      setError(err.message);
    }
  }

  function handleCreateCustom(event) {
    event.preventDefault();
    setCustomError('');
    if (!customName.trim()) {
      setCustomError('Enter a name for your custom exercise.');
      return;
    }
    if (getAllExercises(customExercises).some(
      (item) => item.name.toLowerCase() === customName.trim().toLowerCase()
    )) {
      setCustomError('An exercise with this name already exists.');
      return;
    }
    try {
      const created = addCustomExerciseRecord({
        name: customName.trim(),
        category: customCategory,
        unit: customUnit,
        ...(customMet.trim() ? { met: Number(customMet) } : {}),
      });
      setCategory(created.category);
      setName(created.name);
      setCustomName('');
      setCustomMet('');
      setShowCustom(false);
    } catch (err) {
      setCustomError(err.message);
    }
  }

  return (
    <div className="card exercise-form">
      <form onSubmit={handleSubmit} className="form-grid">
        <div className="form-field">
          <label htmlFor="ex-category">Exercise Category</label>
          <select
            id="ex-category"
            value={category}
            onChange={(event) => handleCategoryChange(event.target.value)}
          >
            {CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="ex-name">Exercise Type</label>
          <select id="ex-name" value={name} onChange={(event) => setName(event.target.value)}>
            {options.map((item) => (
              <option key={item.name} value={item.name}>
                {item.name} ({item.unit})
                {item.custom ? ' ★' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="ex-value">{VALUE_LABELS[unit] || 'Value'}</label>
          <div className="input-with-suffix">
            <input
              id="ex-value"
              type="number"
              inputMode="decimal"
              min="0"
              step={unit === 'Reps' ? '1' : 'any'}
              placeholder={unit === 'KM' ? 'e.g. 2.5' : 'e.g. 20'}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              required
            />
            <span className="input-suffix">{unit}</span>
          </div>
        </div>

        <div className="form-field">
          <label htmlFor="ex-date">Date</label>
          <input
            id="ex-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            required
          />
        </div>

        <div className="form-field form-field--full">
          <label htmlFor="ex-notes">Notes (optional)</label>
          <textarea
            id="ex-notes"
            rows="2"
            placeholder="How did it feel? Any details..."
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>

        {estimatedKcal > 0 && (
          <div className="calorie-preview form-field--full">
            <FiTrendingUp />
            <span>
              Estimated burn: {formatCalories(estimatedKcal)} (based on {weightKg} kg body weight)
            </span>
          </div>
        )}

        {error && <div className="form-error form-field--full">{error}</div>}

        <div className="form-actions form-field--full">
          <button type="submit" className="btn btn--primary">
            <FiCheck /> {isEditing ? 'Update Exercise' : 'Save Exercise'}
          </button>
          {onCancel && (
            <button type="button" className="btn btn--ghost" onClick={onCancel}>
              Cancel
            </button>
          )}
          {!isEditing && (
            <button
              type="button"
              className="btn btn--subtle"
              onClick={() => setShowCustom((open) => !open)}
            >
              <FiPlusCircle /> Create Custom Exercise
            </button>
          )}
        </div>
      </form>

      {showCustom && !isEditing && (
        <form className="custom-exercise-panel" onSubmit={handleCreateCustom}>
          <h3>Create a Custom Exercise</h3>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="custom-name">Exercise Name</label>
              <input
                id="custom-name"
                type="text"
                placeholder="e.g. Handstand Push-ups"
                value={customName}
                onChange={(event) => setCustomName(event.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="custom-category">Category</label>
              <select
                id="custom-category"
                value={customCategory}
                onChange={(event) => setCustomCategory(event.target.value)}
              >
                {CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="custom-unit">Unit</label>
              <select
                id="custom-unit"
                value={customUnit}
                onChange={(event) => setCustomUnit(event.target.value)}
              >
                {UNITS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="custom-met">Intensity (MET, optional)</label>
              <input
                id="custom-met"
                type="number"
                inputMode="decimal"
                min="0.5"
                max="25"
                step="0.1"
                placeholder={`Default ${CATEGORY_MET[customCategory] || 4}`}
                value={customMet}
                onChange={(event) => setCustomMet(event.target.value)}
              />
              <span className="field-hint">Used to estimate kcal burn for this exercise.</span>
            </div>
            <div className="form-field form-actions">
              <button type="submit" className="btn btn--secondary">
                <FiPlus /> Add to List
              </button>
            </div>
            {customError && <div className="form-error form-field--full">{customError}</div>}
          </div>
        </form>
      )}
    </div>
  );
}

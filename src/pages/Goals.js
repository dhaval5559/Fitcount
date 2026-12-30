import React, { useMemo, useState } from 'react';
import {
  FiChevronLeft,
  FiChevronRight,
  FiEdit2,
  FiPlus,
  FiTarget,
} from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import {
  calculateGoalProgress,
  formatMonthLabel,
  getTodayString,
} from '../utils/calculations';
import { CATEGORIES, getAllExercises, GOAL_UNITS, UNITS } from '../utils/exerciseData';
import GoalCard from '../components/GoalCard';

const emptyForm = () => ({
  type: 'category',
  name: 'Push-ups',
  category: 'Push-ups',
  unit: 'Reps',
  target: '',
  period: 'monthly',
  startDate: getTodayString(),
});

export default function Goals() {
  const {
    exercises,
    goals,
    customExercises,
    calorieOptions,
    selectedMonth,
    focusDate,
    changeSelectedMonth,
    setFocusDate,
    saving,
    addGoalRecord,
    updateGoalRecord,
    deleteGoalRecord,
  } = useFitness();

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');

  const allExercises = useMemo(() => getAllExercises(customExercises), [customExercises]);

  // Monthly goals use the selected month; daily goals use the selected date.
  const monthlyProgress = useMemo(
    () =>
      goals
        .filter((goal) => goal.period === 'monthly')
        .map((goal) =>
          calculateGoalProgress(goal, exercises, {
            year: selectedMonth.year,
            month: selectedMonth.month,
            ...calorieOptions,
          })
        ),
    [goals, exercises, selectedMonth, calorieOptions]
  );

  const dailyProgress = useMemo(
    () =>
      goals
        .filter((goal) => goal.period === 'daily')
        .map((goal) =>
          calculateGoalProgress(goal, exercises, { date: focusDate, ...calorieOptions })
        ),
    [goals, exercises, focusDate, calorieOptions]
  );

  function handleTypeChange(type) {
    if (type === 'category') {
      setForm((current) => ({
        ...current,
        type,
        name: current.category || 'Push-ups',
        unit: 'Reps',
      }));
    } else {
      const first = allExercises[0];
      setForm((current) => ({
        ...current,
        type,
        name: first?.name || '',
        unit: first?.unit || 'Reps',
      }));
    }
  }

  function handleCategoryChange(category) {
    setForm((current) => ({ ...current, category, name: category }));
  }

  function handleExerciseChange(name) {
    const found = allExercises.find((item) => item.name === name);
    setForm((current) => ({
      ...current,
      name,
      category: found?.category || current.category,
      unit: found?.unit || current.unit,
    }));
  }

  function startCreate() {
    setForm(emptyForm());
    setEditingId(null);
    setError('');
    setShowForm(true);
  }

  function startEdit(goal) {
    setForm({
      type: goal.type,
      name: goal.name,
      category: goal.category,
      unit: goal.unit,
      target: String(goal.target),
      period: goal.period,
      startDate: goal.startDate,
    });
    setEditingId(goal.id);
    setError('');
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const target = Number(form.target);
    if (!form.name || !form.unit) {
      setError('Choose an exercise or category and unit.');
      return;
    }
    if (form.target === '' || !Number.isFinite(target) || target <= 0) {
      setError('Enter a target greater than 0.');
      return;
    }
    if (!form.startDate) {
      setError('Choose a start date.');
      return;
    }
    const payload = {
      type: form.type,
      name: form.name,
      category: form.type === 'category' ? form.name : form.category,
      unit: form.unit,
      target,
      period: form.period,
      startDate: form.startDate,
    };
    try {
      if (editingId) {
        await updateGoalRecord(editingId, payload);
      } else {
        await addGoalRecord(payload);
      }
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm());
    } catch (err) {
      setError(err.message || 'Could not save goal. Please try again.');
    }
  }

  function renderGoalSection(title, subtitle, items) {
    const completed = items.filter((item) => item.completed).length;
    return (
      <section className="goal-section">
        <div className="card__head">
          <div>
            <h3>{title}</h3>
            <p className="muted">
              {subtitle} · {completed} of {items.length} completed
            </p>
          </div>
        </div>
        {items.length === 0 ? (
          <div className="card empty-card">
            <p className="muted">No {title.toLowerCase()} yet. Set your own target — no predefined limits.</p>
            <button type="button" className="btn btn--secondary btn--sm" onClick={startCreate}>
              <FiPlus /> Create Goal
            </button>
          </div>
        ) : (
          <div className="goal-grid">
            {items.map((progress) => (
              <GoalCard
                key={progress.goal.id}
                goal={progress.goal}
                progress={progress}
                onEdit={startEdit}
                onDelete={(goal) => deleteGoalRecord(goal.id)}
              />
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">Personal Targets</span>
          <h2>Goals</h2>
          <p className="muted">
            Choose any exercise or category and set your own daily or monthly targets.
            Progress updates automatically as you log workouts.
          </p>
        </div>
        <button type="button" className="btn btn--primary" onClick={startCreate}>
          <FiPlus /> Create Goal
        </button>
      </div>

      <div className="goal-filters">
        <div className="month-picker">
          <button
            type="button"
            className="icon-btn"
            aria-label="Previous month"
            onClick={() => changeSelectedMonth(-1)}
          >
            <FiChevronLeft />
          </button>
          <strong>Monthly: {formatMonthLabel(selectedMonth.year, selectedMonth.month)}</strong>
          <button
            type="button"
            className="icon-btn"
            aria-label="Next month"
            onClick={() => changeSelectedMonth(1)}
          >
            <FiChevronRight />
          </button>
        </div>
        <label className="inline-date">
          <span>Daily goals for:</span>
          <input
            type="date"
            value={focusDate}
            onChange={(event) => setFocusDate(event.target.value)}
          />
        </label>
      </div>

      {showForm && (
        <section className="card goal-form-card">
          <div className="card__head">
            <h3>
              <FiTarget /> {editingId ? 'Edit Goal' : 'Create Your Goal'}
            </h3>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
            >
              Close
            </button>
          </div>
          <form onSubmit={handleSubmit} className="form-grid">
            <div className="form-field">
              <label htmlFor="goal-type">Goal For</label>
              <select
                id="goal-type"
                value={form.type}
                onChange={(event) => handleTypeChange(event.target.value)}
              >
                <option value="category">Exercise Category</option>
                <option value="exercise">Specific Exercise</option>
              </select>
            </div>

            {form.type === 'category' ? (
              <div className="form-field">
                <label htmlFor="goal-category">Category</label>
                <select
                  id="goal-category"
                  value={form.name}
                  onChange={(event) => handleCategoryChange(event.target.value)}
                >
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="form-field">
                <label htmlFor="goal-exercise">Exercise</label>
                <select
                  id="goal-exercise"
                  value={form.name}
                  onChange={(event) => handleExerciseChange(event.target.value)}
                >
                  {allExercises.map((item) => (
                    <option key={item.name} value={item.name}>
                      {item.name} ({item.unit})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-field">
              <label htmlFor="goal-unit">Unit</label>
              <select
                id="goal-unit"
                value={form.unit}
                disabled={form.type === 'exercise'}
                onChange={(event) => setForm((current) => ({ ...current, unit: event.target.value }))}
              >
                {(form.type === 'category' ? GOAL_UNITS : UNITS).map((unit) => (
                  <option key={unit} value={unit}>
                    {unit === 'kcal' ? 'kcal (Estimated Burn)' : unit}
                  </option>
                ))}
              </select>
              {form.type === 'exercise' ? (
                <span className="field-hint">Unit is set by the exercise type.</span>
              ) : (
                <span className="field-hint">
                  kcal goals total estimated burn across all units in this category.
                </span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="goal-target">Target Value ({form.unit})</label>
              <input
                id="goal-target"
                type="number"
                min="0"
                step="any"
                placeholder="e.g. 1000"
                value={form.target}
                onChange={(event) => setForm((current) => ({ ...current, target: event.target.value }))}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="goal-period">Goal Period</label>
              <select
                id="goal-period"
                value={form.period}
                onChange={(event) => setForm((current) => ({ ...current, period: event.target.value }))}
              >
                <option value="monthly">Monthly</option>
                <option value="daily">Daily</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="goal-start">Start Date</label>
              <input
                id="goal-start"
                type="date"
                value={form.startDate}
                onChange={(event) => setForm((current) => ({ ...current, startDate: event.target.value }))}
                required
              />
            </div>

            {error && <div className="form-error form-field--full">{error}</div>}
            <div className="form-actions form-field--full">
              <button type="submit" className="btn btn--primary" disabled={saving}>
                {saving ? 'Saving…' : editingId ? 'Update Goal' : 'Save Goal'}
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {renderGoalSection(
        'Monthly Goals',
        formatMonthLabel(selectedMonth.year, selectedMonth.month),
        monthlyProgress
      )}
      {renderGoalSection('Daily Goals', focusDate, dailyProgress)}
    </div>
  );
}

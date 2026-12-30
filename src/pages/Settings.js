import React, { useEffect, useRef, useState } from 'react';
import {
  FiAlertTriangle,
  FiDownload,
  FiLock,
  FiMoon,
  FiRotateCcw,
  FiSun,
  FiTrendingUp,
  FiTrash2,
  FiUpload,
} from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import {
  createBackup,
  exercisesToCSV,
  validateBackup,
} from '../utils/storage';
import { getTodayString } from '../utils/calculations';

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function Settings() {
  const {
    theme,
    toggleTheme,
    weightKg,
    saveUserSettings,
    exercises,
    goals,
    customExercises,
    customExercises: customList,
    settings,
    streak,
    saving,
    confirm,
    restoreData,
    resetAllData,
    deleteCustomExerciseRecord,
    signOut,
    showToast,
  } = useFitness();

  const fileInputRef = useRef(null);
  const [pendingBackup, setPendingBackup] = useState(null);
  const [importError, setImportError] = useState('');
  const [weightInput, setWeightInput] = useState(String(weightKg));
  const [weightError, setWeightError] = useState('');

  useEffect(() => {
    setWeightInput(String(weightKg));
    setWeightError('');
  }, [weightKg]);

  function handleSaveWeight(event) {
    event.preventDefault();
    const value = Number(weightInput);
    if (!Number.isFinite(value) || value < 20 || value > 300) {
      setWeightError('Enter a body weight between 20 and 300 kg.');
      return;
    }
    setWeightError('');
    saveUserSettings({ weightKg: value });
  }

  function handleExportJSON() {
    const data = createBackup({ exercises, goals, customExercises, settings });
    downloadFile(
      JSON.stringify(data, null, 2),
      `fitcount-backup-${getTodayString()}.json`,
      'application/json'
    );
    showToast('JSON backup downloaded');
  }

  function handleExportCSV() {
    const csv = exercisesToCSV(exercises);
    downloadFile(csv, `fitcount-history-${getTodayString()}.csv`, 'text/csv;charset=utf-8');
    showToast('Exercise history CSV downloaded');
  }

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImportError('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const validated = validateBackup(parsed);
      setPendingBackup({ validated, filename: file.name });
    } catch (error) {
      setPendingBackup(null);
      setImportError(error.message || 'Could not read the backup file.');
    }
  }

  async function handleConfirmImport() {
    if (!pendingBackup) return;
    const { validated } = pendingBackup;
    const ok = await confirm({
      title: 'Replace all existing data?',
      message:
        `Import ${validated.exercises.length} exercise records, ${validated.goals.length} goals, ` +
        `${validated.customExercises.length} custom exercises and workout streak data from ` +
        `"${pendingBackup.filename}"? This will replace all workouts and goals currently saved in your database.`,
      confirmLabel: 'Yes, Restore Backup',
      danger: true,
    });
    if (!ok) return;
    await restoreData(validated);
    setPendingBackup(null);
  }

  async function handleReset() {
    const ok = await confirm({
      title: 'Reset all fitness data?',
      message:
        'This permanently deletes all exercise records, goals, custom exercises and workout streak data from your private database. ' +
        'Export a JSON backup first if you want to keep your data. This cannot be undone.',
      confirmLabel: 'Delete All Data',
      danger: true,
    });
    if (!ok) return;
    await resetAllData();
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">Preferences &amp; Data</span>
          <h2>Settings</h2>
          <p className="muted">
            Manage your theme, custom exercises and backups. Workouts and goals are saved in your
            private database and available across your devices.
          </p>
        </div>
      </div>

      <div className="warning-banner">
        <FiAlertTriangle />
        <p>
          Your workouts and goals are stored in your private database. Export a JSON backup before
          changing devices or signing out on a shared browser.
        </p>
      </div>

      <div className="settings-grid">
        <section className="card">
          <div className="card__head">
            <h3>Appearance</h3>
          </div>
          <div className="setting-row">
            <div>
              <strong>Theme</strong>
              <p className="muted">Dark mode is enabled by default.</p>
            </div>
            <button type="button" className="btn btn--secondary" onClick={toggleTheme}>
              {theme === 'dark' ? <FiSun /> : <FiMoon />}
              {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
            </button>
          </div>
        </section>

        <section className="card">
          <div className="card__head">
            <h3>
              <FiTrendingUp /> Calorie Estimation
            </h3>
            <span className="status-pill">kcal</span>
          </div>
          <p className="muted">
            Estimated burn is calculated as MET × body weight (kg) × estimated workout duration.
            Reps and distances are converted using typical pace and speed; treat the result as an
            approximation, not medical advice.
          </p>
          <form onSubmit={handleSaveWeight} className="weight-form">
            <div className="form-field">
              <label htmlFor="settings-weight">Body Weight (kg)</label>
              <div className="input-with-suffix">
                <input
                  id="settings-weight"
                  type="number"
                  inputMode="decimal"
                  min="20"
                  max="300"
                  step="0.1"
                  value={weightInput}
                  onChange={(event) => setWeightInput(event.target.value)}
                  required
                />
                <span className="input-suffix">kg</span>
              </div>
            </div>
            <button type="submit" className="btn btn--secondary">Save Weight</button>
          </form>
          {weightError && <div className="form-error">{weightError}</div>}
        </section>

        <section className="card">
          <div className="card__head">
            <h3>Storage Overview</h3>
            <span className="status-pill">Neon PostgreSQL</span>
          </div>
          <div className="mini-stat-grid">
            <div className="mini-stat">
              <span>Exercise Records</span>
              <strong>{exercises.length}</strong>
            </div>
            <div className="mini-stat">
              <span>Saved Goals</span>
              <strong>{goals.length}</strong>
            </div>
            <div className="mini-stat">
              <span>Custom Exercises</span>
              <strong>{customExercises.length}</strong>
            </div>
            <div className="mini-stat">
              <span>Workout Streak Days</span>
              <strong>{streak?.workoutDates?.length || 0}</strong>
            </div>
            <div className="mini-stat">
              <span>Data Sync</span>
              <strong>Private Cloud</strong>
            </div>
          </div>
          <p className="muted tiny-text">
            Workouts and goals are stored in your private Neon database and load on any device
            with your access key. Theme, body weight, custom exercises and streak cache stay in
            this browser (fitcount_settings, fitcount_custom_exercises, fitcount_streak).
          </p>
          <div className="setting-actions">
            <button type="button" className="btn btn--ghost btn--sm" onClick={signOut}>
              <FiLock /> Sign Out of This Browser
            </button>
          </div>
        </section>

        <section className="card">
          <div className="card__head">
            <h3>Backup &amp; Restore</h3>
          </div>
          <p className="muted">
            Export all exercise records, goals, custom exercises, workout streak data and
            preferences as one JSON file. Import a previous backup to restore them on this or
            another browser.
          </p>
          <div className="setting-actions">
            <button type="button" className="btn btn--primary" onClick={handleExportJSON}>
              <FiDownload /> Export JSON Backup
            </button>
            <button type="button" className="btn btn--secondary" onClick={handleExportCSV}>
              <FiDownload /> Export History as CSV
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => fileInputRef.current?.click()}
            >
              <FiUpload /> Import JSON Backup
            </button>
            <input
              ref={fileInputRef}
              id="backup-file"
              type="file"
              accept="application/json,.json"
              aria-label="Choose a JSON backup file"
              className="visually-hidden"
              onChange={handleFileChange}
            />
          </div>

          {importError && <div className="form-error">{importError}</div>}

          {pendingBackup && (
            <div className="restore-preview">
              <strong>Backup validated: {pendingBackup.filename}</strong>
              <p className="muted">
                {pendingBackup.validated.exercises.length} exercises,{' '}
                {pendingBackup.validated.goals.length} goals,{' '}
                {pendingBackup.validated.customExercises.length} custom exercises ready to restore.
              </p>
              <div className="setting-actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={saving}
                  onClick={handleConfirmImport}
                >
                  {saving ? 'Restoring…' : 'Continue & Restore'}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => setPendingBackup(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="card">
          <div className="card__head">
            <h3>Custom Exercises</h3>
            <span className="badge badge--blue">{customList.length}</span>
          </div>
          <p className="muted">Create custom exercises from the Add Exercise page.</p>
          {customList.length === 0 ? (
            <p className="muted empty-text">No custom exercises yet.</p>
          ) : (
            <ul className="activity-list">
              {customList.map((item) => (
                <li key={item.id} className="activity-list__item">
                  <div>
                    <strong>{item.name}</strong>
                    <span className="muted">
                      {item.category} · {item.unit}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="icon-text-btn icon-text-btn--danger"
                    onClick={() => deleteCustomExerciseRecord(item.id)}
                  >
                    <FiTrash2 /> Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card card--danger">
          <div className="card__head">
            <h3>Reset Data</h3>
            <FiAlertTriangle className="text-danger" />
          </div>
          <p className="muted">
            Permanently delete all exercise records, goals, custom exercises and workout streak
            data from this browser. Your theme preference is kept. Download a JSON backup before
            resetting.
          </p>
          <button type="button" className="btn btn--danger" disabled={saving} onClick={handleReset}>
            <FiRotateCcw /> {saving ? 'Clearing…' : 'Reset All Fitness Data'}
          </button>
        </section>
      </div>
    </div>
  );
}

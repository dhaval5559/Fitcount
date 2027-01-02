import React, { useEffect, useRef, useState } from 'react';
import {
  FiAlertTriangle,
  FiDownload,
  FiMoon,
  FiRotateCcw,
  FiSun,
  FiTrendingUp,
  FiTrash2,
  FiUpload,
  FiVolume2,
  FiVolumeX,
} from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import { exercisesToCSV } from '../utils/storage';
import { createFullBackup, validateFullBackup } from '../services/storageService.js';
import { MUSCLE_GROUPS } from '../data/exerciseMapping.js';
import { getTodayString } from '../utils/calculations';
import DeveloperCredit from '../components/DeveloperCredit';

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
    streak,
    confirm,
    restoreData,
    resetAllData,
    deleteCustomExerciseRecord,
    showToast,
    soundMuted,
    toggleSoundMuted,
    muscleMappings,
    saveMuscleMapping,
    achievements,
    totalXp,
    cloudStatus,
    retryCloudSync,
  } = useFitness();

  const fileInputRef = useRef(null);
  const [pendingBackup, setPendingBackup] = useState(null);
  const [importError, setImportError] = useState('');
  const [weightInput, setWeightInput] = useState(String(weightKg));
  const [weightError, setWeightError] = useState('');
  const [mappingName, setMappingName] = useState('');
  const [mappingMuscles, setMappingMuscles] = useState([]);
  const [mappingError, setMappingError] = useState('');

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
    const data = createFullBackup();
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
      const validated = validateFullBackup(parsed);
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
        `${validated.customExercises.length} custom exercises, workout streak, medals, XP, ` +
        `personal records and preferences from "${pendingBackup.filename}"? This will replace all ` +
        'data currently saved in this browser.',
      confirmLabel: 'Yes, Restore Backup',
      danger: true,
    });
    if (!ok) return;
    restoreData(validated);
    setPendingBackup(null);
  }

  function toggleMappingMuscle(id) {
    setMappingMuscles((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }

  function handleSaveMapping(event) {
    event.preventDefault();
    const name = mappingName.trim();
    if (!name || mappingMuscles.length === 0) {
      setMappingError('Enter an exercise name and select at least one muscle group.');
      return;
    }
    setMappingError('');
    saveMuscleMapping(name, mappingMuscles);
    setMappingName('');
    setMappingMuscles([]);
  }

  function handleRemoveMapping(name) {
    saveMuscleMapping(name, []);
  }

  async function handleReset() {
    const ok = await confirm({
      title: 'Reset all fitness data?',
      message:
        'This permanently deletes all exercise records, goals, custom exercises and workout streak data saved in this browser. ' +
        'Export a JSON backup first if you want to keep your data. This cannot be undone.',
      confirmLabel: 'Delete All Data',
      danger: true,
    });
    if (!ok) return;
    resetAllData();
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">Preferences &amp; Data</span>
          <h2>Settings</h2>
          <p className="muted">
            Manage your theme, custom exercises and local backups. Your fitness data is securely
            synced with Supabase and cached locally for offline access.
          </p>
        </div>
      </div>

      <div className="warning-banner">
        <FiAlertTriangle />
        <p>
          Your data is synced to Supabase and also cached locally for offline access. Create a
          backup before clearing browser data or changing devices.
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
          <div className="setting-row">
            <div>
              <strong>Achievement Sound</strong>
              <p className="muted">Play a short chime when a medal unlocks.</p>
            </div>
            <button type="button" className="btn btn--secondary" onClick={toggleSoundMuted}>
              {soundMuted ? <FiVolumeX /> : <FiVolume2 />}
              {soundMuted ? 'Sound Muted' : 'Sound On'}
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
            <span className="status-pill">LocalStorage · Offline Cache</span>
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
              <span>Medals Earned</span>
              <strong>{Object.keys(achievements.medals || {}).length}</strong>
            </div>
            <div className="mini-stat">
              <span>Total XP</span>
              <strong>{totalXp}</strong>
            </div>
            <div className="mini-stat">
              <span>Data Sync</span>
              <strong>
                {cloudStatus?.enabled
                  ? cloudStatus.state === 'synced' && !cloudStatus.pending && !cloudStatus.error
                    ? 'Synced (Supabase)'
                    : cloudStatus.state === 'offline'
                      ? 'Offline'
                      : cloudStatus.state === 'error'
                        ? 'Retry needed'
                        : cloudStatus.pending
                          ? 'Pending sync'
                          : 'Syncing…'
                  : 'Local only'}
              </strong>
            </div>
          </div>
          {cloudStatus?.enabled && (
            <div className="setting-actions">
              <button type="button" className="btn btn--secondary" onClick={retryCloudSync}>
                Retry Cloud Sync
              </button>
              {cloudStatus.error && <span className="muted tiny-text">{cloudStatus.error}</span>}
            </div>
          )}
          <p className="muted tiny-text">
            LocalStorage is the offline cache for instant loading and offline access, using separate
            keys: fitcount_exercises, fitcount_goals, fitcount_custom_exercises, fitcount_settings,
            fitcount_streak and fitcount_achievements.
            {cloudStatus?.enabled
              ? ' Your data is also synced privately to Supabase under an automatic anonymous account, with offline support and no login screen.'
              : ' Cloud sync is not configured, so data stays in this browser only.'}
          </p>
        </section>

        <section className="card">
          <div className="card__head">
            <h3>Backup &amp; Restore</h3>
            <span className="status-pill">Schema v2</span>
          </div>
          <p className="muted">
            Export all exercise records, goals, custom exercises, workout streak, medals, XP,
            personal records and preferences as one JSON file. Import a previous backup (v1 or v2)
            to restore them on this or another browser.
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
                {pendingBackup.validated.customExercises.length} custom exercises,{' '}
                {Object.keys(pendingBackup.validated.achievements.medals || {}).length} medals and{' '}
                {pendingBackup.validated.achievements.xp?.entries?.length || 0} XP rewards ready to
                restore.
              </p>
              <div className="setting-actions">
                <button type="button" className="btn btn--primary" onClick={handleConfirmImport}>
                  Continue &amp; Restore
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

        <section className="card">
          <div className="card__head">
            <h3>Custom Muscle Mappings</h3>
            <span className="badge badge--blue">{Object.keys(muscleMappings || {}).length}</span>
          </div>
          <p className="muted">
            Associate a custom or unrecognised exercise with muscle groups used by the activity
            chart. Built-in exercises already have defaults and unmapped names appear under “Other”.
          </p>
          <form onSubmit={handleSaveMapping} className="mapping-editor">
            <div className="form-field">
              <label htmlFor="mapping-exercise">Exercise Name</label>
              <input
                id="mapping-exercise"
                type="text"
                placeholder="e.g. Kettlebell Swing"
                value={mappingName}
                onChange={(event) => setMappingName(event.target.value)}
                required
              />
            </div>
            <div>
              <label>Muscle Groups</label>
              <div className="mapping-checkboxes">
                {MUSCLE_GROUPS.filter((group) => group.id !== 'other').map((group) => (
                  <label key={group.id} className="mapping-checkbox">
                    <input
                      type="checkbox"
                      checked={mappingMuscles.includes(group.id)}
                      onChange={() => toggleMappingMuscle(group.id)}
                    />
                    {group.label}
                  </label>
                ))}
              </div>
            </div>
            <div className="setting-actions">
              <button type="submit" className="btn btn--secondary">
                Save Mapping
              </button>
            </div>
            {mappingError && <div className="form-error">{mappingError}</div>}
          </form>
          {Object.keys(muscleMappings || {}).length > 0 ? (
            <ul className="mapping-list">
              {Object.entries(muscleMappings).map(([name, groups]) => (
                <li key={name}>
                  <div>
                    <strong>{name}</strong>
                    <div className="mapping-list__tags">
                      {groups.map((id) => (
                        <span key={id} className="badge badge--green">
                          {MUSCLE_GROUPS.find((group) => group.id === id)?.label || id}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-text-btn icon-text-btn--danger"
                    onClick={() => handleRemoveMapping(name)}
                  >
                    <FiTrash2 /> Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted empty-text">No custom muscle mappings yet.</p>
          )}
        </section>

        <section className="card card--danger">
          <div className="card__head">
            <h3>Reset Data</h3>
            <FiAlertTriangle className="text-danger" />
          </div>
          <p className="muted">
            Permanently delete all exercise records, goals, custom exercises, workout streak,
            medals, XP and personal records from this browser. Your theme and sound preferences are
            kept. Download a JSON backup before resetting.
          </p>
          <button type="button" className="btn btn--danger" onClick={handleReset}>
            <FiRotateCcw /> Reset All Fitness Data
          </button>
        </section>

        <DeveloperCredit />
      </div>
    </div>
  );
}

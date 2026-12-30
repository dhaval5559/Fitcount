import React, { useState } from 'react';
import { FiAlertCircle, FiClock, FiLock, FiRefreshCw, FiUpload } from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import './CloudStatus.css';

// Uses the existing card, warning-banner, button and form classes so no
// palette, typography or layout tokens are changed.

export default function CloudStatus() {
  const {
    loading,
    saving,
    authState,
    dataState,
    migration,
    signIn,
    retry,
    runMigration,
    dismissMigration,
  } = useFitness();

  const [accessKey, setAccessKey] = useState('');
  const [signInError, setSignInError] = useState('');

  if (!authState.configured) {
    return (
      <div className="cloud-status cloud-status--blocked">
        <div className="page">
          <div className="warning-banner">
            <FiAlertCircle />
            <p>
              FitCount is not configured yet. Add DATABASE_URL and FITCOUNT_ACCESS_KEY in Vercel,
              then redeploy and retry.
            </p>
          </div>
          <div>
            <button type="button" className="btn btn--secondary" onClick={retry}>
              <FiRefreshCw /> Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (dataState.error) {
    return (
      <div className="cloud-status cloud-status--blocked">
        <div className="page">
          <div className="warning-banner">
            <FiAlertCircle />
            <p>{dataState.error}</p>
          </div>
          <div>
            <button type="button" className="btn btn--secondary" onClick={retry}>
              <FiRefreshCw /> Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="cloud-status cloud-status--blocked">
        <div className="card cloud-status__card">
          <div className="card__head">
            <h3>
              <FiClock /> Loading FitCount
            </h3>
            <span className="status-pill">Syncing</span>
          </div>
          <p className="muted">Loading your private workouts and goals…</p>
        </div>
      </div>
    );
  }

  if (!authState.authenticated) {
    async function handleUnlock(event) {
      event.preventDefault();
      setSignInError('');
      try {
        await signIn(accessKey);
        setAccessKey('');
      } catch (error) {
        setSignInError(error?.message || 'Could not unlock FitCount.');
      }
    }

    return (
      <div className="cloud-status cloud-status--blocked">
        <div className="card cloud-status__card">
          <div className="card__head">
            <h3>
              <FiLock /> Private FitCount
            </h3>
            <span className="status-pill">Owner access</span>
          </div>
          <p className="muted">
            This FitCount is private. Enter the access key configured on your server to open your
            workouts and goals — no signup required.
          </p>
          <form onSubmit={handleUnlock}>
            <div className="form-field">
              <label htmlFor="owner-access-key">Access Key</label>
              <input
                id="owner-access-key"
                type="password"
                autoComplete="current-password"
                placeholder="Your private access key"
                value={accessKey}
                onChange={(event) => setAccessKey(event.target.value)}
                required
              />
            </div>
            {signInError && <div className="form-error">{signInError}</div>}
            <div className="cloud-status__actions">
              <button type="submit" className="btn btn--primary" disabled={saving}>
                <FiLock /> {saving ? 'Unlocking…' : 'Unlock'}
              </button>
              <button type="button" className="btn btn--ghost" onClick={retry}>
                <FiRefreshCw /> Retry
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  if (migration.offer || migration.running || migration.error) {
    return (
      <div className="cloud-status">
        <div className="warning-banner">
          <FiUpload />
          <div>
            <p>
              {migration.error
                ? `Local data import failed: ${migration.error} Your browser data is untouched.`
                : 'Existing workouts and goals were found in this browser. Import them once into your private database? Your local copy stays saved as a backup.'}
            </p>
            <div className="cloud-status__actions">
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                disabled={migration.running}
                onClick={runMigration}
              >
                <FiUpload /> {migration.running ? 'Importing…' : migration.error ? 'Retry Import' : 'Import Local Data'}
              </button>
              {!migration.error && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  disabled={migration.running}
                  onClick={dismissMigration}
                >
                  Dismiss
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

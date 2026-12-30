import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { FitnessProvider } from './context/FitnessContext';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import MobileLiquidNav from './components/MobileLiquidNav';
import ConfirmDialog from './components/ConfirmDialog';
import Toast from './components/Toast';
import AchievementUnlock from './components/AchievementUnlock';
import Dashboard from './pages/Dashboard';
import AddExercise from './pages/AddExercise';
import MonthlyTracker from './pages/MonthlyTracker';
import Goals from './pages/Goals';
import Analytics from './pages/Analytics';
import Badges from './pages/Badges';
import Records from './pages/Records';
import History from './pages/History';
import Settings from './pages/Settings';
import './styles/gamification.css';
import { Analytics as VercelAnalytics } from '@vercel/analytics/react';
import { useFitness } from './context/FitnessContext';

function AchievementUnlockGate() {
  const {
    currentUnlock,
    unlockQueue,
    dismissUnlock,
    replayMedalState,
    finishReplay,
    soundMuted,
    toggleSoundMuted,
  } = useFitness();

  if (replayMedalState) {
    return (
      <AchievementUnlock
        medal={replayMedalState}
        replay
        soundMuted={soundMuted}
        onToggleSound={toggleSoundMuted}
        onContinue={finishReplay}
      />
    );
  }
  return (
    <AchievementUnlock
      medal={currentUnlock}
      remaining={unlockQueue.length}
      soundMuted={soundMuted}
      onToggleSound={toggleSoundMuted}
      onContinue={dismissUnlock}
    />
  );
}

export default function App() {
  // Vercel's insights script only exists on Vercel deployments; skip it on local
  // previews and static hosts to avoid a 404 console error.
  const vercelHost = typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app');

  return (
    <BrowserRouter>
      <FitnessProvider>
        <div className="app-shell">
          <Sidebar />
          <div className="app-main">
            <Navbar />
            <main className="content">
              {/* Dashboard is the landing page — no login or welcome screen. */}
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/add" element={<AddExercise />} />
                <Route path="/monthly" element={<MonthlyTracker />} />
                <Route path="/goals" element={<Goals />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/badges" element={<Badges />} />
                <Route path="/records" element={<Records />} />
                <Route path="/history" element={<History />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
          </div>
          <MobileLiquidNav />
          <ConfirmDialog />
          <Toast />
          <AchievementUnlockGate />
          {vercelHost && <VercelAnalytics />}
        </div>
      </FitnessProvider>
    </BrowserRouter>
  
  );
}

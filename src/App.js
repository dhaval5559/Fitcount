import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { FitnessProvider, useFitness } from './context/FitnessContext';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import MobileLiquidNav from './components/MobileLiquidNav';
import CloudStatus from './components/CloudStatus';
import ConfirmDialog from './components/ConfirmDialog';
import Toast from './components/Toast';
import Dashboard from './pages/Dashboard';
import AddExercise from './pages/AddExercise';
import MonthlyTracker from './pages/MonthlyTracker';
import Goals from './pages/Goals';
import Analytics from './pages/Analytics';
import History from './pages/History';
import Settings from './pages/Settings';
import { Analytics as VercelAnalytics } from '@vercel/analytics/react';

function AppShell() {
  const { loading, authState, dataState } = useFitness();
  const blocked =
    !authState.configured || Boolean(dataState.error) || loading || !authState.authenticated;

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="app-main">
        <Navbar />
        <main className="content">
          <CloudStatus />
          {!blocked && (
            /* Dashboard is the landing page — no signup or welcome screen. */
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/add" element={<AddExercise />} />
              <Route path="/monthly" element={<MonthlyTracker />} />
              <Route path="/goals" element={<Goals />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/history" element={<History />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </main>
      </div>
      <MobileLiquidNav />
      <ConfirmDialog />
      <Toast />
      <VercelAnalytics />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <FitnessProvider>
        <AppShell />
      </FitnessProvider>
    </BrowserRouter>
  );
}

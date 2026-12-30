import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  addCustomExercise,
  addExercise,
  addGoal,
  clearAllData,
  deleteCustomExercise,
  deleteExercise,
  deleteGoal,
  getCustomExercises,
  getExercises,
  getGoals,
  getSettings,
  recoverFromLocalBackup,
  restoreBackup,
  saveSettings,
  updateExercise,
  updateGoal,
} from '../utils/storage';
import {
  calculateDailyCalories,
  calculateDailyTotals,
  calculateMonthlyCalories,
  calculateMonthlyTotals,
  getTodayString,
  shiftMonth,
} from '../utils/calculations';
import {
  checkExpiredStreak,
  getLocalDate,
  getStreakData,
  getStreakStatus,
  getWeeklyActivity,
} from '../utils/streak';

const FitnessContext = createContext(null);

function currentMonthParts() {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

export function FitnessProvider({ children }) {
  // Safe one-time recovery from the temporary database build's local backup.
  // Only fills keys that are missing/empty; existing LocalStorage is never overwritten.
  const [exercises, setExercises] = useState(() => {
    recoverFromLocalBackup();
    return getExercises();
  });
  const [goals, setGoals] = useState(() => getGoals());
  const [customExercises, setCustomExercises] = useState(() => getCustomExercises());
  const [settings, setSettings] = useState(() => getSettings());
  // Startup: migrate older exercise history if needed, expire missed days,
  // recalculate current + longest streaks, then persist normalized data.
  const [streak, setStreak] = useState(() => checkExpiredStreak({ exercises: getExercises() }));
  const [todayKey, setTodayKey] = useState(() => getLocalDate());

  const [selectedMonth, setSelectedMonth] = useState(() => currentMonthParts());
  const [focusDate, setFocusDate] = useState(() => getTodayString());
  const [toast, setToast] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  const theme = settings.theme === 'light' ? 'light' : 'dark';
  const weightKg = Number(settings.weightKg) || 70;
  // Shared options for calorie estimates and kcal goal progress.
  const calorieOptions = useMemo(
    () => ({ weightKg, customExercises }),
    [weightKg, customExercises]
  );

  // Apply and persist theme preference.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'dark' ? '#10131A' : '#F4F7FB');
  }, [theme]);

  // Auto-dismiss toasts.
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((message, type = 'success') => {
    if (!message) {
      setToast(null);
      return;
    }
    setToast({ message, type, id: Date.now() });
  }, []);

  const confirm = useCallback((options) => {
    return new Promise((resolve) => {
      setConfirmState({ ...options, resolve });
    });
  }, []);

  const resolveConfirm = useCallback((result) => {
    setConfirmState((current) => {
      if (current?.resolve) current.resolve(result);
      return null;
    });
  }, []);

  // Re-read LocalStorage and refresh streak state after any record mutation or
  // local date change. Never recalculates on every countdown tick.
  const refreshStreak = useCallback(() => {
    const next = checkExpiredStreak({ exercises: getExercises() });
    setStreak(next);
    return next;
  }, []);

  // Lightweight timer: only checks the local date string once per second and
  // refreshes streak / dashboard when local midnight passes while the app is open.
  useEffect(() => {
    const checkDateChange = () => {
      const current = getLocalDate();
      if (current === todayKey) return;
      setTodayKey(current);
      setFocusDate((previous) => (previous === todayKey ? current : previous));
      const [year, month] = current.split('-').map(Number);
      setSelectedMonth((previous) =>
        previous.year === Number(todayKey.slice(0, 4)) &&
        previous.month === Number(todayKey.slice(5, 7))
          ? { year, month }
          : previous
      );
      refreshStreak();
    };
    const interval = window.setInterval(checkDateChange, 1000);
    const onWake = () => {
      if (!document.hidden) checkDateChange();
    };
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('focus', onWake);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('focus', onWake);
    };
  }, [todayKey, refreshStreak]);

  // ---------- Exercise CRUD ----------
  const addExerciseRecord = useCallback(
    (record) => {
      const created = addExercise(record);
      setExercises(getExercises());
      refreshStreak();
      showToast(`Saved ${created.name} (${created.value} ${created.unit})`);
      return created;
    },
    [refreshStreak, showToast]
  );

  const updateExerciseRecord = useCallback(
    (id, updates) => {
      const updated = updateExercise(id, updates);
      setExercises(getExercises());
      refreshStreak();
      showToast(`Updated ${updated.name}`);
      return updated;
    },
    [refreshStreak, showToast]
  );

  const deleteExerciseRecord = useCallback(
    async (id) => {
      const record = getExercises().find((item) => item.id === id);
      if (!record) return;
      const ok = await confirm({
        title: 'Delete exercise?',
        message: `Delete ${record.name} (${record.value} ${record.unit}) on ${record.date}? This cannot be undone.`,
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!ok) return;
      deleteExercise(id);
      setExercises(getExercises());
      refreshStreak();
      showToast('Exercise record deleted');
    },
    [confirm, refreshStreak, showToast]
  );

  // ---------- Goal CRUD ----------
  const addGoalRecord = useCallback(
    (goal) => {
      const created = addGoal(goal);
      setGoals(getGoals());
      showToast('Goal saved');
      return created;
    },
    [showToast]
  );

  const updateGoalRecord = useCallback(
    (id, updates) => {
      const updated = updateGoal(id, updates);
      setGoals(getGoals());
      showToast('Goal updated');
      return updated;
    },
    [showToast]
  );

  const deleteGoalRecord = useCallback(
    async (id) => {
      const goal = getGoals().find((item) => item.id === id);
      if (!goal) return;
      const ok = await confirm({
        title: 'Delete goal?',
        message: `Delete your ${goal.period} goal for ${goal.name}? Your exercise records will not be affected.`,
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!ok) return;
      deleteGoal(id);
      setGoals(getGoals());
      showToast('Goal deleted');
    },
    [confirm, showToast]
  );

  // ---------- Custom Exercises ----------
  const addCustomExerciseRecord = useCallback(
    (item) => {
      const created = addCustomExercise(item);
      setCustomExercises(getCustomExercises());
      showToast(`Custom exercise "${created.name}" created`);
      return created;
    },
    [showToast]
  );

  const deleteCustomExerciseRecord = useCallback(
    async (id) => {
      const item = getCustomExercises().find((entry) => entry.id === id);
      if (!item) return;
      const ok = await confirm({
        title: 'Delete custom exercise?',
        message: `Remove "${item.name}" from your exercise list? Saved workout records stay intact.`,
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!ok) return;
      deleteCustomExercise(id);
      setCustomExercises(getCustomExercises());
      showToast('Custom exercise removed');
    },
    [confirm, showToast]
  );

  // ---------- Settings & Data management ----------
  const toggleTheme = useCallback(() => {
    const next = saveSettings({ theme: theme === 'dark' ? 'light' : 'dark' });
    setSettings(next);
  }, [theme]);

  const saveUserSettings = useCallback((updates) => {
    const next = saveSettings(updates);
    setSettings(next);
    showToast('Preferences saved');
  }, [showToast]);

  const setSelectedMonthSafe = useCallback((year, month) => {
    setSelectedMonth({ year, month });
  }, []);

  const changeSelectedMonth = useCallback((offset) => {
    setSelectedMonth((current) => shiftMonth(current.year, current.month, offset));
  }, []);

  const restoreData = useCallback(
    (validated) => {
      const next = restoreBackup(validated);
      setExercises(next.exercises);
      setGoals(next.goals);
      setCustomExercises(next.customExercises);
      setSettings(next.settings);
      setStreak(next.streak || getStreakData());
      showToast('Backup restored successfully');
    },
    [showToast]
  );

  const resetAllData = useCallback(() => {
    clearAllData();
    setExercises(getExercises());
    setGoals(getGoals());
    setCustomExercises(getCustomExercises());
    setStreak(getStreakData());
    showToast('All fitness data cleared');
  }, [showToast]);

  // Derived dashboard / tracker values recalculate automatically on every change.
  const todayTotals = useMemo(
    () => calculateDailyTotals(exercises, todayKey),
    [exercises, todayKey]
  );
  const selectedDateTotals = useMemo(
    () => calculateDailyTotals(exercises, focusDate),
    [exercises, focusDate]
  );
  const monthlyTotals = useMemo(
    () => calculateMonthlyTotals(exercises, selectedMonth.year, selectedMonth.month),
    [exercises, selectedMonth]
  );
  const todayCalories = useMemo(
    () => calculateDailyCalories(exercises, todayKey, calorieOptions),
    [exercises, todayKey, calorieOptions]
  );
  const streakStatus = useMemo(() => getStreakStatus(streak), [streak, todayKey]);
  const weeklyActivity = useMemo(
    () => getWeeklyActivity({ workoutDates: streak.workoutDates }),
    [streak.workoutDates, todayKey]
  );
  const monthlyCalories = useMemo(
    () =>
      calculateMonthlyCalories(exercises, selectedMonth.year, selectedMonth.month, calorieOptions),
    [exercises, selectedMonth, calorieOptions]
  );

  const value = useMemo(
    () => ({
      exercises,
      goals,
      customExercises,
      settings,
      theme,
      weightKg,
      calorieOptions,
      selectedMonth,
      focusDate,
      todayTotals,
      selectedDateTotals,
      monthlyTotals,
      todayCalories,
      monthlyCalories,
      streak,
      streakStatus,
      weeklyActivity,
      todayKey,
      refreshStreak,
      toast,
      confirmState,
      showToast,
      confirm,
      resolveConfirm,
      addExerciseRecord,
      updateExerciseRecord,
      deleteExerciseRecord,
      addGoalRecord,
      updateGoalRecord,
      deleteGoalRecord,
      addCustomExerciseRecord,
      deleteCustomExerciseRecord,
      toggleTheme,
      saveUserSettings,
      setSelectedMonth: setSelectedMonthSafe,
      changeSelectedMonth,
      setFocusDate,
      restoreData,
      resetAllData,
    }),
    [
      exercises,
      goals,
      customExercises,
      settings,
      theme,
      weightKg,
      calorieOptions,
      selectedMonth,
      focusDate,
      todayTotals,
      selectedDateTotals,
      monthlyTotals,
      todayCalories,
      monthlyCalories,
      streak,
      streakStatus,
      weeklyActivity,
      todayKey,
      refreshStreak,
      toast,
      confirmState,
      showToast,
      confirm,
      resolveConfirm,
      addExerciseRecord,
      updateExerciseRecord,
      deleteExerciseRecord,
      addGoalRecord,
      updateGoalRecord,
      deleteGoalRecord,
      addCustomExerciseRecord,
      deleteCustomExerciseRecord,
      toggleTheme,
      saveUserSettings,
      setSelectedMonthSafe,
      changeSelectedMonth,
      restoreData,
      resetAllData,
    ]
  );

  return <FitnessContext.Provider value={value}>{children}</FitnessContext.Provider>;
}

export function useFitness() {
  const context = useContext(FitnessContext);
  if (!context) throw new Error('useFitness must be used inside FitnessProvider');
  return context;
}

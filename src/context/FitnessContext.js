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

const FitnessContext = createContext(null);

function currentMonthParts() {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

export function FitnessProvider({ children }) {
  // Lazy initializers read persisted LocalStorage exactly once on startup.
  // No key is ever overwritten or cleared during initialization.
  const [exercises, setExercises] = useState(() => getExercises());
  const [goals, setGoals] = useState(() => getGoals());
  const [customExercises, setCustomExercises] = useState(() => getCustomExercises());
  const [settings, setSettings] = useState(() => getSettings());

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

  // ---------- Exercise CRUD ----------
  const addExerciseRecord = useCallback(
    (record) => {
      const created = addExercise(record);
      setExercises(getExercises());
      showToast(`Saved ${created.name} (${created.value} ${created.unit})`);
      return created;
    },
    [showToast]
  );

  const updateExerciseRecord = useCallback(
    (id, updates) => {
      const updated = updateExercise(id, updates);
      setExercises(getExercises());
      showToast(`Updated ${updated.name}`);
      return updated;
    },
    [showToast]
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
      showToast('Exercise record deleted');
    },
    [confirm, showToast]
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
      showToast('Backup restored successfully');
    },
    [showToast]
  );

  const resetAllData = useCallback(() => {
    clearAllData();
    setExercises(getExercises());
    setGoals(getGoals());
    setCustomExercises(getCustomExercises());
    showToast('All fitness data cleared');
  }, [showToast]);

  // Derived dashboard / tracker values recalculate automatically on every change.
  const todayTotals = useMemo(
    () => calculateDailyTotals(exercises, getTodayString()),
    [exercises]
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
    () => calculateDailyCalories(exercises, getTodayString(), calorieOptions),
    [exercises, calorieOptions]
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

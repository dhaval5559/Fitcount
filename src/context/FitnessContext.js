import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  addCustomExercise,
  clearAllData,
  deleteCustomExercise,
  getCustomExercises,
  getSettings,
  saveCustomExercises,
  saveSettings,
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
  getLocalDate,
  getStreakData,
  getStreakStatus,
  getWeeklyActivity,
  recalculateStreakFromExercises,
  saveStreakData,
} from '../utils/streak';
import {
  createWorkouts,
  deleteGoal,
  deleteWorkout,
  fetchGoals,
  fetchWorkouts,
  getAuthStatus,
  replaceGoals,
  replaceWorkouts,
  signIn as apiSignIn,
  signOut as apiSignOut,
  updateGoal,
  updateWorkout,
} from '../utils/api';
import { getMigrationMarker, isMigrationPending, migrateLocalData } from '../utils/migration';

const FitnessContext = createContext(null);

function currentMonthParts() {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

// Recalculate streaks authoritatively from the current API-backed exercise list.
// Local date rules and longestStreak preservation stay in src/utils/streak.js.
function computeStreakFromExercises(exercises) {
  return recalculateStreakFromExercises(exercises);
}

export function FitnessProvider({ children }) {
  // Workouts and goals are loaded from /api/workouts and /api/goals.
  // Custom exercises and preferences remain LocalStorage-backed.
  const [exercises, setExercises] = useState([]);
  const [goals, setGoals] = useState([]);
  const exercisesRef = useRef([]);
  const goalsRef = useRef([]);
  const [customExercises, setCustomExercises] = useState(() => getCustomExercises());
  const [settings, setSettings] = useState(() => getSettings());
  const [streak, setStreak] = useState(() => getStreakData());
  const [todayKey, setTodayKey] = useState(() => getLocalDate());

  const [authState, setAuthState] = useState({
    configured: true,
    authenticated: false,
    loading: true,
  });
  const [dataState, setDataState] = useState({ loading: true, error: null });
  const [saving, setSaving] = useState(false);
  const [migration, setMigration] = useState({
    offer: false,
    running: false,
    error: null,
    result: null,
    dismissed: false,
  });

  const [selectedMonth, setSelectedMonth] = useState(() => currentMonthParts());
  const [focusDate, setFocusDate] = useState(() => getTodayString());
  const [toast, setToast] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  const theme = settings.theme === 'light' ? 'light' : 'dark';
  const weightKg = Number(settings.weightKg) || 70;
  const calorieOptions = useMemo(
    () => ({ weightKg, customExercises }),
    [weightKg, customExercises]
  );
  const loading = authState.loading || dataState.loading;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'dark' ? '#10131A' : '#F4F7FB');
  }, [theme]);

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

  const handleApiError = useCallback(
    (error, fallback = 'Something went wrong. Please try again.') => {
      if (error?.status === 401) {
        setAuthState((current) => ({ ...current, authenticated: false, loading: false }));
      } else {
        showToast(error?.message || fallback, 'error');
      }
      return error;
    },
    [showToast]
  );

  const updateExercises = useCallback((next) => {
    const safe = Array.isArray(next) ? next : [];
    exercisesRef.current = safe;
    setExercises(safe);
    setStreak(computeStreakFromExercises(safe));
  }, []);

  const updateGoals = useCallback((next) => {
    const safe = Array.isArray(next) ? next : [];
    goalsRef.current = safe;
    setGoals(safe);
  }, []);

  // Initial unlock check, followed by loading workouts and goals.
  const loadData = useCallback(async () => {
    setDataState({ loading: true, error: null });
    try {
      const [workoutData, goalData] = await Promise.all([fetchWorkouts(), fetchGoals()]);
      const nextExercises = Array.isArray(workoutData.workouts) ? workoutData.workouts : [];
      const nextGoals = Array.isArray(goalData.goals) ? goalData.goals : [];
      exercisesRef.current = nextExercises;
      goalsRef.current = nextGoals;
      setExercises(nextExercises);
      setGoals(nextGoals);
      setStreak(computeStreakFromExercises(nextExercises));
      setDataState({ loading: false, error: null });
      setMigration((current) => ({
        ...current,
        offer: !current.dismissed && !getMigrationMarker() && isMigrationPending(),
        running: false,
        error: null,
      }));
      return true;
    } catch (error) {
      if (error?.status === 401) {
        setAuthState((current) => ({ ...current, authenticated: false, loading: false }));
        setDataState({ loading: false, error: null });
      } else {
        setDataState({ loading: false, error: error?.message || 'Could not load your data.' });
      }
      return false;
    }
  }, []);

  // First-load owner check. `retry` reuses this so the "Not configured" and
  // error banners can recover when Vercel environment variables are added or a
  // transient API failure clears.
  const checkAuth = useCallback(async () => {
    setAuthState((current) => ({ ...current, loading: true }));
    setDataState({ loading: true, error: null });
    try {
      const status = await getAuthStatus();
      setAuthState({
        configured: status.configured !== false,
        authenticated: Boolean(status.authenticated),
        loading: false,
      });
      if (status.configured !== false && status.authenticated) {
        await loadData();
      } else {
        setDataState({ loading: false, error: null });
      }
      return true;
    } catch (error) {
      if (error?.data?.configured === false) {
        setAuthState({ configured: false, authenticated: false, loading: false });
        setDataState({ loading: false, error: null });
      } else {
        setAuthState((current) => ({
          ...current,
          authenticated: false,
          loading: false,
        }));
        setDataState({
          loading: false,
          error: error?.message || 'Could not reach the server. Please try again.',
        });
      }
      return false;
    }
  }, [loadData]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const refreshStreak = useCallback(() => {
    const next = computeStreakFromExercises(exercisesRef.current);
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

  const runSave = useCallback(
    async (operation, fallbackError) => {
      setSaving(true);
      try {
        return await operation();
      } catch (error) {
        handleApiError(error, fallbackError);
        throw error;
      } finally {
        setSaving(false);
      }
    },
    [handleApiError]
  );

  // ---------- Exercise CRUD (Neon API) ----------
  const addExerciseRecord = useCallback(
    async (record) => {
      const data = await runSave(
        () => createWorkouts([record]),
        'Could not save workout. Please try again.'
      );
      const created = data.workouts?.[0];
      if (!created) throw new Error('Workout was not saved. Please try again.');
      updateExercises([...exercisesRef.current, created]);
      showToast(`Saved ${created.name} (${created.value} ${created.unit})`);
      return created;
    },
    [runSave, showToast, updateExercises]
  );

  const updateExerciseRecord = useCallback(
    async (id, updates) => {
      const data = await runSave(
        () => updateWorkout(id, updates),
        'Could not update workout. Please try again.'
      );
      const updated = data.workout;
      if (!updated) throw new Error('Workout was not updated. Please try again.');
      updateExercises(exercisesRef.current.map((item) => (item.id === id ? updated : item)));
      showToast(`Updated ${updated.name}`);
      return updated;
    },
    [runSave, showToast, updateExercises]
  );

  const deleteExerciseRecord = useCallback(
    async (id) => {
      const record = exercisesRef.current.find((item) => item.id === id);
      if (!record) return;
      const ok = await confirm({
        title: 'Delete exercise?',
        message: `Delete ${record.name} (${record.value} ${record.unit}) on ${record.date}? This cannot be undone.`,
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!ok) return;
      try {
        await runSave(() => deleteWorkout(id), 'Could not delete workout. Please try again.');
        updateExercises(exercisesRef.current.filter((item) => item.id !== id));
        showToast('Exercise record deleted');
      } catch {
        // Error toast and saving state handled by runSave.
      }
    },
    [confirm, runSave, showToast, updateExercises]
  );

  // ---------- Goal CRUD (Neon API) ----------
  const addGoalRecord = useCallback(
    async (goal) => {
      const data = await runSave(() => createGoals([goal]), 'Could not save goal. Please try again.');
      const created = data.goals?.[0];
      if (!created) throw new Error('Goal was not saved. Please try again.');
      updateGoals([...goalsRef.current, created]);
      showToast('Goal saved');
      return created;
    },
    [runSave, showToast, updateGoals]
  );

  const updateGoalRecord = useCallback(
    async (id, updates) => {
      const data = await runSave(
        () => updateGoal(id, updates),
        'Could not update goal. Please try again.'
      );
      const updated = data.goal;
      if (!updated) throw new Error('Goal was not updated. Please try again.');
      updateGoals(goalsRef.current.map((item) => (item.id === id ? updated : item)));
      showToast('Goal updated');
      return updated;
    },
    [runSave, showToast, updateGoals]
  );

  const deleteGoalRecord = useCallback(
    async (id) => {
      const goal = goalsRef.current.find((item) => item.id === id);
      if (!goal) return;
      const ok = await confirm({
        title: 'Delete goal?',
        message: `Delete your ${goal.period} goal for ${goal.name}? Your exercise records will not be affected.`,
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!ok) return;
      try {
        await runSave(() => deleteGoal(id), 'Could not delete goal. Please try again.');
        updateGoals(goalsRef.current.filter((item) => item.id !== id));
        showToast('Goal deleted');
      } catch {
        // Error toast and saving state handled by runSave.
      }
    },
    [confirm, runSave, showToast, updateGoals]
  );

  // ---------- Custom Exercises & Settings (LocalStorage) ----------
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

  // ---------- Owner session ----------
  const signIn = useCallback(
    async (accessKey) => {
      await apiSignIn(accessKey);
      setAuthState({ configured: true, authenticated: true, loading: false });
      await loadData();
    },
    [loadData]
  );

  const signOut = useCallback(async () => {
    try {
      await apiSignOut();
    } catch {
      // Clear local view even if the cookie could not be revoked.
    }
    exercisesRef.current = [];
    goalsRef.current = [];
    setExercises([]);
    setGoals([]);
    setAuthState((current) => ({ ...current, authenticated: false }));
    setDataState({ loading: false, error: null });
    showToast('Signed out of your private FitCount');
  }, [showToast]);

  // ---------- One-time LocalStorage migration ----------
  const runMigration = useCallback(async () => {
    setMigration((current) => ({ ...current, running: true, error: null }));
    try {
      const result = await migrateLocalData();
      await loadData();
      setMigration({
        offer: false,
        running: false,
        error: null,
        result: { exercises: result.exercises, goals: result.goals },
        dismissed: false,
      });
      showToast(
        `Migrated ${result.exercises} workouts and ${result.goals} goals. Local backup retained.`
      );
    } catch (error) {
      const message = handleApiError(error, 'Migration failed. Please retry.');
      setMigration((current) => ({
        ...current,
        running: false,
        error: message?.message || 'Migration failed. Please retry.',
      }));
    }
  }, [handleApiError, loadData, showToast]);

  const dismissMigration = useCallback(() => {
    setMigration((current) => ({ ...current, offer: false, dismissed: true }));
  }, []);

  // ---------- Backup restore & reset (atomic API replace) ----------
  const restoreData = useCallback(
    async (validated) => {
      try {
        await runSave(async () => {
          const [workoutData, goalData] = await Promise.all([
            replaceWorkouts(validated.exercises),
            replaceGoals(validated.goals),
          ]);
          saveCustomExercises(validated.customExercises);
          if (validated.settings && typeof validated.settings === 'object') {
            saveSettings(validated.settings);
          }
          if (validated.streak) saveStreakData(validated.streak);
          const nextExercises = workoutData.workouts || [];
          const nextGoals = goalData.goals || [];
          exercisesRef.current = nextExercises;
          goalsRef.current = nextGoals;
          setExercises(nextExercises);
          setGoals(nextGoals);
          setCustomExercises(getCustomExercises());
          setSettings(getSettings());
          setStreak(computeStreakFromExercises(nextExercises));
        }, 'Could not restore backup. Please try again.');
        showToast('Backup restored successfully');
      } catch {
        // Error handled by runSave.
      }
    },
    [runSave, showToast]
  );

  const resetAllData = useCallback(async () => {
    try {
      await runSave(async () => {
        const [workoutData, goalData] = await Promise.all([
          replaceWorkouts([]),
          replaceGoals([]),
        ]);
        clearAllData(); // clears legacy LocalStorage keys, preserves theme/weight
        exercisesRef.current = [];
        goalsRef.current = [];
        setExercises([]);
        setGoals([]);
        setCustomExercises(getCustomExercises());
        setStreak(computeStreakFromExercises(workoutData.workouts || []));
        return goalData;
      }, 'Could not clear data. Please try again.');
      showToast('All fitness data cleared');
    } catch {
      // Error handled by runSave.
    }
  }, [runSave, showToast]);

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
      loading,
      saving,
      authState,
      dataState,
      migration,
      refreshStreak,
      retry: checkAuth,
      signIn,
      signOut,
      runMigration,
      dismissMigration,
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
      loading,
      saving,
      authState,
      dataState,
      migration,
      refreshStreak,
      checkAuth,
      signIn,
      signOut,
      runMigration,
      dismissMigration,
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

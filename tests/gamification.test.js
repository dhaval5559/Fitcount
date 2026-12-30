// 15 end-to-end scenarios for FitCount gamification, analytics and full backups.
// Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map();
globalThis.window = {
  localStorage: {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => memory.set(key, String(value)),
    removeItem: (key) => memory.delete(key),
    clear: () => memory.clear(),
  },
};

const storage = await import('../src/services/storageService.js');
const {
  syncAchievements,
  computeMedalMetrics,
  getMedalProgress,
  getPersonalRecordDefinitions,
  createEmptyAchievements,
} = await import('../src/utils/achievementEngine.js');
const { MEDALS } = await import('../src/data/medals.js');
const { getLevelInfo, sumXp } = await import('../src/utils/xpEngine.js');
const {
  getCategoryAnalytics,
  getHeatmapWeeks,
  getSmartInsights,
  getMonthlySummary,
  getDailyEntryCounts,
} = await import('../src/utils/analyticsEngine.js');
const { getMuscleMapping } = await import('../src/data/exerciseMapping.js');
const { getLocalDate, shiftLocalDate } = await import('../src/utils/dateUtils.js');
const { getStreakData } = await import('../src/utils/streak.js');

function reset() {
  memory.clear();
}

function addExercise(fields) {
  return storage.addExercise({
    name: 'Normal Push-ups',
    category: 'Push-ups',
    unit: 'Reps',
    value: 20,
    ...fields,
  });
}

function sync(options = {}) {
  const now = options.now || new Date(`${getLocalDate()}T12:00:00`);
  return syncAchievements({
    exercises: storage.getExercises(),
    goals: storage.getGoals(),
    streak: getStreakData({ now }),
    calorieOptions: { weightKg: storage.getSettings().weightKg || 70 },
    previous: options.previous ?? storage.getAchievements(),
    now,
  });
}

function persist(result) {
  return storage.saveAchievements(result.state);
}

// 1. New user: zero medals, XP, records, streak and neutral empty insights.
test('1. New user has no medals, XP, records or streak and gets an empty-state insight', () => {
  reset();
  const result = sync();
  assert.equal(result.newlyUnlocked.length, 0);
  assert.equal(result.totalXp, 0);
  assert.deepEqual(result.state.medals, {});
  assert.deepEqual(result.state.records, {});
  assert.equal(result.level.level, 1);
  assert.equal(getStreakData().currentStreak, 0);
  assert.equal(getMedalProgress(result.state, computeMedalMetrics([], null)).length, MEDALS.length);
  const insights = getSmartInsights({ exercises: [], goals: [], medalsState: result.state });
  assert.equal(insights.length, 1);
  assert.match(insights[0], /Log your first workout/);
  const backup = storage.createFullBackup();
  assert.equal(backup.version, 2);
  assert.ok(backup.achievements);
});

// 2. First logged workout unlocks First Step (and a first personal record) with unique XP.
test('2. First Step medal and first personal record unlock on the first workout', () => {
  reset();
  const today = getLocalDate();
  const record = addExercise({ date: today, value: 20 });
  const result = sync();
  const unlockIds = result.newlyUnlocked.map((m) => m.id);
  assert.ok(unlockIds.includes('first-step'));
  assert.ok(unlockIds.includes('record-breaker'));
  assert.equal(result.state.medals['first-step'].unlockedAt, today);

  const ids = result.state.xp.entries.map((entry) => entry.id);
  assert.ok(ids.includes(`workout:${record.id}`));
  assert.ok(ids.includes('medal:first-step'));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(result.totalXp, sumXp(result.state.xp.entries));
  assert.equal(result.level.totalXp, result.totalXp);
});

// 3. Streak medals follow consecutive local calendar days (and never use UTC).
test('3. Consecutive local days unlock the 3-day and 7-day streak medals', () => {
  reset();
  const today = getLocalDate();
  for (let offset = -6; offset <= 0; offset += 1) {
    addExercise({ date: shiftLocalDate(today, offset), value: 10 });
  }
  persist(sync());
  const state = storage.getAchievements();
  assert.ok(state.medals['consistent-start']);
  assert.ok(state.medals['week-warrior']);
  assert.equal(computeMedalMetrics(storage.getExercises(), getStreakData()).longestStreak, 7);
  assert.equal(getLevelInfo(sumXp(state.xp.entries)).level, 3);
});

// 4. Several medals unlock together on one save, each exactly once.
test('4. Simultaneous medals are all returned in one sync and granted once', () => {
  reset();
  const today = getLocalDate();
  // 3 consecutive active days + 50 push-ups + 5 distinct exercise types + 4 categories.
  addExercise({ name: 'Normal Push-ups', date: shiftLocalDate(today, -2), value: 20 });
  addExercise({ name: 'Pull-up', category: 'Pull-ups', date: shiftLocalDate(today, -1), value: 10 });
  addExercise({ name: 'Running', category: 'Cardio', unit: 'KM', date: today, value: 3 });
  addExercise({ name: 'Squat', category: 'Squats', date: today, value: 10 });
  addExercise({ name: 'Plank', category: 'Other Exercises', unit: 'Minutes', date: today, value: 2 });
  addExercise({ name: 'Normal Push-ups', date: today, value: 30 });

  const result = sync();
  const ids = result.newlyUnlocked.map((m) => m.id);
  assert.ok(ids.includes('first-step'));
  assert.ok(ids.includes('consistent-start'));
  assert.ok(ids.includes('pushup-starter'));
  assert.ok(ids.includes('fitness-explorer'));
  assert.ok(ids.includes('all-rounder'));
  assert.equal(new Set(ids).size, ids.length);
  for (const medal of result.newlyUnlocked) {
    assert.ok(result.state.xp.entries.some((entry) => entry.id === `medal:${medal.id}`));
  }
  const again = sync({ previous: result.state });
  assert.equal(again.newlyUnlocked.length, 0);
  assert.equal(again.state.xp.entries.length, result.state.xp.entries.length);
});

// 5. XP rewards are deduplicated by unique ID across repeated syncs and goal completions.
test('5. Repeated syncs never duplicate XP for workouts, goals or medals', () => {
  reset();
  const today = getLocalDate();
  addExercise({ date: today, value: 40 });
  storage.addGoal({
    type: 'category',
    name: 'Push-ups',
    category: 'Push-ups',
    unit: 'Reps',
    target: 30,
    period: 'daily',
    startDate: today,
  });
  storage.addGoal({
    type: 'category',
    name: 'Push-ups',
    category: 'Push-ups',
    unit: 'Reps',
    target: 30,
    period: 'monthly',
    startDate: shiftLocalDate(today, -10),
  });

  let state = persist(sync());
  const firstCount = state.xp.entries.length;
  const firstTotal = sumXp(state.xp.entries);
  for (let i = 0; i < 4; i += 1) {
    state = persist(sync({ previous: state }));
  }
  assert.equal(state.xp.entries.length, firstCount);
  assert.equal(sumXp(state.xp.entries), firstTotal);
  const ids = state.xp.entries.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.filter((id) => id.startsWith('dailyGoal:')).length, 1);
  assert.equal(ids.filter((id) => id.startsWith('monthlyGoal:')).length, 1);
  assert.ok(state.medals['goal-crusher']);
  assert.ok(state.medals['monthly-mission']);
});

// 6. Personal records compare only compatible units and report previous/current/improvement/date.
test('6. PR detection tracks current, previous, improvement and date without mixing units', () => {
  reset();
  const today = getLocalDate();
  const earlier = shiftLocalDate(today, -3);
  addExercise({ name: 'Normal Push-ups', category: 'Push-ups', unit: 'Reps', value: 20, date: earlier });
  let state = persist(sync({ previous: createEmptyAchievements(), now: new Date(`${earlier}T12:00:00`) }));
  assert.equal(state.records['reps:Normal Push-ups__Reps'].current, 20);
  assert.equal(state.records['reps:Normal Push-ups__Reps'].isNew, true);

  addExercise({ name: 'Normal Push-ups', category: 'Push-ups', unit: 'Reps', value: 35, date: today });
  addExercise({ name: 'Running', category: 'Cardio', unit: 'KM', value: 4, date: today });
  const result = sync({ previous: state });
  const pr = result.state.records['reps:Normal Push-ups__Reps'];
  assert.equal(pr.current, 35);
  assert.equal(pr.previous, 20);
  assert.equal(pr.improvement, 15);
  assert.equal(pr.dateAchieved, today);
  assert.equal(pr.isNew, true);
  assert.ok(result.state.records['distance:Running__KM']);
  assert.equal(result.state.records['distance:Running__KM'].unit, 'KM');
  const defs = getPersonalRecordDefinitions(storage.getExercises(), getStreakData());
  assert.ok(defs.every((item) => !item.unit || ['Reps', 'KM', 'days', 'entries'].includes(item.unit)));
});

// 7. Editing/deleting records keeps earned medals and XP while recalculating live PR values.
test('7. Edit and delete keep earned medals/XP but refresh current PR values', () => {
  reset();
  const today = getLocalDate();
  const first = addExercise({ date: today, value: 25 });
  const state = persist(sync());
  const earnedMedals = Object.keys(state.medals);
  const earnedXpIds = state.xp.entries.map((entry) => entry.id);

  storage.updateExercise(first.id, { value: 10 });
  const afterEdit = sync({ previous: state });
  assert.deepEqual(Object.keys(afterEdit.state.medals), earnedMedals);
  assert.deepEqual(afterEdit.state.xp.entries.map((e) => e.id), earnedXpIds);
  assert.equal(afterEdit.state.records['reps:Normal Push-ups__Reps'].current, 10);
  assert.equal(afterEdit.state.records['reps:Normal Push-ups__Reps'].improvement, 25);
  assert.equal(afterEdit.state.records['reps:Normal Push-ups__Reps'].isNew, false);

  storage.deleteExercise(first.id);
  persist(afterEdit.state);
  const afterDelete = sync({ previous: afterEdit.state });
  assert.deepEqual(Object.keys(afterDelete.state.medals), earnedMedals);
  assert.equal(afterDelete.state.xp.entries.length, earnedXpIds.length);
  assert.equal(afterDelete.state.records['reps:Normal Push-ups__Reps'].current, 0);
});

// 8. Unmapped custom exercises fall back to "Other" and can be mapped via settings.
test('8. Unmapped custom exercises never break analytics and custom mappings apply', () => {
  reset();
  const today = getLocalDate();
  addExercise({ name: 'Kettlebell Swing', category: 'Other Exercises', unit: 'Reps', value: 12, date: today });
  const before = getCategoryAnalytics(storage.getExercises(), 'all');
  assert.equal(before.muscleActivity.unmappedExercises[0], 'Kettlebell Swing');
  assert.equal(before.muscleActivity.groups.find((g) => g.id === 'other').entries, 1);
  assert.deepEqual(getMuscleMapping('Kettlebell Swing', 'Other Exercises', {}).muscles, ['other']);

  storage.saveMuscleMapping('Kettlebell Swing', ['glutes', 'core']);
  const after = getCategoryAnalytics(storage.getExercises(), 'all', {
    customMappings: storage.getMuscleMappings(),
  });
  assert.equal(after.muscleActivity.groups.find((g) => g.id === 'glutes').entries, 1);
  assert.equal(after.muscleActivity.groups.find((g) => g.id === 'core').entries, 1);
  assert.equal(after.muscleActivity.groups.find((g) => g.id === 'other').entries, 0);
  assert.equal(after.muscleActivity.unmappedExercises.length, 0);
  assert.equal(storage.createFullBackup().settings.muscleMappings['Kettlebell Swing'].length, 2);
});

// 9. Range-scoped category & muscle analytics stay neutral and descriptive only.
test('9. 7d/30d/all ranges scope category and muscle activity with neutral language', () => {
  reset();
  const today = getLocalDate();
  addExercise({ name: 'Normal Push-ups', date: shiftLocalDate(today, -40), value: 10 });
  addExercise({ name: 'Normal Push-ups', date: shiftLocalDate(today, -10), value: 20 });
  addExercise({ name: 'Squat', category: 'Squats', date: today, value: 15 });

  const week = getCategoryAnalytics(storage.getExercises(), '7d');
  const month = getCategoryAnalytics(storage.getExercises(), '30d');
  const all = getCategoryAnalytics(storage.getExercises(), 'all');
  assert.equal(week.totalRecords, 1);
  assert.equal(month.totalRecords, 2);
  assert.equal(all.totalRecords, 3);
  assert.equal(all.mostLoggedCategory.category, 'Push-ups');
  assert.equal(all.muscleActivity.groups.find((g) => g.id === 'chest').entries, 2);
  assert.ok(!/strong|muscular|healthy|fitness level/i.test(all.mostLoggedCategory.label));
});

// 10. Heatmap uses Monday-first local-date weeks and counts saved entries per day.
test('10. Year heatmap is Monday-first and counts entries on local calendar dates', () => {
  reset();
  const today = getLocalDate();
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  addExercise({ date: today, value: 10 });
  addExercise({ date: today, value: 5 });
  const counts = getDailyEntryCounts(storage.getExercises());
  assert.equal(counts[today], 2);
  const { weeks } = getHeatmapWeeks({ year, month, dailyCounts: counts, today });
  const flat = weeks.flatMap((week) => week.days);
  assert.ok(weeks.length >= 52 && weeks.length <= 53);
  assert.equal(new Date(`${flat[0].date}T12:00:00`).getDay(), 1); // Monday-first rows
  assert.ok(flat.some((day) => day.date === `${year}-01-01`));
  assert.equal(flat.find((day) => day.date === today).count, 2);
  const selected = flat.find((day) => day.date === today);
  assert.equal(selected.isFuture, false);
});

// 11. Smart insights and heatmap/statistics handle month & year boundaries cleanly.
test('11. Smart insights describe logged activity and handle month/year boundaries', () => {
  reset();
  const now = new Date(2026, 0, 2, 12, 0, 0);
  const dec31 = '2025-12-31';
  const jan1 = '2026-01-01';
  addExercise({ name: 'Normal Push-ups', date: dec31, value: 20 });
  addExercise({ name: 'Running', category: 'Cardio', unit: 'KM', date: jan1, value: 2 });
  const state = persist(sync({ now }));
  const insights = getSmartInsights({
    exercises: storage.getExercises(),
    goals: [],
    medalsState: state,
    today: getLocalDate({ now }),
    selectedMonth: { year: 2026, month: 1 },
  });
  assert.ok(insights.length > 0);
  assert.ok(insights.some((line) => line.includes('recorded workouts on 2 days this week')));
  assert.ok(!/strong|strength|healthy|physique/i.test(insights.join(' ')));
});

// 12. Monthly summary isolates XP, medals and PRs by calendar month across a year boundary.
test('12. Monthly summary attributes XP, medals and records to the correct month', () => {
  reset();
  addExercise({ name: 'Normal Push-ups', date: '2025-12-31', value: 20 });
  const dec = sync({ now: new Date(2025, 11, 31, 12, 0, 0) });
  persist(dec);
  addExercise({ name: 'Normal Push-ups', date: '2026-01-01', value: 30 });
  const jan = sync({ previous: dec.state, now: new Date(2026, 0, 1, 12, 0, 0) });
  persist(jan);

  const decSummary = getMonthlySummary({
    exercises: storage.getExercises(),
    goals: [],
    medalsState: jan.state,
    xpEntries: jan.state.xp.entries,
    recordsState: jan.state.records,
    year: 2025,
    month: 12,
  });
  const janSummary = getMonthlySummary({
    exercises: storage.getExercises(),
    goals: [],
    medalsState: jan.state,
    xpEntries: jan.state.xp.entries,
    recordsState: jan.state.records,
    year: 2026,
    month: 1,
  });
  assert.equal(decSummary.activeDays, 1);
  assert.equal(decSummary.totalEntries, 1);
  assert.equal(janSummary.activeDays, 1);
  assert.equal(janSummary.totalEntries, 1);
  assert.ok(decSummary.medalsUnlocked.some((m) => m.id === 'first-step'));
  assert.ok(decSummary.xpEarned > 0 && janSummary.xpEarned > 0);
  assert.equal(decSummary.xpEarned + janSummary.xpEarned, sumXp(jan.state.xp.entries));
});

// 13. Full backup v2 round-trip preserves medals, XP, records, settings and mappings; v1 stays compatible.
test('13. Backup v2 round-trip and v1 compatibility restore all data safely', () => {
  reset();
  const today = getLocalDate();
  addExercise({ date: today, value: 30 });
  storage.saveSettings({ soundMuted: true, theme: 'light' });
  storage.saveMuscleMapping('Kettlebell Swing', ['core']);
  persist(sync());

  const backup = storage.createFullBackup();
  assert.equal(backup.version, 2);
  assert.equal(backup.settings.soundMuted, true);
  assert.equal(backup.settings.theme, 'light');
  assert.ok(backup.achievements.medals['first-step']);
  const validated = storage.validateFullBackup(backup);
  reset();
  const restored = storage.restoreFullBackup(validated);
  assert.equal(restored.exercises.length, 1);
  assert.equal(restored.settings.soundMuted, true);
  assert.equal(restored.settings.theme, 'light');
  assert.equal(restored.settings.muscleMappings['Kettlebell Swing'][0], 'core');
  assert.ok(restored.achievements.medals['first-step']);
  assert.equal(sumXp(restored.achievements.xp.entries), sumXp(backup.achievements.xp.entries));

  // v1 backup (no version / no achievements) still restores and recomputes achievements.
  const v1 = { ...backup, version: 1 };
  delete v1.achievements;
  const validatedV1 = storage.validateFullBackup(v1);
  assert.equal(validatedV1.version, 1);
  const restoredV1 = storage.restoreFullBackup(validatedV1);
  assert.ok(restoredV1.achievements.medals['first-step']);
  assert.ok(restoredV1.achievements.xp.entries.some((e) => e.type === 'workout'));
});

// 14. Simulated reload reads LocalStorage without losing or duplicating achievements.
test('14. Achievements, settings and XP survive simulated reload with no duplicates', () => {
  reset();
  const today = getLocalDate();
  addExercise({ date: today, value: 25 });
  persist(sync());
  storage.saveSettings({ soundMuted: true });
  storage.saveMuscleMapping('Kettlebell Swing', ['legs']);

  // Simulate page reload: only keys in LocalStorage are available.
  const snapshot = new Map(memory);
  memory.clear();
  for (const [key, value] of snapshot) memory.set(key, value);

  const reloadedState = storage.getAchievements();
  const resynced = sync({ previous: reloadedState });
  assert.ok(reloadedState.medals['first-step']);
  assert.equal(resynced.newlyUnlocked.length, 0);
  assert.equal(resynced.state.xp.entries.length, reloadedState.xp.entries.length);
  assert.equal(storage.getSettings().soundMuted, true);
  assert.equal(storage.getMuscleMappings()['Kettlebell Swing'][0], 'legs');
});

// 15. Reset clears achievements while keeping theme/sound; local backup recovery is non-destructive.
test('15. Full reset clears achievements but preserves preferences; recovery never overwrites data', () => {
  reset();
  const today = getLocalDate();
  addExercise({ date: today, value: 20 });
  persist(sync());
  storage.saveSettings({ theme: 'light', soundMuted: true });

  const cleared = storage.clearAllFull();
  assert.equal(cleared.exercises.length, 0);
  assert.deepEqual(cleared.achievements.medals, {});
  assert.equal(cleared.achievements.xp.entries.length, 0);
  assert.equal(cleared.settings.theme, 'light');
  assert.equal(cleared.settings.soundMuted, true);

  // A local migration backup must only fill empty keys.
  storage.saveSettings({ theme: 'dark', soundMuted: false });
  memory.set(
    'fitcount_migration_backup',
    JSON.stringify({
      exercises: [{ id: 'old-1', name: 'Normal Push-ups', category: 'Push-ups', unit: 'Reps', value: 15, date: today }],
      goals: [],
      customExercises: [],
      settings: { theme: 'light', weightKg: 88 },
      streak: null,
    })
  );
  storage.recoverFromLocalBackup();
  assert.equal(storage.getSettings().theme, 'dark');
  assert.equal(storage.getSettings().soundMuted, false);
  assert.equal(storage.getSettings().weightKg, 70);
  assert.equal(storage.getExercises().length, 1);
  assert.equal(storage.getExercises()[0].value, 15);
});

// Automated tests for FitCount's persistence and calculation utilities.
// Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal browser LocalStorage mock so the real storage module can be tested in Node.
const memory = new Map();
globalThis.window = {
  localStorage: {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => memory.set(key, String(value)),
    removeItem: (key) => memory.delete(key),
    clear: () => memory.clear(),
  },
};

const storage = await import('../src/utils/storage.js');
const calc = await import('../src/utils/calculations.js');

function resetStorage() {
  memory.clear();
}

test('adding 20 Normal + 15 Diamond Push-ups totals 35, and 2.5 KM Running stays separate', () => {
  resetStorage();
  const today = calc.getTodayString();
  storage.addExercise({ name: 'Normal Push-ups', category: 'Push-ups', unit: 'Reps', value: 20, date: today });
  storage.addExercise({ name: 'Diamond Push-ups', category: 'Push-ups', unit: 'Reps', value: 15, date: today });
  storage.addExercise({ name: 'Running', category: 'Cardio', unit: 'KM', value: 2.5, date: today });

  const exercises = storage.getExercises();
  assert.equal(exercises.length, 3);
  assert.ok(exercises.every((item) => typeof item.id === 'string' && item.id));

  const daily = calc.calculateDailyTotals(exercises, today);
  assert.equal(daily.pushups, 35);
  assert.equal(daily.byExercise['Normal Push-ups__Reps'].total, 20);
  assert.equal(daily.byExercise['Diamond Push-ups__Reps'].total, 15);
  assert.equal(daily.running, 2.5);
  // Reps and KM are never added into a single total.
  assert.equal(daily.totalByUnit.Reps, 35);
  assert.equal(daily.totalByUnit.KM, 2.5);
});

test('monthly push-up goal of 100 shows 35% progress and recalculates after edits/deletes', () => {
  resetStorage();
  const today = calc.getTodayString();
  const [year, month] = today.split('-').map(Number);
  const first = storage.addExercise({ name: 'Normal Push-ups', category: 'Push-ups', unit: 'Reps', value: 20, date: today });
  const second = storage.addExercise({ name: 'Diamond Push-ups', category: 'Push-ups', unit: 'Reps', value: 15, date: today });
  storage.addGoal({
    type: 'category',
    name: 'Push-ups',
    category: 'Push-ups',
    unit: 'Reps',
    target: 100,
    period: 'monthly',
    startDate: today,
  });

  const goal = storage.getGoals()[0];
  let progress = calc.calculateGoalProgress(goal, storage.getExercises(), { year, month });
  assert.equal(progress.percent, 35);
  assert.equal(progress.remaining, 65);

  storage.updateExercise(first.id, { value: 25 });
  progress = calc.calculateGoalProgress(goal, storage.getExercises(), { year, month });
  assert.equal(progress.percent, 40);

  storage.deleteExercise(second.id);
  progress = calc.calculateGoalProgress(goal, storage.getExercises(), { year, month });
  assert.equal(progress.percent, 25);
  assert.equal(storage.getExercises().length, 1);
  assert.equal(storage.getExercises()[0].id, first.id);
});

test('records and goals survive simulated reload and previous-month navigation', () => {
  resetStorage();
  const pastDate = '2025-07-14';
  storage.addExercise({ name: 'Normal Push-ups', category: 'Push-ups', unit: 'Reps', value: 40, date: pastDate });
  storage.saveSettings({ theme: 'light' });

  // Simulate a fresh app startup reading from LocalStorage again.
  const reloaded = storage.getExercises();
  assert.equal(reloaded.length, 1);
  assert.equal(reloaded[0].date, pastDate);
  assert.equal(storage.getSettings().theme, 'light');

  const july = calc.calculateMonthlyTotals(reloaded, 2025, 7);
  const august = calc.calculateMonthlyTotals(reloaded, 2025, 8);
  assert.equal(july.pushups ?? july.byCategory['Push-ups'].Reps, 40);
  assert.equal(july.activeDays, 1);
  assert.equal(august.records.length, 0);

  // Returning to July keeps the old record intact.
  assert.equal(calc.calculateMonthlyTotals(storage.getExercises(), 2025, 7).byCategory['Push-ups'].Reps, 40);
});

test('invalid, empty, zero and negative values are rejected', () => {
  resetStorage();
  assert.throws(() => storage.addExercise({ name: 'Normal Push-ups', category: 'Push-ups', unit: 'Reps', value: 0, date: '2026-12-26' }));
  assert.throws(() => storage.addExercise({ name: 'Normal Push-ups', category: 'Push-ups', unit: 'Reps', value: -5, date: '2026-12-26' }));
  assert.throws(() => storage.addExercise({ name: 'Normal Push-ups', category: 'Push-ups', unit: 'Reps', value: '', date: '2026-12-26' }));
  assert.throws(() => storage.addExercise({ name: 'Normal Push-ups', category: 'Push-ups', unit: 'Reps', value: 10, date: 'not-a-date' }));
  assert.equal(storage.getExercises().length, 0);
});

test('backup validation, restore and CSV export work', () => {
  resetStorage();
  const date = '2026-12-26';
  storage.addExercise({ name: 'Running', category: 'Cardio', unit: 'KM', value: 3.2, date, notes: 'Morning run' });
  storage.addGoal({ type: 'exercise', name: 'Running', category: 'Cardio', unit: 'KM', target: 50, period: 'monthly', startDate: date });
  storage.addCustomExercise({ name: 'Handstand Push-ups', category: 'Push-ups', unit: 'Reps' });

  const backup = storage.createBackup();
  assert.equal(backup.app, 'FitCount');
  assert.equal(backup.exercises.length, 1);

  // Corrupt backup is rejected before touching existing data.
  assert.throws(() => storage.validateBackup({ exercises: [{ name: 'Bad', value: -1 }] }));

  resetStorage();
  const validated = storage.validateBackup(JSON.parse(JSON.stringify(backup)));
  const restored = storage.restoreBackup(validated);
  assert.equal(restored.exercises.length, 1);
  assert.equal(restored.goals.length, 1);
  assert.equal(restored.customExercises.length, 1);

  const csv = storage.exercisesToCSV(restored.exercises);
  assert.match(csv, /Date,Exercise,Category,Value,Unit,Notes/);
  assert.match(csv, /2026-12-26,Running,Cardio,3\.2,KM,Morning run/);
});

test('never mixes Reps, KM, Minutes and Seconds in category or distribution totals', () => {
  resetStorage();
  const date = '2026-12-26';
  storage.addExercise({ name: 'Plank', category: 'Other Exercises', unit: 'Seconds', value: 60, date });
  storage.addExercise({ name: 'Burpees', category: 'Other Exercises', unit: 'Reps', value: 20, date });
  storage.addExercise({ name: 'Running', category: 'Cardio', unit: 'KM', value: 2, date });

  const monthly = calc.calculateMonthlyTotals(storage.getExercises(), 2026, 12);
  assert.equal(monthly.byCategory['Other Exercises'].Seconds, 60);
  assert.equal(monthly.byCategory['Other Exercises'].Reps, 20);
  assert.equal(monthly.byCategory['Other Exercises'].KM, undefined);

  const distribution = calc.getDistributionSeries(storage.getExercises(), 2026, 12, []);
  assert.ok(distribution.some((d) => d.name === 'Other Exercises (Seconds)' && d.value === 60));
  assert.ok(distribution.some((d) => d.name === 'Other Exercises (Reps)' && d.value === 20));
});

test('estimated calories use MET, weight and duration across units', () => {
  resetStorage();
  const date = '2026-12-26';
  // 20 Normal Push-ups: 3.8 MET × 70 kg × (20 × 2.5s / 3600) ≈ 3.7 kcal
  const pushups = { name: 'Normal Push-ups', category: 'Push-ups', unit: 'Reps', value: 20, date };
  // 2.5 KM Running at 8.5 km/h: 9.8 MET × 70 kg × (2.5 / 8.5) ≈ 201.8 kcal
  const running = { name: 'Running', category: 'Cardio', unit: 'KM', value: 2.5, date };
  // 30 Minutes Walking: 4.3 MET × 70 kg × 0.5 h = 150.5 kcal
  const walking = { name: 'Walking', category: 'Cardio', unit: 'Minutes', value: 30, date };
  // 60 Seconds Plank: 3.8 MET × 70 kg × (1/60) ≈ 4.4 kcal
  const plank = { name: 'Plank', category: 'Other Exercises', unit: 'Seconds', value: 60, date };

  assert.equal(calc.estimateRecordCalories(pushups, { weightKg: 70 }), 3.7);
  assert.equal(calc.estimateRecordCalories(running, { weightKg: 70 }), 201.8);
  assert.equal(calc.estimateRecordCalories(walking, { weightKg: 70 }), 150.5);
  assert.equal(calc.estimateRecordCalories(plank, { weightKg: 70 }), 4.4);

  // Heavier body weight increases estimated burn proportionally.
  assert.equal(calc.estimateRecordCalories(walking, { weightKg: 100 }), 215);

  storage.addExercise(pushups);
  storage.addExercise(running);
  const daily = calc.calculateDailyCalories(storage.getExercises(), date, { weightKg: 70 });
  assert.equal(daily, 205.5);
  const monthly = calc.calculateMonthlyCalories(storage.getExercises(), 2026, 12, { weightKg: 70 });
  assert.equal(monthly.total, 205.5);
  assert.equal(monthly.activeDays, 1);

  const dailySeries = calc.getDailyCalorieSeries(storage.getExercises(), 2026, 12, { weightKg: 70 });
  assert.equal(dailySeries.length, 31);
  assert.equal(dailySeries[25].value, 205.5);
  const monthlySeries = calc.getMonthlyCalorieSeries(storage.getExercises(), 2026, 12, { weightKg: 70 });
  assert.equal(monthlySeries.at(-1).value, 205.5);
});

test('kcal goals sum estimated burn across units and respect start date and period', () => {
  resetStorage();
  const date = '2026-12-26';
  storage.addExercise({ name: 'Normal Push-ups', category: 'Push-ups', unit: 'Reps', value: 20, date });
  storage.addExercise({ name: 'Running', category: 'Cardio', unit: 'KM', value: 2.5, date });
  storage.addExercise({ name: 'Walking', category: 'Cardio', unit: 'Minutes', value: 30, date });
  storage.addExercise({ name: 'Running', category: 'Cardio', unit: 'KM', value: 1, date: '2026-12-20' });

  storage.addGoal({
    type: 'category',
    name: 'Cardio',
    category: 'Cardio',
    unit: 'kcal',
    target: 500,
    period: 'monthly',
    startDate: '2026-12-01',
  });
  const goal = storage.getGoals()[0];
  // 2.5 KM Running (201.8) + 30 min Walking (150.5) + 1 KM earlier in month (80.7)
  const monthly = calc.calculateGoalProgress(goal, storage.getExercises(), { year: 2026, month: 12, weightKg: 70 });
  assert.equal(monthly.current, 433);
  assert.equal(monthly.percent, 87);
  assert.equal(monthly.remaining, 67);
  assert.equal(monthly.records.length, 3);

  storage.addGoal({
    type: 'category',
    name: 'Cardio',
    category: 'Cardio',
    unit: 'kcal',
    target: 400,
    period: 'daily',
    startDate: '2026-12-01',
  });
  const dailyGoal = storage.getGoals().find((item) => item.period === 'daily');
  const daily = calc.calculateGoalProgress(dailyGoal, storage.getExercises(), {
    date,
    weightKg: 70,
  });
  assert.equal(daily.current, 352.3);
  assert.equal(daily.records.length, 2);
});

test('custom exercise MET and body weight persist in settings and backups', () => {
  resetStorage();
  const date = '2026-12-26';
  storage.saveSettings({ theme: 'light', weightKg: 82 });
  const custom = storage.addCustomExercise({
    name: 'Handstand Push-ups',
    category: 'Push-ups',
    unit: 'Reps',
    met: 8,
  });
  assert.equal(custom.met, 8);
  storage.addExercise({ name: 'Handstand Push-ups', category: 'Push-ups', unit: 'Reps', value: 10, date });

  const kcal = calc.estimateRecordCalories(storage.getExercises()[0], {
    weightKg: storage.getSettings().weightKg,
    customExercises: storage.getCustomExercises(),
  });
  // 8 MET × 82 kg × (10 × 2.7s / 3600) ≈ 4.9 kcal
  assert.equal(kcal, 4.9);

  const backup = storage.createBackup();
  assert.equal(backup.settings.weightKg, 82);
  assert.equal(backup.customExercises[0].met, 8);
  resetStorage();
  const restored = storage.restoreBackup(storage.validateBackup(JSON.parse(JSON.stringify(backup))));
  assert.equal(restored.settings.weightKg, 82);
  assert.equal(restored.customExercises[0].met, 8);
});

test('safe recovery restores missing local keys from the database-era backup without overwriting existing data', () => {
  resetStorage();
  const today = calc.getTodayString();
  const snapshot = {
    exercises: [{ id: 'old-1', name: 'Running', category: 'Cardio', unit: 'KM', value: 2.5, date: today }],
    goals: [{ id: 'goal-1', type: 'exercise', name: 'Running', unit: 'KM', target: 50, period: 'monthly', startDate: today }],
    customExercises: JSON.stringify([
      { id: 'custom-1', name: 'Handstand Push-ups', category: 'Push-ups', unit: 'Reps', met: 8 },
    ]),
  };
  window.localStorage.setItem('fitcount_migration_backup', JSON.stringify(snapshot));

  assert.equal(storage.recoverFromLocalBackup(), true);
  assert.equal(storage.getExercises().length, 1);
  assert.equal(storage.getExercises()[0].id, 'old-1');
  assert.equal(storage.getGoals().length, 1);
  assert.equal(storage.getCustomExercises()[0].name, 'Handstand Push-ups');
  // Backup and marker keys are retained, never deleted.
  assert.ok(window.localStorage.getItem('fitcount_migration_backup'));
  assert.equal(storage.recoverFromLocalBackup(), false);

  // Existing LocalStorage records are never overwritten by the backup.
  window.localStorage.setItem('fitcount_exercises', JSON.stringify([
    { id: 'new-1', name: 'Push-ups', category: 'Push-ups', unit: 'Reps', value: 20, date: today },
  ]));
  assert.equal(storage.recoverFromLocalBackup(), false);
  assert.deepEqual(storage.getExercises().map((item) => item.id), ['new-1']);
});

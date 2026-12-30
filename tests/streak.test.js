// Automated tests for FitCount's Daily Workout Streak System.
// All time-dependent tests use an injectable local clock so consecutive days,
// missed days and midnight rollover are tested without waiting in real time.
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

const storage = await import('../src/utils/storage.js');
const streak = await import('../src/utils/streak.js');

function resetStorage() {
  memory.clear();
  streak.setStreakClock(null);
}

// Local clock helper: never uses UTC date methods.
function clockFor(dateString, hour = 12, minute = 0, second = 0) {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day, hour, minute, second, 0);
}

function logWorkout(dateString, clock) {
  streak.setStreakClock(clock);
  storage.addExercise({
    name: 'Normal Push-ups',
    category: 'Push-ups',
    unit: 'Reps',
    value: 20,
    date: dateString,
  });
  // The context calls checkExpiredStreak with the active clock on every mutation.
  return streak.checkExpiredStreak({ now: clock, exercises: storage.getExercises() });
}

test('1. New user with no workout has a 0-day streak, broken status and empty week', () => {
  resetStorage();
  const now = clockFor('2026-12-28');
  const data = streak.checkExpiredStreak({ now, exercises: [] });

  assert.equal(data.currentStreak, 0);
  assert.equal(data.longestStreak, 0);
  assert.equal(data.lastWorkoutDate, null);
  assert.deepEqual(data.workoutDates, []);
  assert.equal(streak.getStreakStatus(data, { now }).status, 'broken');
  assert.equal(streak.getMotivationalMessage(0), 'Start your workout streak today!');
  assert.deepEqual(
    streak.getWeeklyActivity({ ...data, ...{ now } }).map((item) => item.completed),
    [false, false, false, false, false, false, false]
  );
  assert.equal(memory.get('fitcount_streak') !== null, true);
});

test('2-3. First workout today starts a 1-day streak; multiple same-day workouts stay at 1', () => {
  resetStorage();
  const now = clockFor('2026-12-28');

  let data = logWorkout('2026-12-28', now);
  assert.equal(data.currentStreak, 1);
  assert.equal(data.longestStreak, 1);
  assert.equal(data.lastWorkoutDate, '2026-12-28');
  assert.deepEqual(data.workoutDates, ['2026-12-28']);
  assert.equal(streak.getStreakStatus(data, { now }).status, 'active');
  assert.equal(storage.getExercises().length, 1);

  storage.addExercise({
    name: 'Running',
    category: 'Cardio',
    unit: 'KM',
    value: 2.5,
    date: '2026-12-28',
  });
  data = streak.checkExpiredStreak({ now, exercises: storage.getExercises() });
  assert.equal(data.currentStreak, 1);
  assert.deepEqual(data.workoutDates, ['2026-12-28']);
  assert.equal(storage.getExercises().length, 2);
});

test('4-7. Consecutive days increase streak, a missed day resets current but keeps longest', () => {
  resetStorage();
  const days = ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28'];
  let data;
  for (const day of days) {
    data = logWorkout(day, clockFor(day));
    assert.equal(data.currentStreak, days.indexOf(day) + 1);
    assert.equal(data.longestStreak, days.indexOf(day) + 1);
  }
  assert.deepEqual(data.workoutDates, days);

  // 2026-12-29 and 2026-12-30 are missed; on 2026-12-31 the streak is broken.
  const afterMiss = clockFor('2026-12-31');
  streak.setStreakClock(afterMiss);
  data = streak.checkExpiredStreak({ now: afterMiss, exercises: storage.getExercises() });
  assert.equal(data.currentStreak, 0);
  assert.equal(data.longestStreak, 5);
  assert.equal(data.lastWorkoutDate, '2026-12-28');
  assert.equal(streak.getStreakStatus(data, { now: afterMiss }).status, 'broken');

  // Next qualifying workout starts a new 1-day streak without lowering longest.
  data = logWorkout('2026-12-31', afterMiss);
  assert.equal(data.currentStreak, 1);
  assert.equal(data.longestStreak, 5);
  assert.equal(data.workoutDates.length, 6);
});

test('8-9. Streak survives page refresh and browser restart via fitcount_streak', () => {
  resetStorage();
  const day1 = clockFor('2026-12-27', 9, 0, 0);
  const day2 = clockFor('2026-12-28', 9, 0, 0);
  logWorkout('2026-12-27', day1);
  logWorkout('2026-12-28', day2);

  // Simulate reload / reopening browser: read only from LocalStorage.
  const reloaded = streak.getStreakData({ now: day2 });
  assert.equal(reloaded.currentStreak, 2);
  assert.equal(reloaded.longestStreak, 2);
  assert.equal(reloaded.lastWorkoutDate, '2026-12-28');
  assert.deepEqual(reloaded.workoutDates, ['2026-12-27', '2026-12-28']);
  assert.equal(storage.getExercises().length, 2);
});

test('10. Pending streak can be saved today; midnight passing without a workout resets current', () => {
  resetStorage();
  const evening = clockFor('2026-12-27', 23, 59, 30);
  logWorkout('2026-12-27', evening);

  const beforeMidnight = clockFor('2026-12-28', 23, 34, 30);
  streak.setStreakClock(beforeMidnight);
  let data = streak.checkExpiredStreak({ now: beforeMidnight, exercises: storage.getExercises() });
  assert.equal(data.currentStreak, 1);
  assert.equal(streak.getStreakStatus(data, { now: beforeMidnight }).status, 'pending');
  assert.equal(streak.getMidnightCountdown(beforeMidnight).label, '00h 25m 30s');

  // Local midnight passes with no workout on 2026-12-28.
  const nextMorning = clockFor('2026-12-29', 0, 0, 1);
  streak.setStreakClock(nextMorning);
  data = streak.checkExpiredStreak({ now: nextMorning, exercises: storage.getExercises() });
  assert.equal(data.currentStreak, 0);
  assert.equal(data.longestStreak, 1);
  assert.equal(streak.getStreakStatus(data, { now: nextMorning }).status, 'broken');
});

test('11. Existing exercise history is migrated safely and never overwritten', () => {
  resetStorage();
  const historical = ['2026-12-20', '2026-12-21', '2026-12-22'];
  // Simulate pre-upgrade LocalStorage: exercise records exist, no streak key yet.
  memory.set(
    'fitcount_exercises',
    JSON.stringify(
      historical.map((date, index) => ({
        id: `legacy_${index}`,
        name: 'Squats',
        category: 'Squats',
        unit: 'Reps',
        value: 30,
        date,
        notes: '',
        createdAt: `${date}T12:00:00.000Z`,
      }))
    )
  );
  assert.equal(memory.has('fitcount_streak'), false);

  const now = clockFor('2026-12-22', 18, 0, 0);
  streak.setStreakClock(now);
  const data = streak.checkExpiredStreak({ now, exercises: storage.getExercises() });
  assert.equal(data.currentStreak, 3);
  assert.equal(data.longestStreak, 3);
  assert.deepEqual(data.workoutDates, historical);
  assert.equal(storage.getExercises().length, 3);
  assert.equal(storage.getExercises()[0].name, 'Squats');
});

test('12. Future and backdated entries cannot artificially increase the current streak', () => {
  resetStorage();
  const now = clockFor('2026-12-28');

  logWorkout('2026-12-27', now);
  logWorkout('2026-12-29', now); // future date must not count
  let data = streak.checkExpiredStreak({ now, exercises: storage.getExercises() });
  assert.equal(data.currentStreak, 1);
  assert.equal(data.longestStreak, 1);
  assert.deepEqual(data.workoutDates, ['2026-12-27']);
  assert.equal(streak.getStreakStatus(data, { now }).status, 'pending');

  storage.addExercise({ name: 'Running', category: 'Cardio', unit: 'KM', value: 1, date: '2026-12-20' });
  data = streak.checkExpiredStreak({ now, exercises: storage.getExercises() });
  assert.equal(data.currentStreak, 1, 'backdated entry before a gap must not extend current streak');
  assert.equal(data.longestStreak, 1);
  assert.equal(data.workoutDates.includes('2026-12-28'), false);
});

test('13. Editing and deleting exercise records keeps streak statistics consistent', () => {
  resetStorage();
  const now = clockFor('2026-12-28');
  streak.setStreakClock(now);
  const first = storage.addExercise({
    name: 'Normal Push-ups', category: 'Push-ups', unit: 'Reps', value: 20, date: '2026-12-27',
  });
  const second = storage.addExercise({
    name: 'Running', category: 'Cardio', unit: 'KM', value: 2, date: '2026-12-28',
  });
  let data = streak.checkExpiredStreak({ now, exercises: storage.getExercises() });
  assert.equal(data.currentStreak, 2);
  assert.equal(data.longestStreak, 2);

  // Edit today's workout to yesterday: no duplicate, current drops to 1.
  storage.updateExercise(second.id, { date: '2026-12-27' });
  data = streak.checkExpiredStreak({ now, exercises: storage.getExercises() });
  assert.equal(data.currentStreak, 1);
  assert.equal(data.longestStreak, 2, 'longest streak is never decreased automatically');
  assert.deepEqual(data.workoutDates, ['2026-12-27']);
  assert.equal(streak.getStreakStatus(data, { now }).status, 'pending');

  // Delete each remaining record: current resets to 0, longest stays saved.
  storage.deleteExercise(first.id);
  data = streak.checkExpiredStreak({ now, exercises: storage.getExercises() });
  assert.equal(data.currentStreak, 1, 'the edited record still qualifies for 2026-12-27');
  storage.deleteExercise(second.id);
  data = streak.checkExpiredStreak({ now, exercises: storage.getExercises() });
  assert.equal(data.currentStreak, 0);
  assert.equal(data.longestStreak, 2);
  assert.deepEqual(data.workoutDates, []);
});

test('14. Local date calculations handle month-end, year-end and leap years', () => {
  assert.equal(streak.shiftLocalDate('2026-12-31', 1), '2027-01-01');
  assert.equal(streak.shiftLocalDate('2027-01-01', -1), '2026-12-31');
  assert.equal(streak.shiftLocalDate('2028-02-28', 1), '2028-02-29');
  assert.equal(streak.shiftLocalDate('2028-02-29', 1), '2028-03-01');

  const computed = streak.calculateStreak(
    ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'],
    { now: clockFor('2027-01-02') }
  );
  assert.equal(computed.currentStreak, 4);
  assert.equal(computed.longestStreak, 4);
  assert.equal(streak.getLocalDate(clockFor('2027-01-02', 0, 0, 0)), '2027-01-02');

  const week = streak.getWeeklyActivity({ workoutDates: ['2026-12-28'], now: clockFor('2026-12-28') });
  assert.deepEqual(week.map((item) => item.date), [
    '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
    '2027-01-01', '2027-01-02', '2027-01-03',
  ]);
  assert.equal(week[0].completed, true);
  assert.equal(week[0].isToday, true);
  assert.equal(week[6].isFuture, true);
});

test('15. Motivational messages, weekly activity, status and JSON backup/restore include streaks', () => {
  assert.equal(streak.getMotivationalMessage(0), 'Start your workout streak today!');
  assert.equal(streak.getMotivationalMessage(2), 'Great start! Keep going!');
  assert.equal(streak.getMotivationalMessage(5), 'You are building consistency!');
  assert.equal(streak.getMotivationalMessage(10), 'One week or more of consistency!');
  assert.equal(streak.getMotivationalMessage(20), 'Amazing consistency!');
  assert.equal(streak.getMotivationalMessage(45), 'Incredible workout streak!');

  resetStorage();
  const now = clockFor('2026-12-28');
  logWorkout('2026-12-28', now);
  const backup = storage.createBackup({ now });
  assert.equal(backup.streak.currentStreak, 1);
  assert.deepEqual(backup.streak.workoutDates, ['2026-12-28']);

  resetStorage();
  const validated = storage.validateBackup(JSON.parse(JSON.stringify(backup)), { now });
  assert.equal(validated.streak.currentStreak, 1);
  const restored = storage.restoreBackup(validated, { now });
  assert.equal(streak.getStreakData({ now }).currentStreak, 1);
  assert.equal(restored.streak.longestStreak, 1);

  // Reset clears streak data along with fitness records.
  streak.setStreakClock(now);
  storage.clearAllData({ now });
  assert.equal(streak.getStreakData({ now }).currentStreak, 0);
  assert.equal(streak.getStreakData({ now }).workoutDates.length, 0);
});

test('updateStreak and getLongestStreak work as standalone utilities', () => {
  resetStorage();
  const now = clockFor('2026-12-28');
  let data = streak.updateStreak({ record: { date: '2026-12-26' }, now });
  assert.equal(data.currentStreak, 0);
  assert.equal(streak.getLongestStreak({ now }), 1);

  data = streak.updateStreak({ exercises: [
    { date: '2026-12-26' }, { date: '2026-12-27' }, { date: '2026-12-28' },
  ], now });
  assert.equal(data.currentStreak, 3);
  assert.equal(streak.getLongestStreak({ now }), 3);
});

// Additive achievement expansion: catalog preservation, new unlock rules,
// unique XP, non-circular meta achievements and LocalStorage persistence.
// Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
  createEmptyAchievements,
} = await import('../src/utils/achievementEngine.js');
const {
  MEDALS,
  MEDAL_BY_ID,
  MEDAL_TIERS,
  MEDAL_REQUIREMENTS,
  MEDAL_CATEGORIES,
  SPARTAN_PUSHUP_MEDAL_IDS,
  XP_REWARDS,
  LEVEL_TITLES,
} = await import('../src/data/medals.js');
const { sumXp } = await import('../src/utils/xpEngine.js');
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
    goals: [],
    streak: getStreakData({ now }),
    calorieOptions: {},
    previous: options.previous ?? storage.getAchievements(),
    now,
  });
}

// 1. All 18 original medals, tier colors, requirement constants and rewards are untouched.
test('1. Existing medals, tiers, requirements and XP rewards are unchanged', () => {
  const originals = [
    ['first-step', 'First Step', 'bronze', 'consistency', 'footsteps', 'activeDays', 1],
    ['consistent-start', 'Consistent Start', 'bronze', 'consistency', 'spark', 'longestStreak', 3],
    ['week-warrior', 'Week Warrior', 'silver', 'consistency', 'shield', 'longestStreak', 7],
    ['consistency-master', 'Consistency Master', 'gold', 'consistency', 'laurel', 'longestStreak', 14],
    ['monthly-champion', 'Monthly Champion', 'platinum', 'consistency', 'crown', 'longestStreak', 30],
    ['century-club', 'Century Club', 'diamond', 'consistency', 'hundred', 'activeDays', 100],
    ['pushup-starter', 'Push-Up Starter', 'bronze', 'milestones', 'pushup', 'pushupsReps', 50],
    ['pushup-champion', 'Push-Up Champion', 'gold', 'milestones', 'dumbbell', 'pushupsReps', 500],
    ['pushup-legend', 'Push-Up Legend', 'diamond', 'milestones', 'bolt', 'pushupsReps', 1000],
    ['squat-champion', 'Squat Champion', 'gold', 'milestones', 'squat', 'squatsReps', 500],
    ['pullup-champion', 'Pull-Up Champion', 'gold', 'milestones', 'pullup', 'pullupsReps', 100],
    ['distance-explorer', 'Distance Explorer', 'silver', 'milestones', 'compass', 'distanceKm', 10],
    ['fitness-explorer', 'Fitness Explorer', 'silver', 'milestones', 'compassStar', 'distinctExercises', 5],
    ['all-rounder', 'All Rounder', 'platinum', 'milestones', 'orbit', 'distinctCategories', 4],
    ['goal-crusher', 'Goal Crusher', 'silver', 'personal', 'target', 'dailyGoalCompleted', 1],
    ['monthly-mission', 'Monthly Mission', 'gold', 'personal', 'flag', 'monthlyGoalCompleted', 1],
    ['record-breaker', 'Record Breaker', 'platinum', 'personal', 'trophy', 'personalRecordSet', 1],
    ['comeback-medal', 'Comeback Medal', 'bronze', 'personal', 'phoenix', 'comebackWorkout', 1],
  ];
  for (const [id, name, tier, category, icon, metric, target] of originals) {
    const medal = MEDAL_BY_ID[id];
    assert.ok(medal, `missing original medal ${id}`);
    assert.equal(medal.name, name);
    assert.equal(medal.tier, tier);
    assert.equal(medal.category, category);
    assert.equal(medal.icon, icon);
    assert.equal(medal.metric, metric);
    assert.equal(medal.target, target);
    assert.equal(medal.meta, undefined);
  }
  assert.deepEqual(
    Object.fromEntries(Object.entries(MEDAL_REQUIREMENTS).slice(0, 14)),
    {
      consecutive3: 3,
      consecutive7: 7,
      consecutive14: 14,
      consecutive30: 30,
      cumulativeActiveDays: 100,
      pushupsStarter: 50,
      pushupsChampion: 500,
      pushupsLegend: 1000,
      squatsChampion: 500,
      pullupsChampion: 100,
      distanceExplorerKm: 10,
      exerciseTypes: 5,
      categories: 4,
      comebackInactiveDays: 3,
    }
  );
  assert.deepEqual(Object.keys(MEDAL_TIERS).slice(0, 5), [
    'bronze',
    'silver',
    'gold',
    'platinum',
    'diamond',
  ]);
  assert.equal(MEDAL_TIERS.bronze.mid, '#CC7F3B');
  assert.equal(MEDAL_TIERS.diamond.dark, '#2563EB');
  assert.equal(MEDAL_TIERS.legendary.rank, 6);
  assert.deepEqual(XP_REWARDS, {
    workout: 10,
    dailyGoal: 25,
    monthlyGoal: 100,
    medal: 30,
    personalRecord: 40,
  });
  assert.deepEqual(LEVEL_TITLES, ['Beginner', 'Explorer', 'Active', 'Consistent', 'Achiever']);
  assert.deepEqual(MEDAL_CATEGORIES.slice(0, 6).map((c) => c.id), [
    'all',
    'earned',
    'locked',
    'consistency',
    'milestones',
    'personal',
  ]);
});

// 2. New medals have unique IDs, known categories and hand-authored local SVG symbols.
test('2. New catalog entries are unique, categorized and have local SVG artwork', () => {
  const ids = MEDALS.map((medal) => medal.id);
  assert.equal(ids.length, 48);
  assert.equal(new Set(ids).size, ids.length);

  const art = readFileSync(new URL('../src/components/MedalArt.js', import.meta.url), 'utf8');
  const iconCases = new Set([...art.matchAll(/case '([A-Za-z0-9]+)':/g)].map((m) => m[1]));
  const categoryIds = new Set(MEDAL_CATEGORIES.map((c) => c.id));
  for (const medal of MEDALS) {
    assert.ok(iconCases.has(medal.icon), `no SVG symbol for icon ${medal.icon}`);
    assert.ok(categoryIds.has(medal.category), `unknown category ${medal.category}`);
    assert.ok(MEDAL_TIERS[medal.tier], `unknown tier ${medal.tier}`);
  }

  const expectedNew = [
    'spartan-recruit', 'spartan-soldier', 'spartan-warrior', 'spartan-elite',
    'spartan-commander', 'spartan-legend', 'leonidas', 'eternal-spartan',
    'iron-legs', 'iron-warrior', 'titan-legs', 'iron-grip', 'titan-grip',
    'distance-explorer-25k', 'marathon-milestone', 'distance-legend',
    'dedicated', 'unbreakable', 'relentless', 'phoenix', 'resurrection',
    'century', 'eternal-flame',
    'thunderbolt', 'rising-star', 'elite', 'ascendant',
    'record-hunter', 'record-master', 'titan',
  ];
  for (const id of expectedNew) {
    assert.ok(MEDAL_BY_ID[id], `missing new medal ${id}`);
  }
  assert.deepEqual(SPARTAN_PUSHUP_MEDAL_IDS.length, 6);
  assert.equal(MEDALS.filter((medal) => medal.meta).length, 1);
  assert.equal(MEDAL_BY_ID.leonidas.meta, true);
});

// 3. Spartan milestones and Leonidas unlock from recorded push-ups with no duplicate XP.
test('3. Spartan push-up milestones and Leonidas unlock from historical workouts', () => {
  reset();
  const today = getLocalDate();
  addExercise({ name: 'Normal Push-ups', date: today, value: 25000 });
  let result = sync();
  for (const id of [...SPARTAN_PUSHUP_MEDAL_IDS, 'leonidas']) {
    assert.ok(result.state.medals[id], `expected ${id} to unlock`);
  }
  const xpIds = result.state.xp.entries.map((e) => e.id);
  assert.equal(new Set(xpIds).size, xpIds.length);
  for (const id of [...SPARTAN_PUSHUP_MEDAL_IDS, 'leonidas']) {
    assert.equal(xpIds.filter((xp) => xp === `medal:${id}`).length, 1);
  }

  const progress = getMedalProgress(result.state, computeMedalMetrics(storage.getExercises(), null));
  assert.equal(progress.find((m) => m.id === 'leonidas').progressLabel, '6 / 6');
  const again = sync({ previous: result.state });
  assert.equal(again.newlyUnlocked.length, 0);
  assert.equal(again.state.xp.entries.length, result.state.xp.entries.length);
});

// 4. Warrior achievements use only matching categories/units (running km excludes walking/cycling).
test('4. Warrior achievements unlock from squats, pull-ups and running kilometres', () => {
  reset();
  const today = getLocalDate();
  addExercise({ name: 'Normal Squats', category: 'Squats', unit: 'Reps', value: 5000, date: today });
  addExercise({ name: 'Normal Pull-ups', category: 'Pull-ups', unit: 'Reps', value: 1000, date: today });
  addExercise({ name: 'Running', category: 'Cardio', unit: 'KM', value: 500, date: today });
  addExercise({ name: 'Walking', category: 'Cardio', unit: 'KM', value: 300, date: today });
  addExercise({ name: 'Cycling', category: 'Cardio', unit: 'KM', value: 300, date: today });

  const result = sync();
  for (const id of [
    'iron-legs', 'iron-warrior', 'titan-legs',
    'iron-grip', 'titan-grip',
    'distance-explorer-25k', 'marathon-milestone', 'distance-legend',
  ]) {
    assert.ok(result.state.medals[id], `expected ${id} to unlock`);
  }
  assert.equal(result.metrics.runningKm, 500);
  assert.equal(result.metrics.distanceKm, 1100);
  assert.equal(result.state.medals['distance-explorer-25k'].unlockedAt, today);
});

// 5. Streak, cumulative-day and long-comeback consistency achievements.
test('5. Consistency achievements unlock from streaks, active days and long returns', () => {
  reset();
  const now = new Date(2026, 5, 1, 12, 0, 0); // 2026-06-01
  let date = '2025-12-22';
  for (let i = 0; i < 100; i += 1) {
    addExercise({ name: 'Normal Push-ups', date, value: 10 });
    date = shiftLocalDate(date, 1);
  }
  addExercise({ name: 'Normal Push-ups', date: '2026-05-15', value: 10 });
  addExercise({ name: 'Normal Push-ups', date: '2026-06-01', value: 10 });

  const result = sync({ now });
  for (const id of [
    'dedicated', 'unbreakable', 'relentless', 'century',
    'phoenix', 'resurrection',
  ]) {
    assert.ok(result.state.medals[id], `expected ${id} to unlock`);
  }
  assert.equal(result.metrics.longestStreak, 100);
  assert.equal(result.metrics.activeDays, 102);
  assert.equal(result.metrics.comeback7Workout, 1);
  assert.equal(result.metrics.comeback30Workout, 1);

  // 7-day return alone triggers Phoenix but not Resurrection.
  reset();
  const shortNow = new Date(2026, 5, 10, 12, 0, 0);
  addExercise({ name: 'Normal Push-ups', date: '2026-05-01', value: 10 });
  addExercise({ name: 'Normal Push-ups', date: '2026-05-10', value: 10 });
  const shortResult = sync({ now: shortNow });
  assert.ok(shortResult.state.medals.phoenix);
  assert.equal(shortResult.state.medals.resurrection, undefined);
});

// 6. Legendary XP and PR achievements never create circular XP dependencies.
test('6. XP and personal-record achievements unlock once without circular XP rewards', () => {
  reset();
  const now = new Date(2026, 11, 31, 12, 0, 0);
  for (let i = 1; i <= 100; i += 1) {
    addExercise({ name: `Custom Lift ${i}`, category: 'Other Exercises', unit: 'Reps', value: i, date: '2026-12-31' });
  }
  const previous = createEmptyAchievements();
  previous.xp.entries.push({
    id: 'historical:workout-xp',
    type: 'workout',
    amount: 25000,
    date: '2025-01-01',
  });
  const result = sync({ now, previous });
  for (const id of [
    'thunderbolt', 'rising-star', 'elite', 'ascendant',
    'record-hunter', 'record-master', 'titan',
  ]) {
    assert.ok(result.state.medals[id], `expected ${id} to unlock`);
  }
  // Medal XP must not feed xpEarned or create extra XP on repeated syncs.
  assert.equal(result.metrics.xpEarned, 25000 + 1000 + 103 * 40);
  assert.ok(result.metrics.personalRecordsCount >= 100);
  const xpIds = result.state.xp.entries.map((e) => e.id);
  assert.equal(new Set(xpIds).size, xpIds.length);
  const again = sync({ now, previous: result.state });
  assert.equal(again.newlyUnlocked.length, 0);
  assert.equal(again.state.xp.entries.length, result.state.xp.entries.length);
  assert.equal(again.totalXp, result.totalXp);
});

// 7. Historical earned achievements survive reload; meta unlocks only from real milestones.
test('7. Existing unlocked medals persist after reload and meta achievements stay non-circular', () => {
  reset();
  const today = getLocalDate();
  storage.saveAchievements({
    version: 1,
    medals: { 'first-step': { unlockedAt: today }, 'comeback-medal': { unlockedAt: today } },
    xp: {
      entries: [
        { id: 'medal:first-step', type: 'medal', amount: 30, date: today },
        { id: 'workout:legacy-1', type: 'workout', amount: 10, date: today },
      ],
    },
    records: {},
  });
  addExercise({ name: 'Normal Push-ups', date: today, value: 100 });
  let result = sync();
  assert.ok(result.state.medals['first-step']);
  assert.ok(result.state.medals['comeback-medal']);
  assert.ok(result.state.medals['spartan-recruit']);
  assert.equal(result.state.medals.leonidas, undefined);
  storage.saveAchievements(result.state);

  // Simulate reload using only LocalStorage keys.
  const snapshot = new Map(memory);
  memory.clear();
  for (const [key, value] of snapshot) memory.set(key, value);
  const reloaded = storage.getAchievements();
  assert.ok(reloaded.medals['first-step']);
  assert.ok(reloaded.medals['spartan-recruit']);
  const resynced = sync({ previous: reloaded });
  assert.equal(resynced.newlyUnlocked.length, 0);
  assert.equal(sumXp(resynced.state.xp.entries), sumXp(result.state.xp.entries));
});

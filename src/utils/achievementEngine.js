// Achievement, personal-record and XP engine.
// Everything is derived from saved LocalStorage data with no external API.
// Earned medals, XP rewards and personal-record milestones are preserved once
// awarded, while live "current" values recalculate cleanly after edits/deletes.

import { CATEGORIES } from './exerciseData.js';
import { calculateGoalProgress, isDateInMonth } from './calculations.js';
import {
  daysBetweenLocal,
  getLocalDate,
  getWeekStart,
  isValidLocalDate,
  monthKey,
  monthKeyFromParts,
  shiftLocalDate,
} from './dateUtils.js';
import { MEDALS, MEDAL_BY_ID, SPARTAN_PUSHUP_MEDAL_IDS, XP_REWARDS } from '../data/medals.js';
import { createXpEntry, getLevelInfo, sumXp } from './xpEngine.js';

export const ACHIEVEMENTS_VERSION = 1;

export function createEmptyAchievements() {
  return {
    version: ACHIEVEMENTS_VERSION,
    medals: {}, // medalId -> { unlockedAt: 'YYYY-MM-DD' }
    xp: { entries: [] }, // [{ id, type, amount, date }]
    records: {}, // recordKey -> { current, previous, dateAchieved, improvement, isNew }
  };
}

export function sanitizeAchievements(raw) {
  const empty = createEmptyAchievements();
  if (!raw || typeof raw !== 'object') return empty;

  const medals = {};
  if (raw.medals && typeof raw.medals === 'object') {
    for (const [id, value] of Object.entries(raw.medals)) {
      if (!MEDAL_BY_ID[id]) continue;
      const unlockedAt =
        value && typeof value === 'object' && isValidLocalDate(value.unlockedAt)
          ? value.unlockedAt
          : null;
      if (unlockedAt) medals[id] = { unlockedAt };
    }
  }

  const seenXp = new Set();
  const entries = [];
  const rawEntries = Array.isArray(raw.xp?.entries) ? raw.xp.entries : [];
  for (const item of rawEntries) {
    if (!item || typeof item !== 'object') continue;
    const id = String(item.id || '').trim();
    const amount = Number(item.amount);
    if (!id || seenXp.has(id) || !Number.isFinite(amount) || amount <= 0) continue;
    seenXp.add(id);
    entries.push({
      id,
      type: String(item.type || 'other'),
      amount: Math.round(amount),
      date: isValidLocalDate(item.date) ? item.date : '',
    });
  }

  const records = {};
  if (raw.records && typeof raw.records === 'object') {
    for (const [key, value] of Object.entries(raw.records)) {
      if (!value || typeof value !== 'object') continue;
      const current = Number(value.current);
      if (!Number.isFinite(current) || current < 0) continue;
      const previous = Number(value.previous);
      records[key] = {
        current,
        previous: Number.isFinite(previous) && previous >= 0 ? previous : 0,
        dateAchieved: isValidLocalDate(value.dateAchieved) ? value.dateAchieved : null,
        improvement: Number.isFinite(Number(value.improvement)) ? Number(value.improvement) : 0,
        isNew: Boolean(value.isNew),
      };
    }
  }
  return { version: ACHIEVEMENTS_VERSION, medals, xp: { entries }, records };
}

function cleanRecords(exercises) {
  return (Array.isArray(exercises) ? exercises : []).filter(
    (item) => item && isValidLocalDate(item.date) && Number(item.value) > 0
  );
}

function longestRun(dates) {
  let best = 0;
  let run = 0;
  let previous = null;
  for (const date of dates) {
    run = previous !== null && daysBetweenLocal(previous, date) === 1 ? run + 1 : 1;
    if (run > best) best = run;
    previous = date;
  }
  return best;
}

// Compute all medal metrics from current saved records.
export function computeMedalMetrics(exercises, streak, options = {}) {
  const records = cleanRecords(exercises);
  const today = getLocalDate(options);
  const activeDates = [...new Set(records.map((item) => item.date))].sort();
  const futureFiltered = activeDates.filter((date) => date <= today);

  let pushupsReps = 0;
  let squatsReps = 0;
  let pullupsReps = 0;
  let distanceKm = 0;
  let runningKm = 0;
  for (const record of records) {
    const value = Number(record.value) || 0;
    if (record.unit === 'Reps') {
      if (record.category === 'Push-ups') pushupsReps += value;
      if (record.category === 'Squats') squatsReps += value;
      if (record.category === 'Pull-ups') pullupsReps += value;
    }
    if (record.unit === 'KM') {
      distanceKm += value;
      if (/\brun\b|\brunning\b/i.test(record.name)) runningKm += value;
    }
  }

  // Comeback: two active days separated by at least 3 fully inactive days.
  let comebackWorkout = 0;
  for (let i = 1; i < activeDates.length; i += 1) {
    if (daysBetweenLocal(activeDates[i - 1], activeDates[i]) >= 4) {
      comebackWorkout = 1;
      break;
    }
  }

  // New long-return comeback metrics use only dates on or before today so
  // future-dated entries never fabricate progress.
  let comeback7Workout = 0;
  let comeback30Workout = 0;
  for (let i = 1; i < futureFiltered.length; i += 1) {
    const gap = daysBetweenLocal(futureFiltered[i - 1], futureFiltered[i]);
    if (gap >= 8) comeback7Workout = 1;
    if (gap >= 31) comeback30Workout = 1;
  }

  return {
    activeDays: activeDates.length,
    longestStreak: Math.max(
      Number(streak?.longestStreak) || 0,
      longestRun(futureFiltered)
    ),
    pushupsReps: Math.round(pushupsReps * 100) / 100,
    squatsReps: Math.round(squatsReps * 100) / 100,
    pullupsReps: Math.round(pullupsReps * 100) / 100,
    distanceKm: Math.round(distanceKm * 100) / 100,
    runningKm: Math.round(runningKm * 100) / 100,
    distinctExercises: new Set(records.map((item) => item.name.trim().toLowerCase())).size,
    distinctCategories: new Set(
      records.map((item) => item.category).filter((category) => CATEGORIES.includes(category))
    ).size,
    comebackWorkout,
    comeback7Workout,
    comeback30Workout,
  };
}

// ---------- Personal records ----------
const PR_LABELS = {
  'most-active-days-month': 'Most Active Days in a Month',
  'longest-active-streak': 'Longest Consecutive Active-Day Streak',
  'most-entries-week': 'Most Exercise Entries in a Week',
};

export function getPersonalRecordDefinitions(exercises, streak, options = {}) {
  const records = cleanRecords(exercises);
  const today = getLocalDate(options);
  const definitions = new Map();

  const setBest = (key, label, unit, current, dateAchieved, extra = {}) => {
    const existing = definitions.get(key);
    if (!existing || current > existing.current) {
      definitions.set(key, { key, label, unit, current, dateAchieved, ...extra });
    }
  };

  // Highest repetitions / longest distance for an exercise in one recorded session.
  // Only entries with matching units are ever compared.
  for (const record of records) {
    const key = `${record.name}__${record.unit}`;
    if (record.unit === 'Reps') {
      setBest(
        `reps:${key}`,
        `Highest Reps · ${record.name}`,
        'Reps',
        Number(record.value),
        record.date,
        { group: 'exercise', exercise: record.name, unit: 'Reps' }
      );
    } else if (record.unit === 'KM') {
      setBest(
        `distance:${key}`,
        `Longest Distance · ${record.name}`,
        'KM',
        Number(record.value),
        record.date,
        { group: 'distance', exercise: record.name, unit: 'KM' }
      );
    }
  }

  // Most active days in a calendar month.
  const byMonth = new Map();
  for (const date of new Set(records.map((item) => item.date))) {
    if (date > today) continue;
    const key = monthKey(date);
    const entry = byMonth.get(key) || { count: 0, lastDate: date };
    entry.count += 1;
    entry.lastDate = date;
    byMonth.set(key, entry);
  }
  for (const [key, { count, lastDate }] of byMonth) {
    setBest('most-active-days-month', PR_LABELS['most-active-days-month'], 'days', count, lastDate, {
      group: 'consistency',
      note: key,
    });
  }

  // Longest consecutive active-day streak (historical).
  const longest = Math.max(
    Number(streak?.longestStreak) || 0,
    getStreakFromDates(records, options).longestStreak
  );
  if (longest > 0) {
    setBest('longest-active-streak', PR_LABELS['longest-active-streak'], 'days', longest, today, {
      group: 'consistency',
    });
  }

  // Most exercise entries in a Monday–Sunday week.
  const byWeek = new Map();
  for (const record of records) {
    if (record.date > today) continue;
    const weekStart = getWeekStart(record.date);
    byWeek.set(weekStart, (byWeek.get(weekStart) || 0) + 1);
  }
  for (const [weekStart, count] of byWeek) {
    setBest('most-entries-week', PR_LABELS['most-entries-week'], 'entries', count, weekStart, {
      group: 'volume',
    });
  }

  return [...definitions.values()];
}

function roundValue(value) {
  return Math.round(Number(value) * 100) / 100;
}

// ---------- Goal completion rewards ----------
function collectGoalRewards(goals, exercises, calorieOptions, today) {
  const rewards = [];
  const datesWithWorkouts = [...new Set(cleanRecords(exercises).map((item) => item.date))].sort();
  const activeMonths = [...new Set(datesWithWorkouts.map((date) => monthKey(date)))].sort();

  for (const goal of Array.isArray(goals) ? goals : []) {
    if (!goal || !goal.startDate || !goal.target) continue;
    if (goal.period === 'daily') {
      for (const date of datesWithWorkouts) {
        if (date < goal.startDate || date > today) continue;
        const progress = calculateGoalProgress(goal, exercises, { date, ...calorieOptions });
        if (progress.completed) {
          rewards.push(
            createXpEntry(
              `dailyGoal:${goal.id}:${date}`,
              'dailyGoal',
              XP_REWARDS.dailyGoal,
              date
            )
          );
        }
      }
    } else {
      for (const key of activeMonths) {
        const month = Number(key.slice(5, 7));
        const year = Number(key.slice(0, 4));
        if (key < monthKey(goal.startDate) || key > monthKey(today)) continue;
        const progress = calculateGoalProgress(goal, exercises, {
          year,
          month,
          ...calorieOptions,
        });
        if (progress.completed) {
          rewards.push(
            createXpEntry(
              `monthlyGoal:${goal.id}:${key}`,
              'monthlyGoal',
              XP_REWARDS.monthlyGoal,
              `${key}-01`
            )
          );
        }
      }
    }
  }
  return rewards.filter(Boolean);
}

// ---------- Main synchronisation ----------
export function syncAchievements({
  exercises = [],
  goals = [],
  streak = null,
  calorieOptions = {},
  previous = createEmptyAchievements(),
  now,
  clock,
}) {
  const options = now ?? clock ? { now, clock } : {};
  const today = getLocalDate(options);
  const prev = sanitizeAchievements(previous);
  const records = cleanRecords(exercises);
  const metrics = computeMedalMetrics(exercises, streak, options);

  // 1. Workout participation XP — one unique reward per saved record ID.
  const candidateXp = records.map((record) =>
    createXpEntry(`workout:${record.id}`, 'workout', XP_REWARDS.workout, record.date)
  );

  // 2. Goal completion XP — unique per goal + day/month.
  candidateXp.push(...collectGoalRewards(goals, records, calorieOptions, today));

  // 3. Personal records — live values recalculated from current data; previously
  //    earned XP and record history are never removed after edits or deletes.
  const newRecords = [];
  const nextRecords = { ...prev.records };
  const liveDefinitions = getPersonalRecordDefinitions(records, streak, options);
  const liveKeys = new Set(liveDefinitions.map((item) => item.key));
  for (const live of liveDefinitions) {
    const stored = nextRecords[live.key];
    const priorBest = stored ? Number(stored.current) || 0 : 0;
    if (live.current > priorBest) {
      const improvement = roundValue(live.current - priorBest);
      const entry = {
        current: live.current,
        previous: priorBest,
        dateAchieved: live.dateAchieved,
        improvement,
        isNew: true,
        label: live.label,
        unit: live.unit,
        group: live.group || 'other',
        exercise: live.exercise || null,
      };
      nextRecords[live.key] = entry;
      newRecords.push({ key: live.key, ...entry });
      candidateXp.push(
        createXpEntry(
          `pr:${live.key}:${live.current}:${live.dateAchieved}`,
          'personalRecord',
          XP_REWARDS.personalRecord,
          live.dateAchieved
        )
      );
    } else if (stored) {
      nextRecords[live.key] = {
        ...stored,
        current: live.current,
        isNew: live.current === priorBest ? Boolean(stored.isNew) : false,
      };
    }
  }
  // Keys whose saved records were all deleted no longer have a live value,
  // but their earned history (previous, improvement, date, XP) is kept.
  for (const key of Object.keys(nextRecords)) {
    if (!liveKeys.has(key) && nextRecords[key].current !== 0) {
      nextRecords[key] = { ...nextRecords[key], current: 0, isNew: false };
    }
  }

  // 4. Merge XP by unique reward ID (never duplicates, never deletes history).
  const xpMap = new Map(prev.xp.entries.map((entry) => [entry.id, entry]));
  for (const entry of candidateXp) {
    if (entry && !xpMap.has(entry.id)) xpMap.set(entry.id, entry);
  }
  const allXp = [...xpMap.values()];
  const hasRewardType = (type) => allXp.some((entry) => entry.type === type);

  // 5. Evaluate medal conditions and award new medals (with XP) exactly once.
  // XP earned from medals is excluded from the xpEarned metric so medal
  // evaluation can never create a circular XP dependency.
  const baseXp = sumXp(allXp.filter((entry) => entry.type !== 'medal'));
  const metricValues = {
    ...metrics,
    dailyGoalCompleted: hasRewardType('dailyGoal') ? 1 : 0,
    monthlyGoalCompleted: hasRewardType('monthlyGoal') ? 1 : 0,
    personalRecordSet: hasRewardType('personalRecord') ? 1 : 0,
    xpEarned: baseXp,
    personalRecordsCount: Object.keys(nextRecords).length,
    spartanMilestones: SPARTAN_PUSHUP_MEDAL_IDS.filter((id) =>
      Boolean(prev.medals[id])
    ).length,
  };

  const nextMedals = { ...prev.medals };
  const newlyUnlocked = [];
  const awardMedal = (medal) => {
    if (nextMedals[medal.id]) return;
    if ((metricValues[medal.metric] || 0) >= medal.target) {
      nextMedals[medal.id] = { unlockedAt: today };
      newlyUnlocked.push({ ...medal, unlockedAt: today });
      const medalXp = createXpEntry(
        `medal:${medal.id}`,
        'medal',
        XP_REWARDS.medal,
        today
      );
      if (!xpMap.has(medalXp.id)) xpMap.set(medalXp.id, medalXp);
    }
  };

  // Non-meta achievements first, then meta achievements evaluated from the
  // newly awarded state — dependency order avoids circular unlocks.
  for (const medal of MEDALS) {
    if (!medal.meta) awardMedal(medal);
  }
  metricValues.spartanMilestones = SPARTAN_PUSHUP_MEDAL_IDS.filter((id) =>
    Boolean(nextMedals[id])
  ).length;
  for (const medal of MEDALS) {
    if (medal.meta) awardMedal(medal);
  }
  const finalXp = [...xpMap.values()];
  const finalState = {
    version: ACHIEVEMENTS_VERSION,
    medals: nextMedals,
    xp: { entries: finalXp },
    records: nextRecords,
  };

  return {
    state: finalState,
    newlyUnlocked,
    newRecords,
    newXp: finalXp.filter((entry) => !prev.xp.entries.some((old) => old.id === entry.id)),
    metrics: metricValues,
    totalXp: sumXp(finalXp),
    level: getLevelInfo(sumXp(finalXp)),
  };
}

export function getMedalProgress(medalsState, metrics, xpEntries = []) {
  const earned = medalsState?.medals || {};
  const hasRewardType = (type) => (xpEntries || []).some((entry) => entry.type === type);
  const values = {
    ...metrics,
    dailyGoalCompleted: hasRewardType('dailyGoal') ? 1 : 0,
    monthlyGoalCompleted: hasRewardType('monthlyGoal') ? 1 : 0,
    personalRecordSet: hasRewardType('personalRecord') ? 1 : 0,
    xpEarned: sumXp((xpEntries || []).filter((entry) => entry.type !== 'medal')),
    personalRecordsCount: Object.keys(medalsState?.records || {}).length,
    spartanMilestones: SPARTAN_PUSHUP_MEDAL_IDS.filter((id) => Boolean(earned[id])).length,
  };

  return MEDALS.map((medal) => {
    const current = Number(values[medal.metric]) || 0;
    const unlocked = Boolean(earned[medal.id]);
    const percent = unlocked ? 100 : Math.min(100, Math.round((current / medal.target) * 100));
    const formattedCurrent = Number.isInteger(medal.target)
      ? Math.floor(current).toLocaleString('en-US')
      : current.toFixed(1);
    const formattedTarget = Number.isInteger(medal.target)
      ? medal.target.toLocaleString('en-US')
      : medal.target.toFixed(1);
    const unit = medal.unit ? ` ${medal.unit}` : '';
    return {
      ...medal,
      unlocked,
      unlockedAt: earned[medal.id]?.unlockedAt || null,
      current,
      percent,
      progressLabel: `${formattedCurrent} / ${formattedTarget}${unit}`,
    };
  });
}

// Medals unlocked within a specific calendar month (for the monthly summary).
export function getMedalsUnlockedInMonth(medalsState, year, month) {
  const prefix = monthKeyFromParts(year, month);
  return MEDALS.filter((medal) =>
    String(medalsState?.medals?.[medal.id]?.unlockedAt || '').startsWith(prefix)
  );
}

export function getStreakFromDates(exercises, options = {}) {
  const dates = [...new Set(cleanRecords(exercises).map((item) => item.date))]
    .filter((date) => date <= getLocalDate(options))
    .sort();
  return { longestStreak: longestRun(dates), activeDates: dates };
}

export { shiftLocalDate, isDateInMonth };

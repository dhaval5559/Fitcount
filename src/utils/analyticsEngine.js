// Activity analytics, muscle-group mapping, heatmap data, smart insights and
// monthly summaries. All statements are based strictly on logged activity and
// never describe physical strength, size, health or fitness.

import { CATEGORIES, formatAmount } from './exerciseData.js';
import { calculateGoalProgress, formatMonthLabel, formatShortMonth } from './calculations.js';
import {
  getLocalDate,
  monthKey,
  monthKeyFromParts,
  shiftLocalDate,
  getWeekStart,
} from './dateUtils.js';
import {
  CATEGORY_LABELS,
  getMuscleMapping,
  MUSCLE_GROUPS,
} from '../data/exerciseMapping.js';
import { getMedalsUnlockedInMonth } from './achievementEngine.js';
import { getXpInMonth } from './xpEngine.js';

export const RANGE_OPTIONS = [
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: 'all', label: 'All Time' },
];

export function filterExercisesByRange(exercises, range = '30d', options = {}) {
  const today = getLocalDate(options);
  const start =
    range === '7d' ? shiftLocalDate(today, -6) : range === '30d' ? shiftLocalDate(today, -29) : null;
  return (exercises || []).filter((record) => !start || record.date >= start);
}

export function getDailyEntryCounts(exercises) {
  const counts = {};
  for (const record of exercises || []) {
    if (!record || typeof record.date !== 'string') continue;
    counts[record.date] = (counts[record.date] || 0) + 1;
  }
  return counts;
}

export function getMuscleActivity(records, customMappings = {}) {
  const counts = Object.fromEntries(MUSCLE_GROUPS.map((group) => [group.id, 0]));
  const topExercises = Object.fromEntries(MUSCLE_GROUPS.map((group) => [group.id, new Map()]));
  const unmappedNames = new Set();

  for (const record of records || []) {
    const mapping = getMuscleMapping(record.name, record.category, customMappings);
    if (!mapping.mapped) unmappedNames.add(record.name);
    for (const muscleId of mapping.muscles) {
      if (!Object.prototype.hasOwnProperty.call(counts, muscleId)) continue;
      counts[muscleId] += 1;
      const names = topExercises[muscleId];
      names.set(record.name, (names.get(record.name) || 0) + 1);
    }
  }

  const max = Math.max(1, ...Object.values(counts));
  return {
    groups: MUSCLE_GROUPS.map((group) => ({
      ...group,
      entries: counts[group.id],
      intensity: counts[group.id] / max,
      topExercises: [...topExercises[group.id].entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([name, count]) => ({ name, count })),
    })),
    unmappedExercises: [...unmappedNames],
    maxEntries: max === 1 && Math.max(...Object.values(counts)) === 0 ? 0 : max,
  };
}

function buildWeeklyActivity(records, range, today) {
  const thisWeek = getWeekStart(today);
  const weekCount = range === '7d' ? 2 : range === '30d' ? 5 : 12;
  const weeks = [];
  for (let i = weekCount - 1; i >= 0; i -= 1) {
    const start = shiftLocalDate(thisWeek, -7 * i);
    const end = shiftLocalDate(start, 6);
    const weekRecords = records.filter((record) => record.date >= start && record.date <= end);
    weeks.push({
      start,
      end,
      label: formatShortMonth(Number(start.slice(0, 4)), Number(start.slice(5, 7))),
      entries: weekRecords.length,
      activeDays: new Set(weekRecords.map((record) => record.date)).size,
    });
  }
  return weeks;
}

function buildMonthlyActivity(records, range, today) {
  const currentKey = monthKey(today);
  const earliest = records.length ? [...records].map((r) => r.date).sort()[0] : currentKey;
  let startYear = Number(earliest.slice(0, 4));
  let startMonth = Number(earliest.slice(5, 7));
  if (range !== 'all') {
    const shifted = shiftLocalDate(`${currentKey}-01`, -155);
    startYear = Number(shifted.slice(0, 4));
    startMonth = Number(shifted.slice(5, 7));
  }
  const months = [];
  let year = startYear;
  let month = startMonth;
  while (monthKeyFromParts(year, month) <= currentKey && months.length < 12) {
    const key = monthKeyFromParts(year, month);
    const monthRecords = records.filter((record) => monthKey(record.date) === key);
    months.push({
      key,
      year,
      month,
      label: formatShortMonth(year, month),
      entries: monthRecords.length,
      activeDays: new Set(monthRecords.map((record) => record.date)).size,
    });
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

export function getCategoryAnalytics(exercises, range = '30d', options = {}) {
  const today = getLocalDate(options);
  const records = filterExercisesByRange(exercises, range, options);
  const customMappings = options.customMappings || {};

  const byCategory = new Map();
  const byExercise = new Map();
  for (const record of records) {
    const cat = byCategory.get(record.category) || {
      category: record.category,
      label: CATEGORY_LABELS[record.category] || record.category,
      entries: 0,
      sessions: new Set(),
      units: new Set(),
    };
    cat.entries += 1;
    cat.sessions.add(record.date);
    cat.units.add(record.unit);
    byCategory.set(record.category, cat);

    const key = `${record.name}__${record.unit}`;
    const ex = byExercise.get(key) || {
      name: record.name,
      category: record.category,
      unit: record.unit,
      entries: 0,
      total: 0,
    };
    ex.entries += 1;
    ex.total += Number(record.value) || 0;
    byExercise.set(key, ex);
  }

  const categoryFrequency = [...byCategory.values()]
    .map(({ sessions, units, ...rest }) => ({ ...rest, sessions: sessions.size, units: [...units] }))
    .sort((a, b) => b.entries - a.entries || a.category.localeCompare(b.category));

  const exerciseDistribution = [...byExercise.values()].sort(
    (a, b) => b.entries - a.entries || a.name.localeCompare(b.name)
  );

  // Underrepresented = supported categories with no or few logged sessions.
  const underrepresentedCategories = CATEGORIES.map((category) => {
    const found = categoryFrequency.find((item) => item.category === category);
    return {
      category,
      label: CATEGORY_LABELS[category] || category,
      sessions: found?.sessions || 0,
      entries: found?.entries || 0,
    };
  }).sort((a, b) => a.sessions - b.sessions || a.category.localeCompare(b.category));

  return {
    range,
    totalRecords: records.length,
    activeDays: new Set(records.map((record) => record.date)).size,
    mostFrequentExercise: exerciseDistribution[0] || null,
    mostLoggedCategory: categoryFrequency[0] || null,
    categoryFrequency,
    exerciseDistribution,
    underrepresentedCategories,
    weeklyActivity: buildWeeklyActivity(records, range, today),
    monthlyActivity: buildMonthlyActivity(records, range, today),
    muscleActivity: getMuscleActivity(records, customMappings),
  };
}

// GitHub contribution-style calendar columns (Monday-first rows), using local dates.
export function getHeatmapWeeks({ year, month = 1, dailyCounts = {}, today = getLocalDate() }) {
  const start = shiftLocalDate(`${year}-01-01`, -((new Date(year, 0, 1).getDay() + 6) % 7));
  const end = shiftLocalDate(`${year}-12-31`, 6 - ((new Date(year, 11, 31).getDay() + 6) % 7));
  const weeks = [];
  let cursor = start;
  while (cursor <= end) {
    const days = [];
    for (let row = 0; row < 7; row += 1) {
      const date = shiftLocalDate(cursor, row);
      const inYear = date.slice(0, 4) === String(year);
      days.push({
        date,
        count: inYear ? dailyCounts[date] || 0 : 0,
        inYear,
        isFuture: date > today,
        month: Number(date.slice(5, 7)),
      });
    }
    const anchor = days.find((day) => day.inYear)?.date || cursor;
    weeks.push({ start: cursor, days, month: Number(anchor.slice(5, 7)) });
    cursor = shiftLocalDate(cursor, 7);
  }
  return { weeks, focusMonth: month };
}

// Neutral, data-only smart insights for the dashboard.
export function getSmartInsights({
  exercises = [],
  goals = [],
  medalsState = null,
  today = getLocalDate(),
  selectedMonth = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) },
}) {
  const insights = [];
  if (!exercises.length) {
    return ['Log your first workout to unlock insights based on your recorded activity.'];
  }

  const thisWeekStart = getWeekStart(today);
  const lastWeekStart = shiftLocalDate(thisWeekStart, -7);
  const thisWeekDates = new Set(
    exercises.filter((r) => r.date >= thisWeekStart && r.date <= today).map((r) => r.date)
  );
  const lastWeekDates = new Set(
    exercises.filter((r) => r.date >= lastWeekStart && r.date < thisWeekStart).map((r) => r.date)
  );

  insights.push(`You recorded workouts on ${thisWeekDates.size} day${thisWeekDates.size === 1 ? '' : 's'} this week.`);

  if (lastWeekDates.size > 0 || thisWeekDates.size > 0) {
    const diff = thisWeekDates.size - lastWeekDates.size;
    if (diff > 0) {
      insights.push(`You recorded ${diff} more active day${diff === 1 ? '' : 's'} than last week.`);
    } else if (diff < 0) {
      insights.push(`You recorded ${Math.abs(diff)} fewer active day${diff === -1 ? '' : 's'} than last week.`);
    } else {
      insights.push('Your active days this week match last week.');
    }
  }

  const allAnalytics = getCategoryAnalytics(exercises, 'all', { today });
  if (allAnalytics.mostFrequentExercise) {
    const top = allAnalytics.mostFrequentExercise;
    insights.push(`${top.name} is your most frequently logged exercise (${top.entries} entries).`);
  }
  if (allAnalytics.mostLoggedCategory) {
    const cat = allAnalytics.mostLoggedCategory;
    const noun = cat.category === 'Push-ups' ? 'Push-ups are' : `${cat.category} ${cat.category === 'Cardio' ? 'is' : 'are'}`;
    insights.push(`${noun} your most frequently logged category overall (${cat.entries} entries).`);
  }

  const monthPrefix = monthKeyFromParts(selectedMonth.year, selectedMonth.month);
  const monthRecords = exercises.filter((r) => monthKey(r.date) === monthPrefix);
  const monthAnalytics = getCategoryAnalytics(monthRecords, 'all', { today });
  const missingCategories = monthAnalytics.underrepresentedCategories
    .filter((item) => item.sessions === 0)
    .map((item) => item.category);
  if (missingCategories.length && monthRecords.length) {
    const label = missingCategories.length === 1 ? missingCategories[0] : `${missingCategories.slice(0, -1).join(', ')} and ${missingCategories.at(-1)}`;
    insights.push(`You have not recorded any ${label} sessions in ${formatMonthLabel(selectedMonth.year, selectedMonth.month)}.`);
  } else if (monthAnalytics.mostLoggedCategory) {
    const cat = monthAnalytics.mostLoggedCategory;
    insights.push(`Your most frequently logged category in ${formatMonthLabel(selectedMonth.year, selectedMonth.month)} is ${cat.label}.`);
  }

  const monthlyGoals = goals.filter(
    (goal) => goal.period === 'monthly' && monthKey(goal.startDate) <= monthPrefix
  );
  if (monthlyGoals.length) {
    const progresses = monthlyGoals.map((goal) =>
      calculateGoalProgress(goal, exercises, {
        year: selectedMonth.year,
        month: selectedMonth.month,
      })
    );
    const avg = Math.round(progresses.reduce((sum, item) => sum + item.percent, 0) / progresses.length);
    insights.push(`You have logged ${avg}% of your monthly goal${progresses.length === 1 ? '' : 's'}.`);
  }

  const thisMonthMedals = getMedalsUnlockedInMonth(medalsState, selectedMonth.year, selectedMonth.month);
  if (thisMonthMedals.length) {
    insights.push(`You unlocked ${thisMonthMedals.length} medal${thisMonthMedals.length === 1 ? '' : 's'} in ${formatMonthLabel(selectedMonth.year, selectedMonth.month)}.`);
  }

  return insights.slice(0, 5);
}

export function getMonthlySummary({
  exercises = [],
  goals = [],
  medalsState = null,
  xpEntries = [],
  recordsState = {},
  year,
  month,
}) {
  const prefix = monthKeyFromParts(year, month);
  const monthRecords = exercises.filter((record) => monthKey(record.date) === prefix);
  const analytics = getCategoryAnalytics(monthRecords, 'all', { today: getLocalDate() });

  const byExercise = analytics.exerciseDistribution.map((item) => ({
    ...item,
    display: formatAmount(item.total, item.unit),
  }));
  const runningKm = monthRecords
    .filter((record) => record.name === 'Running' && record.unit === 'KM')
    .reduce((sum, record) => sum + Number(record.value || 0), 0);

  const goalCompletions = (xpEntries || []).filter(
    (entry) =>
      (entry.type === 'dailyGoal' || entry.type === 'monthlyGoal') &&
      String(entry.date || '').startsWith(prefix)
  );
  const personalRecords = Object.entries(recordsState || {})
    .filter(([, value]) => String(value?.dateAchieved || '').startsWith(prefix) && value.isNew)
    .map(([key, value]) => ({ key, ...value }));

  return {
    year,
    month,
    label: formatMonthLabel(year, month),
    activeDays: new Set(monthRecords.map((record) => record.date)).size,
    totalEntries: monthRecords.length,
    byExercise,
    runningKm: Math.round(runningKm * 100) / 100,
    goalsCompleted: goalCompletions.length,
    medalsUnlocked: getMedalsUnlockedInMonth(medalsState, year, month),
    xpEarned: getXpInMonth(xpEntries, year, month),
    personalRecords,
    mostFrequentCategory: analytics.mostLoggedCategory,
  };
}

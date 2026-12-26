// Pure calculation helpers. All totals are derived only from saved exercise
// records and are always grouped by unit, so Reps, KM, Minutes and Seconds
// are never added together.

import {
  DEFAULT_WEIGHT_KG,
  getExerciseMet,
  getExercisesByCategory,
  getKmPerHour,
  getSecondsPerRep,
} from './exerciseData.js';

// ---------- Date helpers (local time, no UTC shift) ----------
export function getTodayString() {
  const now = new Date();
  return formatDateString(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function formatDateString(year, month, day) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseDateString(dateString) {
  const [year, month, day] = String(dateString).split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function getDaysInMonth(year, month) {
  // month is 1-12 here
  return new Date(year, month, 0).getDate();
}

export function formatMonthLabel(year, month) {
  // month is 1-12
  return parseDateString(formatDateString(year, month, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortMonth(year, month) {
  return parseDateString(formatDateString(year, month, 1)).toLocaleDateString('en-US', {
    month: 'short',
    year: '2-digit',
  });
}

export function formatDisplayDate(dateString) {
  if (!dateString) return '';
  return parseDateString(dateString).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function shiftMonth(year, month, offset) {
  // month is 1-12
  const date = new Date(year, month - 1 + offset, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

export function isDateInMonth(dateString, year, month) {
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  return String(dateString).startsWith(prefix);
}

// Build a 42-cell calendar grid (6 weeks, Monday first).
export function getMonthCalendarGrid(year, month) {
  const firstDay = new Date(year, month - 1, 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = getDaysInMonth(year, month);
  const prev = shiftMonth(year, month, -1);
  const daysInPrev = getDaysInMonth(prev.year, prev.month);

  const cells = [];
  for (let i = 0; i < 42; i += 1) {
    const dayNumber = i - mondayOffset + 1;
    if (dayNumber < 1) {
      cells.push({
        date: formatDateString(prev.year, prev.month, daysInPrev + dayNumber),
        day: daysInPrev + dayNumber,
        inMonth: false,
      });
    } else if (dayNumber > daysInMonth) {
      const next = shiftMonth(year, month, 1);
      cells.push({
        date: formatDateString(next.year, next.month, dayNumber - daysInMonth),
        day: dayNumber - daysInMonth,
        inMonth: false,
      });
    } else {
      cells.push({
        date: formatDateString(year, month, dayNumber),
        day: dayNumber,
        inMonth: true,
      });
    }
  }
  return cells;
}

// ---------- Summaries ----------
export function createEmptySummary() {
  return {
    records: [],
    byExercise: {}, // key: "name__unit" -> { name, category, unit, total }
    byCategory: {}, // category -> { unit: total }
    totalByUnit: {}, // unit -> total
    activeDays: 0,
  };
}

export function addRecordToSummary(summary, record) {
  const value = Number(record.value) || 0;
  summary.records.push(record);

  const exKey = `${record.name}__${record.unit}`;
  if (!summary.byExercise[exKey]) {
    summary.byExercise[exKey] = {
      name: record.name,
      category: record.category,
      unit: record.unit,
      total: 0,
    };
  }
  summary.byExercise[exKey].total += value;

  if (!summary.byCategory[record.category]) summary.byCategory[record.category] = {};
  summary.byCategory[record.category][record.unit] =
    (summary.byCategory[record.category][record.unit] || 0) + value;

  summary.totalByUnit[record.unit] = (summary.totalByUnit[record.unit] || 0) + value;
  return summary;
}

export function summarizeRecords(records) {
  const summary = createEmptySummary();
  records.forEach((record) => addRecordToSummary(summary, record));
  summary.activeDays = new Set(records.map((record) => record.date)).size;
  return summary;
}

export function getCategoryUnitTotal(summary, category, unit = 'Reps') {
  return summary.byCategory[category]?.[unit] || 0;
}

// Today's totals plus individual / combined exercise breakdowns.
export function calculateDailyTotals(exercises, date = getTodayString()) {
  const records = (exercises || [])
    .filter((record) => record.date === date)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const summary = summarizeRecords(records);
  return {
    date,
    ...summary,
    active: summary.records.length > 0,
    pushups: getCategoryUnitTotal(summary, 'Push-ups', 'Reps'),
    pullups: getCategoryUnitTotal(summary, 'Pull-ups', 'Reps'),
    squats: getCategoryUnitTotal(summary, 'Squats', 'Reps'),
    running: summary.byExercise['Running__KM']?.total || 0,
    walking: summary.byExercise['Walking__KM']?.total || 0,
  };
}

// Monthly totals, daily breakdown map, and active workout day count.
export function calculateMonthlyTotals(exercises, year, month) {
  const records = (exercises || [])
    .filter((record) => isDateInMonth(record.date, year, month))
    .sort((a, b) => b.date.localeCompare(a.date));
  const summary = summarizeRecords(records);

  const daily = {};
  records.forEach((record) => {
    if (!daily[record.date]) {
      daily[record.date] = { date: record.date, records: [], totalByUnit: {}, byCategory: {} };
    }
    daily[record.date].records.push(record);
    daily[record.date].totalByUnit[record.unit] =
      (daily[record.date].totalByUnit[record.unit] || 0) + Number(record.value || 0);
    if (!daily[record.date].byCategory[record.category]) {
      daily[record.date].byCategory[record.category] = {};
    }
    daily[record.date].byCategory[record.category][record.unit] =
      (daily[record.date].byCategory[record.category][record.unit] || 0) +
      Number(record.value || 0);
  });

  Object.values(daily).forEach((day) => {
    day.records.sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
  });

  const daysWithActivity = Object.keys(daily).sort();
  return {
    year,
    month,
    ...summary,
    activeDays: daysWithActivity.length,
    daily,
    daysWithActivity,
  };
}

// ---------- Estimated calorie burn ----------
// kcal = MET × body weight (kg) × duration (hours), where duration is estimated
// from minutes/seconds, distance (km ÷ typical speed) or reps (reps × sec/rep).
export function estimateRecordCalories(record, options = {}) {
  const weightKg = Number(options.weightKg) || DEFAULT_WEIGHT_KG;
  const value = Number(record.value);
  if (!record || !Number.isFinite(value) || value <= 0) return 0;

  const met = getExerciseMet(record.name, record.category, options.customExercises || []);
  let hours = 0;
  if (record.unit === 'Minutes') hours = value / 60;
  else if (record.unit === 'Seconds') hours = value / 3600;
  else if (record.unit === 'KM') hours = value / getKmPerHour(record.name, record.category);
  else if (record.unit === 'Reps') hours = (value * getSecondsPerRep(record.name, record.category)) / 3600;
  else return 0;

  return Math.round(met * weightKg * hours * 10) / 10;
}

export function calculateDailyCalories(exercises, date, options = {}) {
  return Math.round(
    (exercises || [])
      .filter((record) => record.date === date)
      .reduce((sum, record) => sum + estimateRecordCalories(record, options), 0) * 10
  ) / 10;
}

export function calculateMonthlyCalories(exercises, year, month, options = {}) {
  const daily = {};
  let total = 0;
  (exercises || [])
    .filter((record) => isDateInMonth(record.date, year, month))
    .forEach((record) => {
      const kcal = estimateRecordCalories(record, options);
      daily[record.date] = Math.round(((daily[record.date] || 0) + kcal) * 10) / 10;
      total += kcal;
    });
  return {
    total: Math.round(total * 10) / 10,
    daily,
    activeDays: Object.keys(daily).length,
  };
}

export function getDailyCalorieSeries(exercises, year, month, options = {}) {
  const { daily } = calculateMonthlyCalories(exercises, year, month, options);
  return Array.from({ length: getDaysInMonth(year, month) }, (_, index) => {
    const day = index + 1;
    const date = formatDateString(year, month, day);
    return { date, day: String(day), label: `${day}`, value: daily[date] || 0 };
  });
}

export function getMonthlyCalorieSeries(exercises, year, month, options = {}, monthsBack = 5) {
  return Array.from({ length: monthsBack + 1 }, (_, index) => {
    const { year: y, month: m } = shiftMonth(year, month, index - monthsBack);
    return {
      label: formatShortMonth(y, m),
      value: calculateMonthlyCalories(exercises, y, m, options).total,
    };
  });
}

// ---------- Goal progress ----------
// A goal matches records by exercise name OR by category + unit.
// kcal goals sum estimated calories across all matching records regardless of unit.
// Only records dated on/after goal.startDate count toward the goal.
export function goalMatchesRecord(goal, record) {
  if (record.date < goal.startDate) return false;
  if (goal.unit !== 'kcal' && record.unit !== goal.unit) return false;
  if (goal.type === 'category') {
    return record.category === goal.name;
  }
  return record.name.toLowerCase() === goal.name.toLowerCase();
}

export function calculateGoalProgress(goal, exercises, options = {}) {
  const today = getTodayString();
  const date = options.date || today;
  const year = options.year ?? Number(date.slice(0, 4));
  const month = options.month ?? Number(date.slice(5, 7));

  const matching = (exercises || []).filter((record) => {
    if (!goalMatchesRecord(goal, record)) return false;
    if (goal.period === 'daily') return record.date === date;
    return isDateInMonth(record.date, year, month);
  });

  const current =
    goal.unit === 'kcal'
      ? Math.round(
          matching.reduce((sum, record) => sum + estimateRecordCalories(record, options), 0) * 10
        ) / 10
      : matching.reduce((sum, record) => sum + Number(record.value || 0), 0);
  const target = Number(goal.target) || 0;
  const remaining = Math.max(0, target - current);
  const percent = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
  const rawPercent = target > 0 ? Math.round((current / target) * 100) : 0;

  return {
    goal,
    current,
    target,
    remaining,
    percent,
    rawPercent,
    completed: current >= target,
    records: matching,
  };
}

// ---------- Analytics series ----------
export function getDailySeries(exercises, year, month, filter = {}) {
  const days = getDaysInMonth(year, month);
  return Array.from({ length: days }, (_, index) => {
    const day = index + 1;
    const date = formatDateString(year, month, day);
    const total = (exercises || [])
      .filter((record) => {
        if (record.date !== date) return false;
        if (filter.unit && record.unit !== filter.unit) return false;
        if (filter.category && record.category !== filter.category) return false;
        if (filter.name && record.name !== filter.name) return false;
        return true;
      })
      .reduce((sum, record) => sum + Number(record.value || 0), 0);
    return { date, day: String(day), label: `${day}`, value: total };
  });
}

export function getMonthlySeries(exercises, year, month, monthsBack = 5, filter = {}) {
  const result = [];
  for (let i = monthsBack; i >= 0; i -= 1) {
    const { year: y, month: m } = shiftMonth(year, month, -i);
    const total = (exercises || [])
      .filter((record) => {
        if (!isDateInMonth(record.date, y, m)) return false;
        if (filter.unit && record.unit !== filter.unit) return false;
        if (filter.category && record.category !== filter.category) return false;
        if (filter.name && record.name !== filter.name) return false;
        return true;
      })
      .reduce((sum, record) => sum + Number(record.value || 0), 0);
    const activeDays = new Set(
      (exercises || [])
        .filter((r) => isDateInMonth(r.date, y, m))
        .map((r) => r.date)
    ).size;
    result.push({
      key: `${y}-${String(m).padStart(2, '0')}`,
      label: formatShortMonth(y, m),
      month: m,
      year: y,
      value: total,
      activeDays,
    });
  }
  return result;
}

// Categories are split by unit so unlike measurements never appear in one slice.
export function getDistributionSeries(exercises, year, month, customExercises = []) {
  const monthly = (exercises || []).filter((r) => isDateInMonth(r.date, year, month));
  const buckets = {};

  monthly.forEach((record) => {
    const definition = getExercisesByCategory(record.category, customExercises).find(
      (item) => item.name === record.name
    );
    const bucketKey = definition
      ? `${record.category} (${record.unit})`
      : `${record.name} (${record.unit})`;
    if (!buckets[bucketKey]) {
      buckets[bucketKey] = { name: bucketKey, unit: record.unit, category: record.category, value: 0 };
    }
    buckets[bucketKey].value += Number(record.value || 0);
  });

  return Object.values(buckets).sort((a, b) => b.value - a.value);
}

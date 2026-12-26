// Static catalog of built-in exercises and allowed measurement units.
// Every exercise has a fixed unit so repetitions, kilometres, minutes and
// seconds are never added together.

export const UNITS = ['Reps', 'KM', 'Minutes', 'Seconds'];
export const GOAL_UNITS = [...UNITS, 'kcal'];
export const DEFAULT_WEIGHT_KG = 70;

// MET (Metabolic Equivalent of Task) values used to estimate calories burned:
// kcal = MET × body weight (kg) × duration (hours).
// Rep-based entries are converted to an estimated duration using typical pace;
// distance entries are converted using typical speed. These are approximations.
export const EXERCISE_MET = {
  // Push-ups
  'Normal Push-ups': 3.8,
  'Diamond Push-ups': 5.0,
  'Wide Push-ups': 4.0,
  'Incline Push-ups': 3.5,
  'Decline Push-ups': 5.0,
  'Knee Push-ups': 3.0,
  'Archer Push-ups': 6.0,
  // Pull-ups
  'Normal Pull-ups': 6.0,
  'Chin-ups': 5.5,
  'Assisted Pull-ups': 4.5,
  'Wide Grip Pull-ups': 6.0,
  // Squats
  'Normal Squats': 5.0,
  'Sumo Squats': 4.8,
  'Bodyweight Squats': 5.0,
  'Jump Squats': 7.5,
  // Cardio
  Running: 9.8,
  Walking: 4.3,
  Cycling: 7.5,
  Skipping: 8.8,
  // Other Exercises
  Plank: 3.8,
  Crunches: 4.0,
  'Sit-ups': 4.5,
  Lunges: 5.0,
  Burpees: 8.0,
  'Mountain Climbers': 8.0,
  'Jumping Jacks': 7.7,
  'Leg Raises': 4.0,
};

// Typical seconds per repetition for rep-based exercises.
export const SECONDS_PER_REP = {
  'Normal Push-ups': 2.5,
  'Diamond Push-ups': 2.8,
  'Wide Push-ups': 2.5,
  'Incline Push-ups': 2.8,
  'Decline Push-ups': 2.8,
  'Knee Push-ups': 3.0,
  'Archer Push-ups': 3.5,
  'Normal Pull-ups': 3.0,
  'Chin-ups': 3.0,
  'Assisted Pull-ups': 3.5,
  'Wide Grip Pull-ups': 3.0,
  'Normal Squats': 2.5,
  'Sumo Squats': 2.8,
  'Bodyweight Squats': 2.5,
  'Jump Squats': 2.2,
  Skipping: 0.5,
  Crunches: 2.0,
  'Sit-ups': 2.5,
  Lunges: 2.5,
  Burpees: 5.0,
  'Mountain Climbers': 1.0,
  'Jumping Jacks': 0.7,
  'Leg Raises': 2.5,
};

// Typical speed in km/h for distance-based exercises.
export const KM_PER_HOUR = {
  Running: 8.5,
  Walking: 5.0,
  Cycling: 16.0,
};

export const CATEGORY_MET = {
  'Push-ups': 4.0,
  'Pull-ups': 5.5,
  Squats: 5.0,
  Cardio: 6.0,
  'Other Exercises': 4.5,
};

export const CATEGORY_SECONDS_PER_REP = {
  'Push-ups': 2.7,
  'Pull-ups': 3.1,
  Squats: 2.6,
  Cardio: 1.0,
  'Other Exercises': 2.5,
};

export const CATEGORY_KM_PER_HOUR = {
  'Push-ups': 6,
  'Pull-ups': 6,
  Squats: 6,
  Cardio: 8,
  'Other Exercises': 6,
};

export const CATEGORIES = [
  'Push-ups',
  'Pull-ups',
  'Squats',
  'Cardio',
  'Other Exercises',
];

export const DEFAULT_EXERCISES = {
  'Push-ups': [
    { name: 'Normal Push-ups', unit: 'Reps' },
    { name: 'Diamond Push-ups', unit: 'Reps' },
    { name: 'Wide Push-ups', unit: 'Reps' },
    { name: 'Incline Push-ups', unit: 'Reps' },
    { name: 'Decline Push-ups', unit: 'Reps' },
    { name: 'Knee Push-ups', unit: 'Reps' },
    { name: 'Archer Push-ups', unit: 'Reps' },
  ],
  'Pull-ups': [
    { name: 'Normal Pull-ups', unit: 'Reps' },
    { name: 'Chin-ups', unit: 'Reps' },
    { name: 'Assisted Pull-ups', unit: 'Reps' },
    { name: 'Wide Grip Pull-ups', unit: 'Reps' },
  ],
  Squats: [
    { name: 'Normal Squats', unit: 'Reps' },
    { name: 'Sumo Squats', unit: 'Reps' },
    { name: 'Bodyweight Squats', unit: 'Reps' },
    { name: 'Jump Squats', unit: 'Reps' },
  ],
  Cardio: [
    { name: 'Running', unit: 'KM' },
    { name: 'Walking', unit: 'KM' },
    { name: 'Cycling', unit: 'KM' },
    // "Skipping (Count)" is tracked in Reps (count of skips).
    { name: 'Skipping', unit: 'Reps' },
  ],
  'Other Exercises': [
    { name: 'Plank', unit: 'Seconds' },
    { name: 'Crunches', unit: 'Reps' },
    { name: 'Sit-ups', unit: 'Reps' },
    { name: 'Lunges', unit: 'Reps' },
    { name: 'Burpees', unit: 'Reps' },
    { name: 'Mountain Climbers', unit: 'Reps' },
    { name: 'Jumping Jacks', unit: 'Reps' },
    { name: 'Leg Raises', unit: 'Reps' },
  ],
};

// Flat list of built-in exercise options: { name, category, unit, custom: false }
export const BUILTIN_EXERCISE_LIST = Object.entries(DEFAULT_EXERCISES).flatMap(
  ([category, items]) =>
    items.map((item) => ({ ...item, category, custom: false }))
);

// Combine built-in exercises with user-created custom exercises.
export function getAllExercises(customExercises = []) {
  const safeCustom = Array.isArray(customExercises) ? customExercises : [];
  const seen = new Set(BUILTIN_EXERCISE_LIST.map((item) => item.name.toLowerCase()));
  const uniqueCustom = safeCustom
    .filter(
      (item) =>
        item &&
        typeof item.name === 'string' &&
        item.name.trim() &&
        !seen.has(item.name.trim().toLowerCase())
    )
    .map((item) => ({
      name: item.name.trim(),
      category: item.category,
      unit: item.unit,
      custom: true,
      id: item.id,
    }));
  return [...BUILTIN_EXERCISE_LIST, ...uniqueCustom];
}

export function getExercisesByCategory(category, customExercises = []) {
  return getAllExercises(customExercises).filter((item) => item.category === category);
}

export function findExerciseDefinition(name, customExercises = []) {
  return getAllExercises(customExercises).find(
    (item) => item.name.toLowerCase() === String(name || '').trim().toLowerCase()
  );
}

export function formatAmount(value, unit) {
  const num = Number(value) || 0;
  return `${Number(num.toFixed(2))} ${unit}`;
}

export function getExerciseMet(name, category = '', customExercises = []) {
  if (Object.prototype.hasOwnProperty.call(EXERCISE_MET, name)) {
    return EXERCISE_MET[name];
  }
  const custom = (customExercises || []).find(
    (item) => item.name.toLowerCase() === String(name || '').toLowerCase()
  );
  if (custom && Number(custom.met) > 0) return Number(custom.met);
  return CATEGORY_MET[category] || 4.0;
}

export function getSecondsPerRep(name, category = '') {
  return SECONDS_PER_REP[name] || CATEGORY_SECONDS_PER_REP[category] || 2.5;
}

export function getKmPerHour(name, category = '') {
  return KM_PER_HOUR[name] || CATEGORY_KM_PER_HOUR[category] || 6;
}

export function formatCalories(kcal) {
  const value = Number(kcal) || 0;
  return `${value >= 100 ? Math.round(value) : Number(value.toFixed(1))} kcal`;
}

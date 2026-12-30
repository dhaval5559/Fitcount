// Configurable exercise → muscle-group mapping.
// Muscle groups describe which areas an exercise is associated with in logged
// activity only. Nothing here claims anything about strength, size or fitness.

import { BUILTIN_EXERCISE_LIST } from '../utils/exerciseData.js';

export const MUSCLE_GROUPS = [
  { id: 'chest', label: 'Chest', color: '#22C55E' },
  { id: 'triceps', label: 'Triceps', color: '#3B82F6' },
  { id: 'shoulders', label: 'Shoulders', color: '#A855F7' },
  { id: 'back', label: 'Back', color: '#14B8A6' },
  { id: 'biceps', label: 'Biceps', color: '#F59E0B' },
  { id: 'quadriceps', label: 'Quadriceps', color: '#EC4899' },
  { id: 'glutes', label: 'Glutes', color: '#8B5CF6' },
  { id: 'legs', label: 'Legs', color: '#06B6D4' },
  { id: 'calves', label: 'Calves', color: '#84CC16' },
  { id: 'core', label: 'Core', color: '#F97316' },
  { id: 'other', label: 'Other', color: '#6B7280' },
];

export const MUSCLE_BY_ID = Object.fromEntries(MUSCLE_GROUPS.map((group) => [group.id, group]));

// Normalise exercise names so "Standard Push-Up" and "Normal Push-ups" match the
// same default mapping without breaking custom exercise names.
export function normalizeExerciseName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export const DEFAULT_EXERCISE_MUSCLE_MAP = {
  // Push-ups
  'standard push up': ['chest', 'triceps', 'shoulders'],
  'normal push ups': ['chest', 'triceps', 'shoulders'],
  'wide push ups': ['chest', 'shoulders'],
  'diamond push ups': ['triceps', 'chest'],
  'incline push ups': ['chest', 'triceps', 'shoulders'],
  'decline push ups': ['chest', 'triceps', 'shoulders'],
  'knee push ups': ['chest', 'triceps'],
  'archer push ups': ['chest', 'triceps', 'shoulders'],
  // Pull-ups
  'pull up': ['back', 'biceps'],
  'normal pull ups': ['back', 'biceps'],
  'chin ups': ['back', 'biceps'],
  'assisted pull ups': ['back', 'biceps'],
  'wide grip pull ups': ['back', 'shoulders'],
  // Squats
  'squat': ['quadriceps', 'glutes'],
  'normal squats': ['quadriceps', 'glutes'],
  'sumo squats': ['quadriceps', 'glutes'],
  'bodyweight squats': ['quadriceps', 'glutes'],
  'jump squats': ['quadriceps', 'calves', 'glutes'],
  // Cardio
  running: ['legs', 'calves'],
  walking: ['legs', 'calves'],
  cycling: ['quadriceps', 'calves'],
  skipping: ['calves', 'legs'],
  // Other Exercises
  plank: ['core'],
  crunches: ['core'],
  'sit ups': ['core'],
  lunges: ['quadriceps', 'glutes'],
  burpees: ['chest', 'quadriceps', 'core'],
  'mountain climbers': ['core', 'shoulders'],
  'jumping jacks': ['legs', 'shoulders'],
  'leg raises': ['core'],
};

// Fallback by FitCount category for built-in variations not named above.
export const CATEGORY_MUSCLE_MAP = {
  'Push-ups': ['chest', 'triceps', 'shoulders'],
  'Pull-ups': ['back', 'biceps'],
  Squats: ['quadriceps', 'glutes'],
  Cardio: ['legs', 'calves'],
  'Other Exercises': ['core', 'other'],
};

export const CATEGORY_LABELS = {
  'Push-ups': 'Push-ups (pushing)',
  'Pull-ups': 'Pull-ups (pulling)',
  Squats: 'Squats',
  Cardio: 'Cardio',
  'Other Exercises': 'Other Exercises',
};

// Custom overrides are stored in settings.muscleMappings: { [exerciseName]: [muscleId, ...] }
export function getMuscleMapping(name, category = '', customMappings = {}) {
  const normalized = normalizeExerciseName(name);
  const overrides = customMappings && typeof customMappings === 'object' ? customMappings : {};

  if (Object.prototype.hasOwnProperty.call(overrides, name)) {
    const clean = sanitizeMuscleList(overrides[name]);
    if (clean.length) return { muscles: clean, mapped: true, custom: true };
  }
  const direct = overrides[normalized];
  if (direct) {
    const clean = sanitizeMuscleList(direct);
    if (clean.length) return { muscles: clean, mapped: true, custom: true };
  }

  if (Object.prototype.hasOwnProperty.call(DEFAULT_EXERCISE_MUSCLE_MAP, normalized)) {
    return { muscles: DEFAULT_EXERCISE_MUSCLE_MAP[normalized], mapped: true, custom: false };
  }
  // Built-in variations use their category fallback; custom exercises with no
  // mapping are categorised as "Other" and never interrupt analytics.
  const isBuiltIn = BUILTIN_EXERCISE_LIST.some(
    (item) => normalizeExerciseName(item.name) === normalized
  );
  if (isBuiltIn) {
    return { muscles: CATEGORY_MUSCLE_MAP[category] || ['other'], mapped: true, custom: false };
  }
  return { muscles: ['other'], mapped: false, custom: false };
}

export function sanitizeMuscleList(input) {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.filter((id) => Object.prototype.hasOwnProperty.call(MUSCLE_BY_ID, id)))];
}

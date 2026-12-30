// Configurable medal catalog, tiers and XP reward constants.
// All milestones are app achievements (recorded participation), not training advice.

export const MEDAL_TIERS = {
  bronze: {
    label: 'Bronze',
    rank: 1,
    light: '#F7D6AE',
    mid: '#CC7F3B',
    dark: '#794318',
    rim: '#E9A96A',
    ribbonA: '#B45B24',
    ribbonB: '#7C3510',
    glow: 'rgba(204, 127, 59, 0.38)',
  },
  silver: {
    label: 'Silver',
    rank: 2,
    light: '#FFFFFF',
    mid: '#BCC6D3',
    dark: '#5C6878',
    rim: '#E5ECF4',
    ribbonA: '#64748B',
    ribbonB: '#334155',
    glow: 'rgba(188, 198, 211, 0.36)',
  },
  gold: {
    label: 'Gold',
    rank: 3,
    light: '#FFF6C2',
    mid: '#E5B332',
    dark: '#8C5B07',
    rim: '#FFE082',
    ribbonA: '#C88912',
    ribbonB: '#875005',
    glow: 'rgba(229, 179, 50, 0.42)',
  },
  platinum: {
    label: 'Platinum',
    rank: 4,
    light: '#F2FDFF',
    mid: '#A9D0E0',
    dark: '#4D7288',
    rim: '#DCF6FF',
    ribbonA: '#3E92A8',
    ribbonB: '#1B556B',
    glow: 'rgba(169, 208, 224, 0.44)',
  },
  diamond: {
    label: 'Diamond',
    rank: 5,
    light: '#FFFFFF',
    mid: '#7DD3FC',
    dark: '#2563EB',
    rim: '#C9F2FF',
    ribbonA: '#4F46E5',
    ribbonB: '#1D4ED8',
    glow: 'rgba(125, 211, 252, 0.5)',
  },
};

export const MEDAL_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'earned', label: 'Earned' },
  { id: 'locked', label: 'Locked' },
  { id: 'consistency', label: 'Consistency' },
  { id: 'milestones', label: 'Milestones' },
  { id: 'personal', label: 'Personal Records' },
];

// Every requirement is a configurable constant; `metric` is evaluated by achievementEngine.js.
export const MEDAL_REQUIREMENTS = {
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
};

export const MEDALS = [
  // ---- Consistency ----
  {
    id: 'first-step',
    name: 'First Step',
    tier: 'bronze',
    category: 'consistency',
    icon: 'footsteps',
    metric: 'activeDays',
    target: 1,
    description: 'Your first logged workout — the beginning of your FitCount journey.',
    requirement: 'Record your first workout',
  },
  {
    id: 'consistent-start',
    name: 'Consistent Start',
    tier: 'bronze',
    category: 'consistency',
    icon: 'spark',
    metric: 'longestStreak',
    target: MEDAL_REQUIREMENTS.consecutive3,
    description: 'Three consecutive active calendar days in a row.',
    requirement: '3 consecutive active days',
  },
  {
    id: 'week-warrior',
    name: 'Week Warrior',
    tier: 'silver',
    category: 'consistency',
    icon: 'shield',
    metric: 'longestStreak',
    target: MEDAL_REQUIREMENTS.consecutive7,
    description: 'Seven consecutive active calendar days in a row.',
    requirement: '7 consecutive active days',
  },
  {
    id: 'consistency-master',
    name: 'Consistency Master',
    tier: 'gold',
    category: 'consistency',
    icon: 'laurel',
    metric: 'longestStreak',
    target: MEDAL_REQUIREMENTS.consecutive14,
    description: 'Fourteen consecutive active calendar days in a row.',
    requirement: '14 consecutive active days',
  },
  {
    id: 'monthly-champion',
    name: 'Monthly Champion',
    tier: 'platinum',
    category: 'consistency',
    icon: 'crown',
    metric: 'longestStreak',
    target: MEDAL_REQUIREMENTS.consecutive30,
    description: 'Thirty consecutive active calendar days in a row.',
    requirement: '30 consecutive active days',
  },
  {
    id: 'century-club',
    name: 'Century Club',
    tier: 'diamond',
    category: 'consistency',
    icon: 'hundred',
    metric: 'activeDays',
    target: MEDAL_REQUIREMENTS.cumulativeActiveDays,
    description: 'One hundred cumulative active days recorded over time.',
    requirement: '100 cumulative active days',
  },

  // ---- Workout milestones ----
  {
    id: 'pushup-starter',
    name: 'Push-Up Starter',
    tier: 'bronze',
    category: 'milestones',
    icon: 'pushup',
    metric: 'pushupsReps',
    target: MEDAL_REQUIREMENTS.pushupsStarter,
    unit: 'Reps',
    description: '50 cumulative push-up repetitions recorded across all variations.',
    requirement: '50 cumulative push-ups',
  },
  {
    id: 'pushup-champion',
    name: 'Push-Up Champion',
    tier: 'gold',
    category: 'milestones',
    icon: 'dumbbell',
    metric: 'pushupsReps',
    target: MEDAL_REQUIREMENTS.pushupsChampion,
    unit: 'Reps',
    description: '500 cumulative push-up repetitions recorded across all variations.',
    requirement: '500 cumulative push-ups',
  },
  {
    id: 'pushup-legend',
    name: 'Push-Up Legend',
    tier: 'diamond',
    category: 'milestones',
    icon: 'bolt',
    metric: 'pushupsReps',
    target: MEDAL_REQUIREMENTS.pushupsLegend,
    unit: 'Reps',
    description: '1,000 cumulative push-up repetitions recorded across all variations.',
    requirement: '1,000 cumulative push-ups',
  },
  {
    id: 'squat-champion',
    name: 'Squat Champion',
    tier: 'gold',
    category: 'milestones',
    icon: 'squat',
    metric: 'squatsReps',
    target: MEDAL_REQUIREMENTS.squatsChampion,
    unit: 'Reps',
    description: '500 cumulative squat repetitions recorded across all variations.',
    requirement: '500 cumulative squats',
  },
  {
    id: 'pullup-champion',
    name: 'Pull-Up Champion',
    tier: 'gold',
    category: 'milestones',
    icon: 'pullup',
    metric: 'pullupsReps',
    target: MEDAL_REQUIREMENTS.pullupsChampion,
    unit: 'Reps',
    description: '100 cumulative pull-up repetitions recorded across all variations.',
    requirement: '100 cumulative pull-ups',
  },
  {
    id: 'distance-explorer',
    name: 'Distance Explorer',
    tier: 'silver',
    category: 'milestones',
    icon: 'compass',
    metric: 'distanceKm',
    target: MEDAL_REQUIREMENTS.distanceExplorerKm,
    unit: 'KM',
    description: '10 cumulative kilometres logged across running, walking or cycling.',
    requirement: '10 cumulative km recorded',
  },
  {
    id: 'fitness-explorer',
    name: 'Fitness Explorer',
    tier: 'silver',
    category: 'milestones',
    icon: 'compassStar',
    metric: 'distinctExercises',
    target: MEDAL_REQUIREMENTS.exerciseTypes,
    description: 'Five different exercise types recorded in your workout history.',
    requirement: 'Record 5 different exercise types',
  },
  {
    id: 'all-rounder',
    name: 'All Rounder',
    tier: 'platinum',
    category: 'milestones',
    icon: 'orbit',
    metric: 'distinctCategories',
    target: MEDAL_REQUIREMENTS.categories,
    description: 'Workouts recorded across four different supported exercise categories.',
    requirement: 'Record exercises across 4 categories',
  },

  // ---- Personal achievements ----
  {
    id: 'goal-crusher',
    name: 'Goal Crusher',
    tier: 'silver',
    category: 'personal',
    icon: 'target',
    metric: 'dailyGoalCompleted',
    target: 1,
    description: 'Completed a daily goal based on your recorded workouts.',
    requirement: 'Complete a daily goal',
  },
  {
    id: 'monthly-mission',
    name: 'Monthly Mission',
    tier: 'gold',
    category: 'personal',
    icon: 'flag',
    metric: 'monthlyGoalCompleted',
    target: 1,
    description: 'Completed a monthly goal based on your recorded workouts.',
    requirement: 'Complete a monthly goal',
  },
  {
    id: 'record-breaker',
    name: 'Record Breaker',
    tier: 'platinum',
    category: 'personal',
    icon: 'trophy',
    metric: 'personalRecordSet',
    target: 1,
    description: 'Set a new personal record in your recorded activity.',
    requirement: 'Achieve a new personal record',
  },
  {
    id: 'comeback-medal',
    name: 'Comeback Medal',
    tier: 'bronze',
    category: 'personal',
    icon: 'phoenix',
    metric: 'comebackWorkout',
    target: 1,
    description: 'Logged a workout after at least 3 consecutive inactive days.',
    requirement: 'Workout after at least 3 inactive days',
  },
];

export const MEDAL_BY_ID = Object.fromEntries(MEDALS.map((medal) => [medal.id, medal]));

export const XP_REWARDS = {
  workout: 10,
  dailyGoal: 25,
  monthlyGoal: 100,
  medal: 30,
  personalRecord: 40,
};

export const LEVEL_TITLES = [
  'Beginner',
  'Explorer',
  'Active',
  'Consistent',
  'Achiever',
];

// Cumulative XP needed to reach a level. Level 1 starts at 0 XP.
export function xpRequiredForLevel(level) {
  if (level <= 1) return 0;
  let total = 0;
  for (let current = 2; current <= level; current += 1) {
    total += 100 + (current - 2) * 50;
  }
  return total;
}

export function getLevelTitle(level) {
  if (level <= LEVEL_TITLES.length) return LEVEL_TITLES[level - 1];
  const tier = Math.floor((level - 1) / 5);
  const suffixes = ['Trailblazer', 'Vanguard', 'Champion', 'Legend', 'Master'];
  return `Tier ${tier + 1} ${suffixes[(tier - 1) % suffixes.length]}`;
}

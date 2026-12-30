-- FitCount -> Neon PostgreSQL migration.
-- Safe to run more than once; existing workouts and goals rows are preserved.
-- Run this in the Neon SQL Editor before enabling the Vercel API.

ALTER TABLE workouts
  ADD COLUMN IF NOT EXISTS client_id TEXT,
  ADD COLUMN IF NOT EXISTS category VARCHAR(100),
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS migration_key TEXT;

ALTER TABLE goals
  ADD COLUMN IF NOT EXISTS client_id TEXT,
  ADD COLUMN IF NOT EXISTS type VARCHAR(20),
  ADD COLUMN IF NOT EXISTS category VARCHAR(100),
  ADD COLUMN IF NOT EXISTS unit VARCHAR(20),
  ADD COLUMN IF NOT EXISTS start_date DATE,
  ADD COLUMN IF NOT EXISTS migration_key TEXT;

-- Normalize legacy columns from the older FitCount schema.
UPDATE workouts
SET category = CASE
      WHEN category IN ('Push-ups', 'Pull-ups', 'Squats', 'Cardio', 'Other Exercises') THEN category
      ELSE 'Other Exercises'
    END,
    unit = CASE
      WHEN LOWER(COALESCE(unit, '')) IN ('reps', 'rep') THEN 'Reps'
      WHEN LOWER(COALESCE(unit, '')) IN ('km', 'kilometers', 'kilometres') THEN 'KM'
      WHEN LOWER(COALESCE(unit, '')) IN ('minutes', 'minute', 'min') THEN 'Minutes'
      WHEN LOWER(COALESCE(unit, '')) IN ('seconds', 'second', 'sec') THEN 'Seconds'
      ELSE 'Reps'
    END,
    notes = COALESCE(notes, ''),
    client_id = COALESCE(NULLIF(client_id, ''), 'legacy_workout_' || id::text)
WHERE category IS NULL
   OR category NOT IN ('Push-ups', 'Pull-ups', 'Squats', 'Cardio', 'Other Exercises')
   OR LOWER(COALESCE(unit, '')) NOT IN ('reps', 'rep', 'km', 'kilometers', 'kilometres', 'minutes', 'minute', 'min', 'seconds', 'second', 'sec')
   OR notes IS NULL
   OR client_id IS NULL
   OR client_id = '';

UPDATE goals
SET type = CASE WHEN LOWER(COALESCE(type, '')) = 'category' THEN 'category' ELSE 'exercise' END,
    category = CASE
      WHEN category IN ('Push-ups', 'Pull-ups', 'Squats', 'Cardio', 'Other Exercises') THEN category
      ELSE 'Other Exercises'
    END,
    unit = CASE
      WHEN LOWER(COALESCE(unit, '')) IN ('reps', 'rep') THEN 'Reps'
      WHEN LOWER(COALESCE(unit, '')) IN ('km', 'kilometers', 'kilometres') THEN 'KM'
      WHEN LOWER(COALESCE(unit, '')) IN ('minutes', 'minute', 'min') THEN 'Minutes'
      WHEN LOWER(COALESCE(unit, '')) IN ('seconds', 'second', 'sec') THEN 'Seconds'
      WHEN LOWER(COALESCE(unit, '')) = 'kcal' THEN 'kcal'
      ELSE 'Reps'
    END,
    period = CASE WHEN LOWER(COALESCE(period, '')) = 'daily' THEN 'daily' ELSE 'monthly' END,
    start_date = COALESCE(start_date, CURRENT_DATE),
    client_id = COALESCE(NULLIF(client_id, ''), 'legacy_goal_' || id::text)
WHERE type IS NULL
   OR type NOT IN ('category', 'exercise')
   OR category IS NULL
   OR category NOT IN ('Push-ups', 'Pull-ups', 'Squats', 'Cardio', 'Other Exercises')
   OR LOWER(COALESCE(unit, '')) NOT IN ('reps', 'rep', 'km', 'kilometers', 'kilometres', 'minutes', 'minute', 'min', 'seconds', 'second', 'sec', 'kcal')
   OR period IS NULL
   OR period NOT IN ('daily', 'monthly')
   OR start_date IS NULL
   OR client_id IS NULL
   OR client_id = '';

ALTER TABLE workouts ALTER COLUMN client_id SET NOT NULL;
ALTER TABLE goals ALTER COLUMN client_id SET NOT NULL;

-- client_id gives every browser record a stable string ID;
-- migration_key prevents duplicate inserts when migrating or retrying.
CREATE UNIQUE INDEX IF NOT EXISTS workouts_client_id_key ON workouts (client_id);
CREATE UNIQUE INDEX IF NOT EXISTS goals_client_id_key ON goals (client_id);
CREATE UNIQUE INDEX IF NOT EXISTS workouts_migration_key_key ON workouts (migration_key);
CREATE UNIQUE INDEX IF NOT EXISTS goals_migration_key_key ON goals (migration_key);

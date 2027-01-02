# FitCount — Fitness Counter & Monthly Goal Tracker

FitCount is a modern, responsive personal fitness tracking web application built with React and Vite. Log workouts manually, monitor daily and monthly totals, set your own daily or monthly goals, build a daily workout streak, earn collectible medals and XP, track personal records and workout analytics, and keep full control of your data with full JSON backup and CSV export.

**No login. No signup. No password.** The app opens directly on the Dashboard, saves instantly in your browser's LocalStorage, and optionally syncs privately to Supabase (PostgreSQL + Anonymous Auth + RLS) when environment variables are configured. Without Supabase configuration, the app continues to work locally exactly as before.

---

## Features

- **Dashboard**: Daily Workout Streak card at the top, Today's Push-ups, Pull-ups, Squats, Running KM, Walking KM and estimated kcal burned; selected month and year; monthly totals, active workout days and monthly estimated burn; monthly goal progress; individual exercise totals (with estimated kcal) and combined category totals where units match; recent activities; workout calendar; quick add button.
- **Daily Workout Streak System**: Calendar-day streak tracking (like Duolingo / GitHub contribution streaks) with flame animation, current and longest streaks, Active/Pending/Broken status, Monday–Sunday activity indicators, dynamic motivational messages and a live local-midnight countdown. Recalculated from saved exercise records on startup, refresh, add, edit, delete, restore and local date change.
- **Manual Exercise Entry**: Category, exercise type, value, date (defaults to today, past dates supported), optional notes, edit and delete with confirmation. Supports multiple entries per date and decimal values for KM, Minutes and Seconds.
- **Custom Exercises**: Create your own exercise with a name, category, unit (Reps, KM, Minutes or Seconds) and optional intensity (MET) for calorie estimates.
- **Monthly Tracker**: Select any month/year with previous/next buttons, monthly summary, individual breakdown, combined Push-ups/Pull-ups/Squats, Running/Walking/Cycling KM, estimated monthly kcal burn, active workout days, daily activity calendar and date-wise history.
- **Goals**: Create personal daily or monthly goals for a specific exercise or a whole category (with unit, or **kcal** for estimated calorie burn). Progress bars, circular progress indicators, completed/remaining amounts and percentages recalculate automatically.
- **Estimated Calorie Burn**: Every entry shows an estimated kcal value using a MET-based formula (`MET × body weight × estimated duration`) and a configurable body weight in Settings. Reps and distances are converted to duration using typical pace/speed; the result is an approximation, not medical advice.
- **Analytics (Recharts)**: Daily exercise chart, monthly push-up/pull-up/squat comparison, running distance chart, walking distance chart, daily and monthly estimated calorie burn charts, category distribution, monthly activity trends and goal progress chart — with month, year and exercise filters and correct units on every chart.
- **Medal Showcase (`/badges`)**: Original metallic Bronze, Silver, Gold, Platinum and Diamond medals with layered rings, ribbons, unique center icons, locked grayscale state with lock icon, category/earned/locked filters, progress toward configurable requirements, medal detail modal and an unlock animation (sequential celebration, shine, particles, mute toggle and replay). Respects `prefers-reduced-motion`.
- **XP & Levels**: Deduplicated XP rewards with stable IDs for workouts, daily/monthly goals, personal records and medals; level progression card shown on Dashboard and Badges. XP reflects recorded participation only.
- **Personal Records (`/records`)**: Per-exercise personal records with current, previous, date achieved, improvement and `New` badges; compatible-unit comparisons only. Earned medals and XP are kept after edits or deletes while live record values recalculate.
- **Muscle-Group & Category Analytics**: 7-day / 30-day / all-time switch, SVG body silhouette chart coloured by logged activity, neutral descriptive muscle-group breakdown, unmapped-exercise fallback to "Other" and editable custom muscle mappings in Settings.
- **Activity Heatmap**: GitHub-style local-date year heatmap with intensity levels, month/year navigation and daily entry counts.
- **Smart Insights & Monthly Summary**: Short descriptive insights based on your logged data on the Dashboard, plus an at-a-glance monthly summary (active days, entries, XP, medals and records set) in Monthly Tracker.
- **History**: Search, exact-date filter, month/year filter, date sorting, date-wise grouping, estimated kcal per entry and filtered total, edit and delete.
- **Calendar**: Highlights workout days and shows that day's exercises when clicked.
- **Backup & Restore**: Schema v2 full JSON backup (including streak data, medals, XP, personal records, settings and custom muscle mappings), import and validate a backup (v1 backups remain compatible) with confirmation, export history as CSV, and reset data with a warning.
- **Theme**: Dark mode by default (#10131A background, #1C222C cards, #22C55E green, #3B82F6 blue) with an optional light mode. On mobile, a floating iOS 26-style Liquid Glass capsule navigation bar (`MobileLiquidNav.js` + `MobileLiquidNav.css`) with a draggable sliding active glass indicator; Badges, Records, History and Settings live in the accessible More menu. Desktop keeps the existing sidebar unchanged.

> Measurements are **never mixed**: repetitions, kilometres, minutes and seconds always have separate totals and chart units. Category totals combine only records with matching units.

> The streak, medals, XP, insights and analytics only describe **what you recorded**. They are not medical advice, a fitness assessment or a recommendation to exercise every day.

---

## Technology Stack

- React 18 + Vite 6 (`.js` files with JSX, configured in `vite.config.js`)
- React Router DOM 6
- Recharts 2
- React Icons 5
- CSS with theme variables and CSS-only animations (no extra animation packages)
- Browser LocalStorage (instant offline-first cache)
- Supabase (`@supabase/supabase-js`) — PostgreSQL, Anonymous Auth and Row Level Security, optional via environment variables

---

## Local Installation

Requirements: [Node.js](https://nodejs.org/) 18+ and npm.

```bash
git clone <your-repository-url>
cd fitcount
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

### Production build

```bash
npm run build
npm run preview
```

The production files are generated in `dist/`.

---

## LocalStorage Persistence

| Key | Contents |
| --- | --- |
| `fitcount_exercises` | All manually logged exercise records with unique IDs |
| `fitcount_goals` | All user-created daily and monthly goals |
| `fitcount_custom_exercises` | User-created custom exercises |
| `fitcount_settings` | Theme preference, body weight (kg) and other settings |
| `fitcount_streak` | `{ currentStreak, longestStreak, lastWorkoutDate, workoutDates }` |
| `fitcount_achievements` | `{ version, medals, xp: { entries }, records }` — earned medals, deduplicated XP ledger and personal records |

Data is read on startup using `JSON.parse()` and written using `JSON.stringify()`. Nothing is ever cleared or reset during initialization. Adding a record appends a new unique entry, editing updates only the selected ID, and deleting removes only the selected ID. Previous months' records stay saved. Earned medals and XP history are preserved once awarded; live personal-record values recalculate from saved entries.

**Important:** LocalStorage is always the instant, offline-first cache. When Supabase is configured, FitCount automatically creates one persistent anonymous account (no login screen) and syncs your data privately to your own Supabase project under `auth.uid()`-enforced RLS policies. Without Supabase configuration, data stays in this browser only; create a JSON backup before clearing browser data or changing devices.

All LocalStorage access goes through the single facade `src/services/storageService.js` (`getExercises`, `addExercise`, `updateExercise`, `deleteExercise`, `getGoals`, `saveGoals`, `getAchievements`, `saveAchievements`, `getMuscleMappings`, `saveMuscleMapping`, `createFullBackup`, `validateFullBackup`, `restoreFullBackup`, `clearAllFull`, `recoverFromLocalBackup`), which reuses the pure utility modules `src/utils/storage.js`, `src/utils/calculations.js`, `src/utils/streak.js`, `src/utils/dateUtils.js`, `src/utils/xpEngine.js`, `src/utils/achievementEngine.js` and `src/utils/analyticsEngine.js`, shared across pages through `src/context/FitnessContext.js`.

### How calorie estimates are calculated

`kcal = MET × body weight (kg) × duration (hours)`.

| Input unit | Estimated duration |
| --- | --- |
| Minutes / Seconds | Entered duration |
| KM | Distance ÷ typical exercise speed (e.g. Running 8.5 km/h, Walking 5 km/h, Cycling 16 km/h) |
| Reps | Reps × typical seconds per rep for that exercise |

Set your body weight in **Settings → Calorie Estimation** (default 70 kg). Custom exercises fall back to their category's MET and pace unless you provide a custom MET value. Estimates are approximate and vary with intensity, fitness level and form.

---

## How the Daily Workout Streak Works

Streak data lives under `fitcount_streak`:

```json
{
  "currentStreak": 5,
  "longestStreak": 12,
  "lastWorkoutDate": "2026-12-28",
  "workoutDates": [
    "2026-12-24",
    "2026-12-25",
    "2026-12-26",
    "2026-12-27",
    "2026-12-28"
  ]
}
```

### Rules

- A valid saved exercise record dated **on or before the user's local calendar date** qualifies. Future dates never count.
- One or more workouts on the same local calendar day count **once** (no duplicate dates).
- A workout on the next consecutive local calendar day increases `currentStreak` by 1.
- Missing a calendar day sets `currentStreak` to 0; the next qualifying workout starts a new 1-day streak.
- `longestStreak` is maintained separately and is **never decreased automatically**, even if old records are edited or deleted.
- Editing or deleting entries recalculates `currentStreak`, `workoutDates` and `lastWorkoutDate` from the remaining valid records.
- All dates use local time (`getFullYear()`, `getMonth()`, `getDate()`), not UTC `toISOString()`, so midnight, DST, month-end and year-end are correct.

### Status and dashboard card

| Status | Meaning | Display |
| --- | --- | --- |
| Active | At least one workout saved for today | `Today's Status: Workout Completed`, `Today's streak secured! 🔥` |
| Pending | Streak is alive from yesterday but today's workout is not logged yet | `Today's Status: Pending`, live countdown to local midnight (`08h 25m 30s`) |
| Broken | A previous calendar day was missed (or no workouts yet) | `Today's Status: Broken`, `Start a new streak today!` |

The Dashboard streak card shows a flame icon, current streak, longest streak, status, motivational message, seven Monday–Sunday activity indicators (orange flame = completed, grey circle = no workout, highlighted border = today) and the countdown. A lightweight 1-second timer updates only the countdown and checks for a local date change; streaks are recalculated only when the date actually changes or records are modified.

Motivational messages: 0 days → *Start your workout streak today!*; 1–2 → *Great start! Keep going!*; 3–6 → *You are building consistency!*; 7–13 → *One week or more of consistency!*; 14–29 → *Amazing consistency!*; 30+ → *Incredible workout streak!*

### Startup, migration and persistence

1. On startup, `checkExpiredStreak()` loads `fitcount_streak`, checks for missed calendar days, recalculates current and longest streaks and saves the normalized data.
2. Existing users with saved `fitcount_exercises` but no `fitcount_streak` key are migrated safely from their historical exercise dates without changing any exercise records.
3. Every add, edit, delete, JSON restore and reset updates streak data consistently. JSON backups include `streak`; older backups without it are migrated from their exercise dates.
4. Browsers that used the temporary database build keep a `fitcount_migration_backup` snapshot. On startup, any missing or empty `fitcount_exercises`, `fitcount_goals` or `fitcount_custom_exercises` key is filled from that backup; existing records are never overwritten and the backup key is never deleted.
5. When Supabase is configured, the first visit creates one anonymous Supabase session (persisted in `fitcount_supabase_auth`) and safely uploads existing LocalStorage data once, verifying every row before marking migration complete. Later visits restore that same session; the original `fitcount_migration_backup` key is preserved until a verified reset. Offline edits remain in LocalStorage and sync automatically when connectivity returns, never overwriting newer database rows.

---

## Backup & Restore Guide

1. Go to **Settings → Backup & Restore**.
2. Click **Export JSON Backup** to download a schema v2 `.json` file containing exercises, goals, custom exercises, streak data, medals, XP, personal records, preferences (including sound mute) and custom muscle mappings.
3. To restore, click **Import JSON Backup**, choose a previously exported file, review the validated record counts and confirm replacement. Backups from earlier versions (v1, without achievements) are also accepted and their achievements are recomputed from the restored workouts.
4. To export just your logged workouts as a spreadsheet, click **Export History as CSV**.
5. **Reset All Fitness Data** asks for confirmation and clears fitness data (including streak, medals, XP and personal records), keeping your theme, weight and sound preferences.

---

## Deployment to GitHub

1. Create a new repository on [GitHub](https://github.com/new) (for example `fitcount`).
2. In the project folder:
   ```bash
   git init
   git add .
   git commit -m "Initial FitCount release"
   git branch -M main
   git remote add origin https://github.com/<your-username>/fitcount.git
   git push -u origin main
   ```
3. `.gitignore` excludes `node_modules`, `dist` and local environment files.

---

## Deployment to Vercel

1. Sign in to [Vercel](https://vercel.com/) and click **Add New → Project**.
2. Import your `fitcount` GitHub repository.
3. Vercel auto-detects Vite. Verify:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Set the two optional Supabase environment variables (see [Supabase Setup](#supabase-backend-setup)) — never set `service_role` or database passwords in Vercel. Click **Deploy**.
5. `vercel.json` includes a schema-valid SPA rewrite (`/((?!api/).*)` → `/index.html`, with Vercel's built-in filesystem check first) so refreshing any route such as `/analytics`, `/badges`, `/records` or `/monthly` never shows a 404. No serverless functions are required.
6. LocalStorage (including `fitcount_streak` and `fitcount_achievements`) works normally on the deployed HTTPS URL and stays available offline; when Supabase is configured it syncs to the user's private anonymous account. Use JSON backup to move data manually between accounts/devices.

---

## Supabase Backend Setup

Full step-by-step instructions are in [`supabase/README.md`](supabase/README.md).

1. Create a Supabase project and enable **Authentication → Providers → Anonymous → Anonymous Sign-Ins**.
2. Run [`supabase/migrations/initial_schema.sql`](supabase/migrations/initial_schema.sql) in the Supabase SQL Editor. It creates `profiles`, `workouts`, `goals`, `achievements` and `user_progress` with indexes, `updated_at` triggers and strict `auth.uid()` RLS policies for select/insert/update/delete.
3. Copy `.env.example` to `.env.local` and set:
   ```env
   VITE_SUPABASE_URL=https://<your-project>.supabase.co
   VITE_SUPABASE_ANON_KEY=<publishable-key-or-legacy-anon-key>
   ```
   Set the same two variables in **Vercel → Project → Settings → Environment Variables** (Production, Preview, Development) and redeploy. Only the public Publishable/anon key is used in the browser; never expose `service_role` keys.

Alternative using Vercel CLI:

```bash
npm i -g vercel
vercel
vercel --prod
```

---

## Testing

Run the automated tests:

```bash
npm test
```

`tests/fitcount.test.js`, `tests/streak.test.js` and `tests/gamification.test.js` cover 36 scenarios including exercise totals, goals, calorie estimates, backup/restore, streak logic and 15 gamification/analytics scenarios:

1. New user → no medals, XP, records or streak, plus an empty-state insight.
2. First workout → `First Step` medal, first personal record and unique XP entries.
3. Consecutive local days → 3-day and 7-day streak medals.
4. Simultaneous medals → all returned once and granted once.
5. Repeated syncs → no duplicate XP for workouts, goals or medals.
6. Personal records → current, previous, improvement and date with no mixed units.
7. Edit/delete → earned medals and XP kept while live PR values refresh.
8. Unmapped custom exercises → "Other" fallback and editable custom mappings.
9. 7d/30d/all analytics with neutral, descriptive language.
10. Monday-first local-date heatmap with daily entry counts.
11. Smart insights across month/year boundaries.
12. Monthly summary attributing XP, medals and records to the correct month.
13. Schema v2 backup round-trip and v1 compatibility.
14. Simulated reload persistence with no duplicate achievements.
15. Full reset preserving preferences and non-destructive local backup recovery.

Time-dependent tests use an injectable clock (`{ now: Date }`, `{ clock: () => Date }` or `setStreakClock()`), so no real-time waiting is needed.

### Manual browser checklist

1. Open the app — Dashboard loads directly with the streak card showing `0 Day Streak`.
2. Add a workout for today — streak becomes `1 Day Streak`, `Active`, `Today's streak secured! 🔥`, today's weekday shows 🔥.
3. Add another workout today — streak stays `1`, only one date in `fitcount_streak.workoutDates`.
4. Refresh and reopen the browser — streak and records remain saved.
5. Delete all of today's workouts — current streak falls back to yesterday's run (or 0) and longest stays saved.
6. Add a future-dated workout — streak does not change.
7. Change your computer's local date forward by one day and reload — pending streak shows countdown; after another missed day, current resets to 0 while longest remains.
8. In Settings, export JSON, reset, then restore — streak and workout dates come back.
9. Toggle dark/light theme and check the streak card at desktop and 320–430px mobile widths.
10. Add a workout and watch the sequential medal unlock animation; use Continue, mute/unmute and Replay from the Badges detail modal.
11. Check the Badges filters, Personal Records, 7d/30d/all muscle chart, heatmap, Smart Insights and Monthly Summary.
12. In Settings, toggle achievement sound, add a custom muscle mapping, export a schema v2 JSON backup, reset and restore it.
13. Repeat on the deployed Vercel URL.

---

## Project Structure

```text
fitcount/
├── public/
├── src/
│   ├── components/
│   │   ├── AchievementUnlock.js
│   │   ├── ActivityHeatmap.js
│   │   ├── Calendar.js
│   │   ├── Charts.js
│   │   ├── ConfirmDialog.js
│   │   ├── ExerciseBreakdown.js
│   │   ├── ExerciseForm.js
│   │   ├── GoalCard.js
│   │   ├── LevelCard.js
│   │   ├── MedalArt.js
│   │   ├── MedalCard.js
│   │   ├── MedalDetail.js
│   │   ├── MobileLiquidNav.css
│   │   ├── MobileLiquidNav.js
│   │   ├── MonthlySummary.js
│   │   ├── MuscleActivityChart.js
│   │   ├── Navbar.js
│   │   ├── PersonalRecords.js
│   │   ├── ProgressBar.js
│   │   ├── Sidebar.js
│   │   ├── SmartInsights.js
│   │   ├── StreakCard.js
│   │   ├── SummaryCard.js
│   │   └── Toast.js
│   ├── context/
│   │   └── FitnessContext.js
│   ├── data/
│   │   ├── exerciseMapping.js
│   │   └── medals.js
│   ├── pages/
│   │   ├── AddExercise.js
│   │   ├── Analytics.js
│   │   ├── Badges.js
│   │   ├── Dashboard.js
│   │   ├── Goals.js
│   │   ├── History.js
│   │   ├── MonthlyTracker.js
│   │   ├── Records.js
│   │   └── Settings.js
│   ├── services/
│   │   └── storageService.js
│   ├── styles/
│   │   └── gamification.css
│   ├── utils/
│   │   ├── achievementEngine.js
│   │   ├── analyticsEngine.js
│   │   ├── calculations.js
│   │   ├── dateUtils.js
│   │   ├── exerciseData.js
│   │   ├── storage.js
│   │   ├── streak.js
│   │   └── xpEngine.js
│   ├── App.js
│   ├── App.css
│   ├── index.css
│   └── main.js
├── tests/
│   ├── fitcount.test.js
│   ├── gamification.test.js
│   └── streak.test.js
├── index.html
├── package.json
├── vite.config.js
├── vercel.json
└── README.md
```

# FitCount — Fitness Counter & Monthly Goal Tracker

FitCount is a modern, responsive personal fitness tracking web application built with React and Vite. Log workouts manually, monitor daily and monthly totals, set your own daily or monthly goals, build a daily workout streak, explore charts, and keep full control of your data with JSON backup and CSV export.

**No login. No signup. No backend. No Firebase. No paid API.** The app opens directly on the Dashboard and all data is saved permanently in your browser's LocalStorage.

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
- **History**: Search, exact-date filter, month/year filter, date sorting, date-wise grouping, estimated kcal per entry and filtered total, edit and delete.
- **Calendar**: Highlights workout days and shows that day's exercises when clicked.
- **Backup & Restore**: Export JSON backup (including streak data), import and validate a backup with confirmation, export history as CSV, and reset data with a warning.
- **Theme**: Dark mode by default (#10131A background, #1C222C cards, #22C55E green, #3B82F6 blue) with an optional light mode. On mobile, a floating iOS 26-style Liquid Glass capsule navigation bar (`MobileLiquidNav.js` + `MobileLiquidNav.css`) with a sliding active glass indicator; History and Settings live in the accessible More menu. Desktop keeps the existing sidebar unchanged.

> Measurements are **never mixed**: repetitions, kilometres, minutes and seconds always have separate totals and chart units. Category totals combine only records with matching units.

> The streak only tracks whether you **recorded** an activity on a calendar day. It is not a recommendation to exercise every day.

---

## Technology Stack

- React 18 + Vite 6 (`.js` files with JSX, configured in `vite.config.js`)
- React Router DOM 6
- Recharts 2
- React Icons 5
- CSS with theme variables and CSS-only animations (no extra animation packages)
- Browser LocalStorage (no database, no server)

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

Data is read on startup using `JSON.parse()` and written using `JSON.stringify()`. Nothing is ever cleared or reset during initialization. Adding a record appends a new unique entry, editing updates only the selected ID, and deleting removes only the selected ID. Previous months' records stay saved.

**Important:** Your fitness data is stored locally in this browser. Create a backup before clearing browser data or changing devices. FitCount does not automatically synchronize data across different browsers or devices.

Reusable utilities are in `src/utils/storage.js` (`getExercises`, `saveExercises`, `addExercise`, `updateExercise`, `deleteExercise`, `getGoals`, `saveGoals`), `src/utils/calculations.js` (`calculateDailyTotals`, `calculateMonthlyTotals`, `estimateRecordCalories`, `calculateGoalProgress`) and `src/utils/streak.js` (`getLocalDate`, `getStreakData`, `saveStreakData`, `calculateStreak`, `updateStreak`, `checkExpiredStreak`, `getLongestStreak`, `getWeeklyActivity`, `getMotivationalMessage`, `getMidnightCountdown`), shared across pages through `src/context/FitnessContext.js`.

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
5. The app works on Vercel with no server: LocalStorage belongs to the deployed HTTPS origin in that browser profile.

---

## Backup & Restore Guide

1. Go to **Settings → Backup & Restore**.
2. Click **Export JSON Backup** to download a `.json` file containing exercises, goals, custom exercises, streak data and preferences.
3. To restore, click **Import JSON Backup**, choose a previously exported file, review the validated record counts and confirm replacement.
4. To export just your logged workouts as a spreadsheet, click **Export History as CSV**.
5. **Reset All Fitness Data** asks for confirmation and only clears fitness data (including streak data), keeping your theme and weight preferences.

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
4. No environment variables or API keys are needed. Click **Deploy**.
5. `vercel.json` includes a schema-valid SPA rewrite (`/((?!api/).*)` → `/index.html`, with Vercel's built-in filesystem check first) so refreshing any route such as `/analytics` or `/monthly` never shows a 404. No serverless functions or environment variables are required.
6. LocalStorage (including `fitcount_streak`) works normally on the deployed HTTPS URL for that browser profile. Streaks are per-browser/device; use JSON backup to move data between devices.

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

`tests/fitcount.test.js` and `tests/streak.test.js` cover 20 scenarios including exercise totals, goals, calorie estimates, backup/restore, and:

1. New user with no workout → streak 0.
2. First workout today → streak 1.
3. Multiple workouts today → still 1, no duplicate date in `workoutDates`.
4. Consecutive local days → streak increases daily.
5. Missed calendar day → current resets to 0.
6. Longest streak retained separately.
7. Workout after a miss → new 1-day streak.
8. Refresh / reopen browser → streak persists from `fitcount_streak`.
9. Local midnight passing without a workout → streak expires correctly.
10. Existing exercise data unchanged and migrated safely.
11. Future and backdated entries cannot artificially increase the current streak.
12. Edit and delete entries recalculate streak statistics consistently.
13. Month-end, year-end and leap-year date calculations.
14. Motivational messages, weekly indicators, countdown, JSON backup/restore and reset.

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
10. Repeat on the deployed Vercel URL.

---

## Project Structure

```text
fitcount/
├── public/
├── src/
│   ├── components/
│   │   ├── Calendar.js
│   │   ├── Charts.js
│   │   ├── ConfirmDialog.js
│   │   ├── ExerciseBreakdown.js
│   │   ├── ExerciseForm.js
│   │   ├── GoalCard.js
│   │   ├── MobileLiquidNav.css
│   │   ├── MobileLiquidNav.js
│   │   ├── Navbar.js
│   │   ├── ProgressBar.js
│   │   ├── Sidebar.js
│   │   ├── StreakCard.js
│   │   ├── SummaryCard.js
│   │   └── Toast.js
│   ├── context/
│   │   └── FitnessContext.js
│   ├── pages/
│   │   ├── AddExercise.js
│   │   ├── Analytics.js
│   │   ├── Dashboard.js
│   │   ├── Goals.js
│   │   ├── History.js
│   │   ├── MonthlyTracker.js
│   │   └── Settings.js
│   ├── utils/
│   │   ├── calculations.js
│   │   ├── exerciseData.js
│   │   ├── storage.js
│   │   └── streak.js
│   ├── App.js
│   ├── App.css
│   ├── index.css
│   └── main.js
├── tests/
│   ├── fitcount.test.js
│   └── streak.test.js
├── index.html
├── package.json
├── vite.config.js
├── vercel.json
└── README.md
```

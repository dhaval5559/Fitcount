<<<<<<< HEAD
# FitCount — Fitness Counter & Monthly Goal Tracker

FitCount is a modern, responsive personal fitness tracking web application built with React and Vite. Log workouts manually, monitor daily and monthly totals, set your own daily or monthly goals, explore charts, and keep full control of your data with JSON backup and CSV export.

**No login. No signup. No backend. No Firebase. No paid API.** The app opens directly on the Dashboard and all data is saved permanently in your browser's LocalStorage.

---

## Features

- **Dashboard**: Today's Push-ups, Pull-ups, Squats, Running KM, Walking KM and estimated kcal burned; selected month and year; monthly totals, active workout days and monthly estimated burn; monthly goal progress; individual exercise totals (with estimated kcal) and combined category totals where units match; recent activities; workout calendar; quick add button.
- **Manual Exercise Entry**: Category, exercise type, value, date (defaults to today, past dates supported), optional notes, edit and delete with confirmation. Supports multiple entries per date and decimal values for KM, Minutes and Seconds.
- **Custom Exercises**: Create your own exercise with a name, category, unit (Reps, KM, Minutes or Seconds) and optional intensity (MET) for calorie estimates.
- **Monthly Tracker**: Select any month/year with previous/next buttons, monthly summary, individual breakdown, combined Push-ups/Pull-ups/Squats, Running/Walking/Cycling KM, estimated monthly kcal burn, active workout days, daily activity calendar and date-wise history.
- **Goals**: Create personal daily or monthly goals for a specific exercise or a whole category (with unit, or **kcal** for estimated calorie burn). Progress bars, circular progress indicators, completed/remaining amounts and percentages recalculate automatically.
- **Estimated Calorie Burn**: Every entry shows an estimated kcal value using a MET-based formula (`MET × body weight × estimated duration`) and a configurable body weight in Settings. Reps and distances are converted to duration using typical pace/speed; the result is an approximation, not medical advice.
- **Analytics (Recharts)**: Daily exercise chart, monthly push-up/pull-up/squat comparison, running distance chart, walking distance chart, daily and monthly estimated calorie burn charts, category distribution, monthly activity trends and goal progress chart — with month, year and exercise filters and correct units on every chart.
- **History**: Search, exact-date filter, month/year filter, date sorting, date-wise grouping, estimated kcal per entry and filtered total, edit and delete.
- **Calendar**: Highlights workout days and shows that day's exercises when clicked.
- **Backup & Restore**: Export JSON backup, import and validate a backup with confirmation, export history as CSV, and reset data with a warning.
- **Theme**: Dark mode by default (#10131A background, #1C222C cards, #22C55E green, #3B82F6 blue) with an optional light mode.

> Measurements are **never mixed**: repetitions, kilometres, minutes and seconds always have separate totals and chart units. Category totals combine only records with matching units.

---

## Technology Stack

- React 18 + Vite 6 (`.js` files with JSX, configured in `vite.config.js`)
- React Router DOM 6
- Recharts 2
- React Icons 5
- CSS with theme variables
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

Data is read on startup using `JSON.parse()` and written using `JSON.stringify()`. Nothing is ever cleared or reset during initialization. Adding a record appends a new unique entry, editing updates only the selected ID, and deleting removes only the selected ID. Previous months' records stay saved.

**Important:** Your fitness data is stored locally in this browser. Create a backup before clearing browser data or changing devices. FitCount does not automatically synchronize data across different browsers or devices.

Reusable utilities are in `src/utils/storage.js` (`getExercises`, `saveExercises`, `addExercise`, `updateExercise`, `deleteExercise`, `getGoals`, `saveGoals`) and `src/utils/calculations.js` (`calculateDailyTotals`, `calculateMonthlyTotals`, `estimateRecordCalories`, `calculateGoalProgress`), shared across pages through `src/context/FitnessContext.js`.

### How calorie estimates are calculated

`kcal = MET × body weight (kg) × duration (hours)`.

| Input unit | Estimated duration |
| --- | --- |
| Minutes / Seconds | Entered duration |
| KM | Distance ÷ typical exercise speed (e.g. Running 8.5 km/h, Walking 5 km/h, Cycling 16 km/h) |
| Reps | Reps × typical seconds per rep for that exercise |

Set your body weight in **Settings → Calorie Estimation** (default 70 kg). Custom exercises fall back to their category's MET and pace unless you provide a custom MET value. Estimates are approximate and vary with intensity, fitness level and form.

---

## Backup & Restore Guide

1. Go to **Settings → Backup & Restore**.
2. Click **Export JSON Backup** to download a `.json` file containing exercises, goals, custom exercises and preferences.
3. To restore, click **Import JSON Backup**, choose a previously exported file, review the validated record counts and confirm replacement.
4. To export just your logged workouts as a spreadsheet, click **Export History as CSV**.
5. **Reset All Fitness Data** asks for confirmation and only clears fitness data, keeping your theme and weight preferences.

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
5. `vercel.json` includes an SPA rewrite (`/(.*)` → `/index.html`) so refreshing any route such as `/analytics` or `/monthly` never shows a 404.
6. LocalStorage works normally on the deployed HTTPS URL for that browser profile.

Alternative using Vercel CLI:

```bash
npm i -g vercel
vercel
vercel --prod
```

---

## Persistence Testing Checklist

1. Open the app — the Dashboard loads directly with no login screen.
2. Add **20 Normal Push-ups**.
3. Add **15 Diamond Push-ups**.
4. Confirm **Total Push-ups = 35**.
5. Add **2.5 KM Running**.
6. Create a **Monthly Push-up Goal = 100**.
7. Confirm goal progress shows **35%**.
8. Refresh the page — all records and goals remain unchanged.
9. Close and reopen the browser — all data is restored.
10. Navigate to a previous month and back — old records remain saved.
11. Edit an exercise — totals update immediately.
12. Delete a single exercise — only that record is removed.
13. In Settings, export a JSON backup, reset data, then import the backup — all records, goals and preferences are restored.
14. Check that estimated kcal appears on the entry form, Dashboard, Monthly Tracker, Calendar, History, Exercise Breakdown and Analytics charts, and that changing your weight in Settings recalculates them.
15. Repeat steps 2–14 on the deployed Vercel URL.

Run the automated utility tests with `npm test`.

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
│   │   ├── Navbar.js
│   │   ├── ProgressBar.js
│   │   ├── Sidebar.js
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
│   │   └── storage.js
│   ├── App.js
│   ├── App.css
│   ├── index.css
│   └── main.js
├── tests/
│   └── fitcount.test.js
├── index.html
├── package.json
├── vite.config.js
├── vercel.json
└── README.md
```
=======
# Fitcount
>>>>>>> 324a69918b90a37c86cb65829c0b8a73d989c82f

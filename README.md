# FitCount — Fitness Counter & Monthly Goal Tracker

FitCount is a modern, responsive personal fitness tracking web application built with React and Vite. Log workouts manually, monitor daily and monthly totals, set your own daily or monthly goals, build a daily workout streak, explore charts, and keep full control of your data with JSON backup and CSV export.

**Private by design: no public registration, no account creation, no Firebase, no paid services.** Workouts and goals are stored in your own Neon PostgreSQL database through Vercel Serverless Functions, unlocked with a single owner access key. Theme, body weight, custom exercises and the streak cache stay in browser LocalStorage.

---

## Features

- **Dashboard**: Daily Workout Streak card at the top, Today's Push-ups, Pull-ups, Squats, Running KM, Walking KM and estimated kcal burned; selected month and year; monthly totals, active workout days and monthly estimated burn; monthly goal progress; individual exercise totals (with estimated kcal) and combined category totals where units match; recent activities; workout calendar; quick add button.
- **Daily Workout Streak System**: Calendar-day streak tracking with flame animation, current and longest streaks, Active/Pending/Broken status, Monday–Sunday activity indicators, dynamic motivational messages and a live local-midnight countdown. Recalculated from saved workout records on startup, refresh, add, edit, delete, restore and local date change.
- **Manual Exercise Entry**: Category, exercise type, value, date (defaults to today, past dates supported), optional notes, edit and delete with confirmation. Supports multiple entries per date and decimal values for KM, Minutes and Seconds.
- **Custom Exercises**: Create your own exercise with a name, category, unit (Reps, KM, Minutes or Seconds) and optional intensity (MET) for calorie estimates.
- **Monthly Tracker**: Select any month/year with previous/next buttons, monthly summary, individual breakdown, combined Push-ups/Pull-ups/Squats, Running/Walking/Cycling KM, estimated monthly kcal burn, active workout days, daily activity calendar and date-wise history.
- **Goals**: Create personal daily or monthly goals for a specific exercise or a whole category (with unit, or **kcal** for estimated calorie burn). Progress bars, circular progress indicators, completed/remaining amounts and percentages recalculate automatically.
- **Estimated Calorie Burn**: Every entry shows an estimated kcal value using a MET-based formula (`MET × body weight × estimated duration`) and a configurable body weight in Settings. Reps and distances are converted to duration using typical pace/speed; the result is an approximation, not medical advice.
- **Analytics (Recharts)**: Daily exercise chart, monthly push-up/pull-up/squat comparison, running distance chart, walking distance chart, daily and monthly estimated calorie burn charts, category distribution, monthly activity trends and goal progress chart — with month, year and exercise filters and correct units on every chart.
- **History**: Search, exact-date filter, month/year filter, date sorting, date-wise grouping, estimated kcal per entry and filtered total, edit and delete.
- **Calendar**: Highlights workout days and shows that day's exercises when clicked.
- **Backup & Restore**: Export JSON backup (including streak data), import and validate a backup with confirmation, export history as CSV, and reset data with a warning. Restore/reset atomically replace your workouts and goals in Neon.
- **Theme**: Dark mode by default (#10131A background, #1C222C cards, #22C55E green, #3B82F6 blue) with an optional light mode. On mobile, a floating iOS 26-style Liquid Glass capsule navigation bar (`MobileLiquidNav.js` + `MobileLiquidNav.css`) with a sliding active glass indicator; History and Settings live in the accessible More menu. Desktop keeps the existing sidebar unchanged.

> Measurements are **never mixed**: repetitions, kilometres, minutes and seconds always have separate totals and chart units. Category totals combine only records with matching units.

> The streak only tracks whether you **recorded** an activity on a calendar day. It is not a recommendation to exercise every day.

---

## Technology Stack

- React 18 + Vite 6 (`.js` files with JSX, configured in `vite.config.js`)
- React Router DOM 6, Recharts 2, React Icons 5
- Vercel Serverless Functions (`api/*.js`) + `@neondatabase/serverless`
- Neon PostgreSQL (parameterized SQL only)
- CSS with theme variables and CSS-only animations (no extra animation packages)

---

## Environment Variables

Copy `.env.example` to `.env.local` for local Vercel CLI development:

```bash
cp .env.example .env.local
```

| Variable | Where | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Server only (Vercel Secret / `.env.local`) | Neon PostgreSQL connection string. **Never** prefix with `VITE_`. Never commit it. |
| `FITCOUNT_ACCESS_KEY` | Server only | Your single-owner access key / passphrase. There is **no public registration**. Choose a long random value. |
| `FITCOUNT_SESSION_SECRET` | Server only, optional | 16+ character secret for signing the owner cookie. If omitted, FitCount derives a stable server-only key from `DATABASE_URL` + `FITCOUNT_ACCESS_KEY`. |

**Owner access flow:** `GET /api/auth` reports `{ configured, authenticated }`. When not authenticated, the app displays a single "Private FitCount" unlock card asking for your access key. `POST /api/auth` compares it with `FITCOUNT_ACCESS_KEY` server-side using a constant-time hash comparison and sets an `HttpOnly`, `SameSite=Lax`, `Secure` (HTTPS) HMAC-signed cookie valid for 30 days. Every `/api/workouts` and `/api/goals` request requires that cookie and a same-origin check. You can sign out from **Settings → Storage Overview**.

---

## Required Neon SQL Migration

Run `neon-migration.sql` (or paste the SQL below) once in the **Neon SQL Editor** before using the API. It is additive and safe to re-run: existing `workouts` and `goals` rows are preserved.

```sql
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

CREATE UNIQUE INDEX IF NOT EXISTS workouts_client_id_key ON workouts (client_id);
CREATE UNIQUE INDEX IF NOT EXISTS goals_client_id_key ON goals (client_id);
CREATE UNIQUE INDEX IF NOT EXISTS workouts_migration_key_key ON workouts (migration_key);
CREATE UNIQUE INDEX IF NOT EXISTS goals_migration_key_key ON goals (migration_key);
```

`client_id` gives every browser record a stable string ID; `migration_key` makes one-time LocalStorage migration and retries idempotent. Dates are read with `to_char(date_column, 'YYYY-MM-DD')`, so PostgreSQL `DATE` values never shift by a timezone.

---

## API Reference

All endpoints return JSON with `Cache-Control: no-store` and require the signed owner cookie (except `GET /api/auth`).

| Endpoint | Methods | Description |
| --- | --- | --- |
| `/api/auth` | `GET`, `POST`, `DELETE` | Check unlock status, unlock with `{ accessKey }`, sign out |
| `/api/workouts` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | List, insert / batch import, atomic replace (restore/reset), update, delete |
| `/api/goals` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | Same operations for daily/monthly goals |

- `POST` accepts a single record or `{ records: [...] }` and uses `ON CONFLICT (migration_key) DO NOTHING` for duplicate-free imports.
- `PUT { records: [...] }` deletes and re-inserts inside a transaction (used by JSON restore and Reset All Data).
- `PATCH { id, ...fields }` and `DELETE ?id=<client_id>` affect only one record.
- Disallowed methods return `405` with an `Allow` header; invalid fields return `400`; unauthenticated requests return `401`; database failures return a generic `500` without leaking SQL or connection details.

---

## Local Installation & Testing with Vercel CLI

Plain `npm run dev` (Vite) serves the React frontend only — it does **not** execute `/api/*` serverless functions. To test the full app locally you need the Vercel CLI and a `.env.local` file (or `vercel env pull`):

Requirements: Node.js 18+ and npm.

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL and FITCOUNT_ACCESS_KEY (never commit)
npm i -g vercel
vercel link                  # link to your existing Vercel project
vercel env pull .env.local   # optional: pull your Vercel Secrets locally
vercel dev                   # serves Vite + /api/* functions on http://localhost:3000
```

Open `http://localhost:3000`, unlock with your `FITCOUNT_ACCESS_KEY`, then test adding/editing/deleting workouts and goals, refreshing, and the one-time LocalStorage migration banner.

> Remix users: `vercel dev` works the same way for a Remix app on Vercel (Vite/Remix dev server plus `/api/*` functions). This project itself is React + Vite, not Remix.

Production build check:

```bash
npm run build
npm test
```

---

## Deployment to Vercel

1. In the [Vercel dashboard](https://vercel.com/), open your FitCount project → **Settings → Environment Variables**.
2. Add `DATABASE_URL` (your Neon connection string) and `FITCOUNT_ACCESS_KEY` (your private passphrase) for **Production**, **Preview** and **Development** as needed. Do not prefix them with `VITE_`; they are server-only.
3. Confirm **Build Command:** `npm run build`, **Output Directory:** `dist`. `vercel.json` uses a single SPA rewrite `{ "source": "/((?!api/).*)", "destination": "/index.html" }`: Vercel serves static assets and `/api/*` serverless functions first, excludes `/api/*` from the SPA fallback, and still loads `index.html` when refreshing `/analytics`, `/monthly`, etc.
4. Redeploy (or run `vercel --prod` after `vercel dev` checks pass).
5. Test the **Preview** deployment first, then production.

Alternative using Vercel CLI (only after local testing passes):

```bash
vercel          # Preview deployment
vercel --prod   # Production deployment
```

---

## GitHub Push Steps

```bash
git status
git add .
git commit -m "Move workouts and goals to private Neon PostgreSQL backend"
git branch -M main
git remote add origin https://github.com/<your-username>/fitcount.git   # only if not already set
git push -u origin main
```

`.gitignore` excludes `node_modules`, `dist`, `.vercel`, `.env`, `.env.*` (except `.env.example`), `*.local` and log files, so your connection string and access key are never committed. **Do not push directly to production before testing on `vercel dev` and a Vercel Preview URL.**

---

## One-time LocalStorage Migration

If your browser still has Legacy LocalStorage keys from the previous version, FitCount offers a one-time **Import Local Data** banner after you unlock:

- Source keys: `fitcount_exercises` and `fitcount_goals` (plus `fitcount_custom_exercises`, `fitcount_settings`, `fitcount_streak`).
- Before calling the API, FitCount writes a complete snapshot to `fitcount_migration_backup`. **Original keys are never deleted or cleared.**
- Each record is sent with its original local `id` as `sourceId`/`clientId`; the server computes `migration_key` from that ID plus canonical fields, so retries or repeated clicks never create duplicates while two genuinely separate identical workouts remain distinct.
- A marker `fitcount_cloud_migration` is written **only after both workouts and goals import successfully**. On failure, the banner shows a Retry button, the marker is not set, and your local data and backup remain intact.
- Dismissing the banner hides the prompt in that browser; your local data is still preserved.

---

## LocalStorage Keys (Browser-Only Preferences & Cache)

| Key | Contents |
| --- | --- |
| `fitcount_custom_exercises` | User-created custom exercises |
| `fitcount_settings` | Theme preference and body weight (kg) |
| `fitcount_streak` | `{ currentStreak, longestStreak, lastWorkoutDate, workoutDates }` derived cache |
| `fitcount_migration_backup` | Retained snapshot from the one-time migration |
| `fitcount_cloud_migration` | One-time migration completion marker |

Workouts and goals are **no longer read from or written to** `fitcount_exercises` / `fitcount_goals` after migration; those legacy keys are kept as your local fallback.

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

Streak data lives under `fitcount_streak` and is recalculated from the API-backed workout records:

```json
{
  "currentStreak": 5,
  "longestStreak": 12,
  "lastWorkoutDate": "2026-12-28",
  "workoutDates": ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28"]
}
```

### Rules

- A valid saved workout dated **on or before the user's local calendar date** qualifies. Future dates never count.
- One or more workouts on the same local calendar day count **once** (no duplicate dates).
- A workout on the next consecutive local calendar day increases `currentStreak` by 1.
- Missing a calendar day sets `currentStreak` to 0; the next qualifying workout starts a new 1-day streak.
- `longestStreak` is maintained separately and is **never decreased automatically**.
- All dates use local time (`getFullYear()`, `getMonth()`, `getDate()`), not UTC `toISOString()`, so midnight, DST, month-end and year-end are correct.

| Status | Meaning | Display |
| --- | --- | --- |
| Active | At least one workout saved for today | `Today's Status: Workout Completed`, `Today's streak secured! 🔥` |
| Pending | Streak is alive from yesterday but today's workout is not logged yet | `Today's Status: Pending`, live countdown to local midnight (`08h 25m 30s`) |
| Broken | A previous calendar day was missed (or no workouts yet) | `Today's Status: Broken`, `Start a new streak today!` |

---

## Backup & Restore Guide

1. Go to **Settings → Backup & Restore**.
2. Click **Export JSON Backup** to download a `.json` file containing your current database workouts and goals, custom exercises, streak data and preferences.
3. To restore, click **Import JSON Backup**, choose a previously exported file, review the validated record counts and confirm replacement.
4. To export just your logged workouts as a spreadsheet, click **Export History as CSV**.
5. **Reset All Fitness Data** asks for confirmation and atomically clears workouts and goals in Neon plus local fitness cache, keeping your theme and weight preferences.

---

## Preview Testing Checklist

Run these on `vercel dev` **and** on the Vercel Preview URL before promoting to production:

1. Open the app — the "Private FitCount" unlock card appears (or the dashboard if your cookie is active).
2. Enter a wrong access key → inline "Incorrect access key" error; enter the correct key → dashboard loads.
3. Confirm loading, saving, error/retry and empty states work; check that no credentials appear in browser DevTools → Network request URLs or bundled JS.
4. If you have old LocalStorage data, the one-time migration banner appears → click **Import Local Data** → success toast, records appear, `fitcount_migration_backup` and original keys are still present, refreshing shows no duplicates.
5. Add a workout for today (including a decimal Running KM value) → streak becomes `1 Day Streak` / `Active`; edit and delete it with confirmation → streak and charts update.
6. Create, edit and delete a daily and a monthly goal → progress bars recalculate.
7. Refresh `/`, `/add`, `/monthly`, `/goals`, `/analytics`, `/history`, `/settings` directly → no 404.
8. Open a private/incognito window → unlock is required again and personal data is not visible.
9. In Settings, export JSON, reset, then restore → workouts and goals come back from Neon.
10. Check dark/light themes and desktop + 320–430px mobile widths, including the draggable Liquid Glass nav indicator.

### If the Preview URL does not show the "Private FitCount" unlock card

- **You see a "Log in to Vercel" page instead of FitCount:** **Vercel Authentication** under Project → Settings → **Deployment Protection** is enabled for Preview Deployments. Vercel redirects both `/` and `/api/auth` (`302 → vercel.com/sso-api`) before the app loads. Sign in with an account that can access the deployment, or disable Vercel Authentication for Preview. FitCount's own `FITCOUNT_ACCESS_KEY` gate still protects `/api/workouts` and `/api/goals`.
- **You see "FitCount is not configured yet":** both `DATABASE_URL` and `FITCOUNT_ACCESS_KEY` must be set for the **Preview** environment (Vercel secrets are sometimes assigned to Production only). Add them for Preview, redeploy, then click **Retry**.
- **You see "The server returned an unexpected response":** `/api/auth` returned HTML instead of JSON (deployment protection, an error page, or a rewrite catching `/api/*`). Open `<preview-url>/api/auth` directly — it must return JSON `{ "configured": ..., "authenticated": ... }` — then click **Retry**.

---

## Testing

```bash
npm test
```

`tests/fitcount.test.js`, `tests/streak.test.js` and `tests/api.test.js` cover calculations, streak rules, server-side validation, owner cookie signing, method/auth guards, the API client and non-destructive migration without requiring a live database.

**Not verified locally:** real Neon queries, deployed Vercel Serverless Function execution and live cross-device sync require your `DATABASE_URL` and `FITCOUNT_ACCESS_KEY`, which are intentionally kept server-side. Verify those with the Preview checklist above.

Time-dependent streak tests use an injectable clock (`{ now: Date }`, `{ clock: () => Date }` or `setStreakClock()`), so no real-time waiting is needed.

---

## Security Notes & Limitations

- `DATABASE_URL`, `FITCOUNT_ACCESS_KEY` and `FITCOUNT_SESSION_SECRET` are read only in `api/*.js` on the server. Browser code only calls same-origin `/api/*` routes; no Neon driver or secret is bundled into client JS.
- There is no public registration: one shared owner access key protects the entire deployment. It is suitable for a personal single-user app, not multi-tenant accounts or per-user authorization.
- The signed cookie is `HttpOnly`, `SameSite=Lax`, `Secure` on HTTPS and expires after 30 days; all mutating requests also check the `Origin` header against the request host.
- Deploy only over HTTPS (Vercel provides this by default). Keep your access key long and unique, and sign out on shared browsers.
- Safe error messages never return SQL, stack traces or connection details to the browser.

---

## Project Structure

```text
fitcount/
├── api/
│   ├── _owner.js               # server-only auth, cookies, JSON helpers (not a route)
│   ├── _validation.js          # server-side validation & row mapping (not a route)
│   ├── auth.js                 # GET/POST/DELETE /api/auth
│   ├── workouts.js             # GET/POST/PUT/PATCH/DELETE /api/workouts
│   └── goals.js                # GET/POST/PUT/PATCH/DELETE /api/goals
├── public/
├── src/
│   ├── components/
│   │   ├── Calendar.js
│   │   ├── Charts.js
│   │   ├── CloudStatus.js / .css  # loading, error/retry, unlock & migration UI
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
│   │   ├── api.js
│   │   ├── calculations.js
│   │   ├── exerciseData.js
│   │   ├── migration.js
│   │   ├── storage.js
│   │   └── streak.js
│   ├── App.js
│   ├── App.css
│   ├── index.css
│   └── main.js
├── tests/
│   ├── api.test.js
│   ├── fitcount.test.js
│   └── streak.test.js
├── .env.example
├── .gitignore
├── index.html
├── neon-migration.sql
├── package.json
├── vite.config.js
├── vercel.json
└── README.md
```

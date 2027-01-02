# FitCount Supabase backend

## 1. Create a Supabase project
1. Create a project at [supabase.com](https://supabase.com).
2. In **Authentication → Providers → Anonymous**, enable **Anonymous Sign-Ins**.
3. In **Project Settings → API**, copy the **Project URL** and the **Publishable Key** (or legacy `anon` key). Never use the `service_role` key in the frontend.

## 2. Apply the database schema
Open **SQL Editor → New query**, paste the contents of `migrations/initial_schema.sql`, and run it. It creates:

| Table | Purpose |
| --- | --- |
| `profiles` | One row per anonymous user; `settings` and `custom_exercises` |
| `workouts` | Every logged exercise record (1:1 with `fitcount_exercises`) |
| `goals` | Daily/monthly goals (1:1 with `fitcount_goals`) |
| `achievements` | Earned medals, XP ledger entries and personal records |
| `user_progress` | Total XP, level, current/longest streak, workout dates |

All five tables have RLS enabled with `auth.uid()` ownership policies, indexes, timestamps and `updated_at` triggers. `profiles` is auto-created on first anonymous sign-in.

## 3. Configure environment variables
Copy `.env.example` to `.env.local` and fill in:

```
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable-or-anon-key>
```

Set the same two variables in **Vercel → Project → Settings → Environment Variables** for Production, Preview and Development, then redeploy. Without these variables, FitCount keeps working in localStorage-only mode.

## 4. Verify
1. Open the site in a fresh browser profile: an anonymous user is created automatically (no login screen).
2. Add a workout, refresh, and check the row in **Table Editor → workouts**.
3. Check `auth.users` has exactly one new anonymous user per browser profile (not one per refresh).
4. Check RLS by running `select * from public.workouts;` in the SQL editor — it returns only your own rows under the anon key.

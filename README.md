# Aesthetic by Vinu — Aesthetic Center Manager

Next.js App Router, TypeScript, Tailwind CSS, and Supabase. Responsive staff workspace with appointment CRUD, day/week/month calendar, customers and histories, service management, settings, confirmation dialogs, and notifications. Currency is LKR; business dates and times are Asia/Colombo.

## Local preview

1. Install Node.js 20.9 or newer.
2. Run `npm install` (on restricted Windows PowerShell, use `npm.cmd`).
3. Copy `.env.local.example` to `.env.local`. Leave `NEXT_PUBLIC_DEMO_MODE=true` to explore sample data stored in this browser only. Never enter real customer information in demo mode.
4. Run `npm run dev` and open http://localhost:3000.

## Connect Supabase

1. Create a Supabase project and run `supabase/migrations/001_initial.sql` in its SQL editor, or apply it using the Supabase CLI. The migration is intended to run once.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. These are public client credentials; no service-role key is used.
3. Set `NEXT_PUBLIC_DEMO_MODE=false` and restart Next.js.
4. Disable public signups in Supabase Auth. Create an email/password user through the Supabase dashboard. Provision its profile using the SQL below, replacing the UUID with the Auth user ID:

```sql
insert into public.profiles (id, full_name, role)
values ('YOUR-AUTH-USER-UUID', 'Center Admin', 'admin');
```

5. Sign in at `/login`. Unauthenticated requests are redirected there. RLS also requires an explicitly provisioned admin profile, so arbitrary authenticated users cannot access customer data. Additional role names are reserved but access is intentionally limited to admin in V1. Extend `is_staff()` and policies when introducing more roles.

## Scheduling and data

V1 assumes one appointment at a time for the center. The UI checks overlap; a PostgreSQL GiST exclusion constraint also prevents concurrent conflicting writes. Cancelled and no-show appointments release their slots. The database derives end time from the chosen service on insertion or time/service changes. Changing a service duration does not rewrite existing appointment history. Appointments must finish before midnight. Customer/service deletion is restricted when appointment history exists; deactivate services instead.

Appointment dates and times are local business wall times. Audit timestamps are `timestamptz` and displayed in Asia/Colombo. Settings use one singleton row. No real customer data is seeded in Supabase. Demo data is isolated in browser localStorage and does not connect to Supabase.

## Validation and deployment

Run `npm run typecheck`, `npm test`, and `npm run build`. Deploy the repository to Vercel using its Next.js preset, set both Supabase variables and `NEXT_PUBLIC_DEMO_MODE=false`, and configure the Supabase Auth Site URL for the deployment. No deployment or live database is provisioned by this source code.

With the app running in demo mode, run `npm run test:browser` for the end-to-end smoke test. It uses installed Microsoft Edge via Playwright; install Edge or change the browser channel for your platform. `TEST_URL` overrides the default localhost:3000 target. Screenshots are written to the ignored `test-results` folder. Tests use an isolated browser context and sample records. Live Auth/RLS verification requires a configured Supabase project.

Authentication follows the [Supabase SSR pattern](https://supabase.com/docs/guides/auth/server-side/creating-a-client) using a browser client and [Next.js proxy](https://nextjs.org/docs/app/getting-started/proxy) for refreshed session cookies.

## Structure

- `app`: routes, metadata, responsive styling
- `components`: workspace, reusable UI, validated forms
- `lib`: Supabase client, date/scheduling helpers, isolated demo fixture
- `types`: domain interfaces
- `supabase/migrations`: schema, triggers, indexes, RLS
- `tests`: scheduling boundary tests

V1 intentionally excludes public booking, messaging, payments, inventory, payroll, memberships, and multi-branch operation.

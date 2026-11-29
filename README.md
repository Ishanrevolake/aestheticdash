# Aesthetic by Vinu

Staff management app built with Next.js and Supabase. Business timezone: Asia/Colombo. Currency: LKR.

## Connect Supabase

1. Create a Supabase project. In its SQL Editor run `supabase/migrations/001_initial.sql` once for a new database, then `supabase/migrations/002_staff_roles.sql`. Then run `supabase/migrations/003_service_duration.sql` and `supabase/migrations/004_appointment_items.sql`. For existing databases, run only migrations you have not applied. These migrations do not create sample customers, services or appointments.
2. In Supabase Authentication settings, disable public signups. Set the Site URL to `http://localhost:3000` for local testing.
3. Under Authentication > Users > Add user, create two confirmed email/password accounts: one Admin and one Receptionist. Use your own emails and passwords.
4. Open `supabase/provision-staff.sql`, replace the two example email addresses and names with those accounts, then run the script in the SQL Editor. Roles come from the profiles table; users cannot assign or edit their own roles. To change a role later, update it through trusted SQL.
5. Copy the project's URL and publishable key from Supabase into `.env.local`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR-PUBLISHABLE-KEY
```

Use the publishable key, never the service-role/secret key. Do not commit `.env.local`.

6. Restart the development server with `npm run dev` (PowerShell: `npm.cmd run dev`) and open http://localhost:3000/login.

No Supabase database is connected until these values are supplied. Without them, the login page explains the missing configuration and sign-in is disabled.

## Roles

| Section | Admin | Receptionist |
| --- | --- | --- |
| Dashboard, appointments, calendar, customers, services, settings | Yes | Yes |
| Revenue, revenue charts and Excel exports | Yes | No |

Revenue is hidden from Receptionist navigation and blocked at its direct URL by server-side profile checks. The client also checks the role before rendering revenue. RLS allows only provisioned staff to read/write business records. Profiles cannot be changed through the browser API. Services and appointment records remain accessible to both roles for their daily work; their prices can be used to calculate estimates independently.

## Data

The application no longer has demo mode or browser-based business storage. The legacy demo storage key is cleared on the next app visit. Only automated tests use isolated synthetic fixtures. The SQL migrations insert one real business settings row, with no customers, treatments or bookings. No remote data has been deleted; no Supabase project is connected yet.

Revenue totals use completed visits at saved line-item prices, not tracked payments. Migration 004 snapshots existing bookings at current service prices because historical selling prices were not recorded. Weeks run Monday-Sunday. Existing appointment history restricts customer/service deletion; deactivate services instead. One appointment at a time is enforced in the UI and by a PostgreSQL exclusion constraint.

## Test after connecting

1. Sign in as Admin: verify every navigation section, including Revenue, charts and Excel export.
2. Create a real service and customer, then an appointment. Mark it Completed and check its daily, weekly and monthly revenue.
3. Sign out and sign in as Receptionist: verify all sections except Revenue, including Settings. Visit `/revenue` directly and confirm redirection to the dashboard.
4. Sign out: protected URLs must redirect to login. An Auth account without a staff profile must be denied workspace access.
5. Confirm no sample records appear, and that real records persist after refresh.

Run `npm run typecheck`, `npm test`, and `npm run build` for local checks. Before connecting, `npm run test:browser` checks the login, protected URL redirects, branding, theme persistence and cleared demo storage. Live password login and Supabase RLS tests require your configured project and accounts.

The integration follows Supabase's [SSR guidance](https://supabase.com/docs/guides/auth/server-side/creating-a-client) and [RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security).

Service duration changes update today?s and future Pending/Confirmed bookings in the same database transaction. Overlaps or midnight crossings reject the entire change. Past and terminal bookings keep their scheduled duration. Apply migration 003 to enable this behavior; existing bookings are reconciled when their service duration next changes. Category is no longer used in the app; the legacy database column is retained to preserve existing data.


## Treatments and product sales

Apply migration 004 before using the updated appointment form. Each visit supports multiple treatments and products, editable unit prices, and whole quantities. Products are entered by name per sale; there is no inventory catalog or stock tracking. Product-only visits support an unnamed walk-in customer and default to Completed. Treatment visits require a customer. Treatment durations add together; product-only sales reserve no calendar time. The list includes both types and supports a visit-type filter. Editing or cancelling a visit preserves its saved prices. Service duration changes continue to update upcoming Pending/Confirmed visits, including visits with multiple treatments, atomically.

Apply `supabase/migrations/005_products.sql` after migration 004 to enable the Products catalog. Existing sold product names seed the catalog with their most recently recorded prices. Products can be edited or deactivated; existing visit items retain their saved names and prices.

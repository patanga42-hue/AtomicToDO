# AtomicTodo (no packages, simple deploy)

## 1) Create Supabase project
- Add env vars (use Vercel later): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- Open SQL Editor and run `supabase.sql` from this repo.
- In Auth > Providers: enable Email (magic link) and Google if you want Google SSO.

## 2) Stripe
- Create a Price (recurring monthly) and copy its Price ID.
- Get a secret key and create a webhook endpoint pointing to `/api/webhook`.
- Copy the signing secret.

## 3) Deploy to Vercel
- Import this repo. Set env vars:
  - `SITE_URL` = your site (e.g. https://atomic-todo.vercel.app)
  - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
  - `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET`
- Deploy. Visit `/` to see the landing, `/app.html` for app.

## Notes
- No packages, plain HTML/CSS/JS.
- Webhook verifies Stripe signature without SDK.
- Pro gating: calendar + recurrence options require Pro.

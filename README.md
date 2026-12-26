# Smart Ledger

A bilingual (**English / Urdu**) ledger (*khata*) web app for small businesses in Pakistan — replacing paper account books with a secure digital system.

## Features
- Sign-up, login, and password reset
- Business creation; customers and suppliers (add / edit)
- Ledger entries with reversals and live balances
- Printable customer statements
- Row-level security (RLS) in the database, so each business sees only its own data

## Tech
React · TypeScript · Vite · Tailwind CSS · Supabase (PostgreSQL, Auth, RLS)

## Run locally
1. Create a Supabase project and run `supabase/migrations/001_core.sql` and `002_edit_parties.sql` in the SQL editor.
2. Copy `.env.example` to `.env` and fill in your Supabase URL and anon key.
3. `npm install && npm run dev`

Built by Sohail Khan, BS Software Engineering, COMSATS University Abbottabad.

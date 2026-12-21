# GrowthPilot backend

Private Node HTTP service for email code authentication, owner workspaces and text drafts. PostgreSQL schema and access policies live in database/supabase.

## Local setup
Use Node 24 and npm. Run `npm ci` and `npm run dev`. The API listens on 127.0.0.1:3221. Run [growthpilot-frontend](https://github.com/Tharaka-Maheshwara/growthpilot-frontend) separately at http://127.0.0.1:3220. The frontend proxies /api requests. Use the exact frontend origin for APP_ORIGIN.

Without credentials /api/health returns ready=false and protected routes stay closed. To enable email codes, apply database/supabase/migrations/001_workspaces.sql once in a new Supabase development project. Enable email signup and include {{ .Token }} in the Magic Link template. Copy .env.example to .env and set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY. Restart. Never commit credentials. Use HTTPS for public deployments.

## Verification
Run `npm run build` to type-check and `npm test` to test access with credentials disabled. Only run database/supabase/test.sql in an empty disposable PostgreSQL cluster. It creates mock auth roles and tables.

Before public rollout verify live email, account isolation and session expiry. Add abuse controls and monitoring. Branch from develop and promote tested changes through staging to main.

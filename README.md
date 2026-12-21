# GrowthPilot backend

Private Node HTTP service for email code authentication, owner workspaces and text drafts. PostgreSQL schema and access policies live in database/supabase.

## Local setup
Use Node 24 and npm. Run `npm ci` and `npm run dev`. The API listens on 127.0.0.1:3221. Run [growthpilot-frontend](https://github.com/Tharaka-Maheshwara/growthpilot-frontend) separately at http://127.0.0.1:3220. The frontend proxies /api requests. Use the exact frontend origin for APP_ORIGIN.

## Authentication setup

Without Supabase credentials, the sign-in screens are read-only and the API protects private routes. Use a dedicated development Supabase project for live testing.

1. Create a local backend .env from .env.example. Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and APP_ORIGIN=http://127.0.0.1:3220. Use the publishable key, never a service-role key. Keep .env out of Git.
2. Apply database/supabase/migrations/001_workspaces.sql once in a new project. Keep row-level security enabled.
3. Enable email signups and Confirm email. Set the password minimum to 12 in Supabase. In the Confirm signup, Magic Link and Reset password email templates, include the one-time code {{ .Token }} instead of a clickable link. The forms accept 6–10 digits.
4. For Google, create a web OAuth client using the callback URL shown under the Google provider in Supabase as the Google authorized redirect URI. Add the Google client ID and secret in Supabase only. In Supabase URL Configuration allow http://127.0.0.1:3220/api/auth/callback, set the frontend site URL and enable GOOGLE_AUTH_ENABLED=true in the backend. Use exact HTTPS URLs in production.
5. Restart both services. Visit http://127.0.0.1:3220/login. Use the same host throughout. The frontend proxies /api requests, including the Google callback. Do not send OAuth callbacks directly to port 3221.
6. Test registration, email confirmation, password and email-code login, password recovery, Google consent and cancellation, and logout on two devices. Global logout revokes refresh sessions. Existing access tokens can remain valid until expiry.

The health check reports configuration presence only. Test email delivery and callback settings separately. Before production configure authentication rate limits, SMTP, HTTPS, and abuse protection. Multi-factor authentication and the user-facing activity log remain separate work.

Supabase guides
- https://supabase.com/docs/guides/auth/auth-email-templates
- https://supabase.com/docs/guides/auth/social-login/auth-google

## Verification
Run `npm run build` to type-check and `npm test` to test access with credentials disabled. Only run database/supabase/test.sql in an empty disposable PostgreSQL cluster. It creates mock auth roles and tables.

Before public rollout verify live email, account isolation and session expiry. Add abuse controls and monitoring. Branch from develop and promote tested changes through staging to main.

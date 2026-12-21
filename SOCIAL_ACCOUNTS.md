# Social accounts

The signed-in workspace uses Zernio API v2. The public frontend route /social is an isolated demo.

1. Configure Supabase using .env.example and apply database/supabase/migrations/001_workspaces.sql once on a fresh project. Set APP_ORIGIN to the exact frontend origin.
2. Sign in and create a workspace. Find its id in public.workspaces.
3. Create a separate Zernio profile for that workspace. Issue a profile-scoped server key with permission to list accounts, initiate connections and disconnect accounts. Check provider charges and network eligibility first.
4. Set SOCIAL_PROFILES in the backend environment using the format below. Replace all placeholders. Keep keys out of Git and the frontend. Restart the API.

    SOCIAL_PROFILES={"WORKSPACE_UUID":{"profileId":"PROFILE_ID","key":"PROFILE_SCOPED_API_KEY"}}

5. Open /workspace, select a network and choose Add account. Follow the authorization link and complete the hosted picker. Return to GrowthPilot and refresh. Repeat for additional accounts.
6. Disconnect requires confirmation. The provider handles removal asynchronously. Refresh to verify the final state. If an account remains, check the provider dashboard before retrying.

This integration manages connections only. It does not post content, read messages or run ads. Account permissions are managed on the provider and network side.

Reference: https://docs.zernio.com/v2/connections/create-connection.md

# Signal private beta

A candidate opens Sam on a LeetCode problem, talks through a solution, and leaves with one concrete thing to practice. Written practice stays available offline.

## Release sequence

1. Package the widget, side panel, snapshot destination and bridge for the same trusted site. Test the downloaded ZIP with localhost stopped. Reload an existing installation and check a second problem, mute, reconnect and close.
2. Add Google sign-in to the site and companion. Keep authentication on Signal. Limit paid requests per account, enforce beta membership server-side and cap voice duration at the provider. Verify denied, expired and over-budget sessions before inviting testers.
3. Give the compact window an end-of-round review with evidence from the candidate's own words and a next exercise. Keep saved reports optional, scoped to the account and removable. Avoid invented scores. Check empty, interrupted and completed sessions.
4. Test with five candidates, then expand to 25 if people can start without help. Record starts, completions, return visits within seven days, interruptions and cost per completed session. Ask what felt unrealistic. Compare voice providers on the same recordings only with consent, after identifying a repeatable issue.

## Interface constraints

Keep the paper and pine palette, clear type hierarchy, visible focus and a single primary action per state. At 390 × 500 the problem, mic state and end action come first. Keep setup, session and review separate. Use scoped CSS modules and shared design tokens for new controls. Avoid adding another global cascade or rebuilding the editor. Verify keyboard navigation, zoom, narrow widths, permission denial and error recovery.

## Release boundaries

Local development, a hosted private beta and public distribution are separate releases. Confirm the stable production origin, auth callback, provider budgets, data disclosure, deletion flow and real microphone behavior before store submission. Delay subscriptions, company personas, and model replacement until repeat usage and costs are measured.

## Hosting checklist

1. Choose a dedicated Signal Supabase project. Run [database/beta.sql](../database/beta.sql) in its SQL editor. The server uses the secret key only to reserve paid attempts. Verify an anonymous and an authenticated user cannot invoke the function directly.
2. Set `SIGNAL_ORIGIN` to the stable HTTPS origin without a path. Vercel's production URL is the fallback. Use the same address for the Supabase Site URL and allow the Signal `/auth/callback` redirect with its return query. Configure [Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) with the Supabase provider callback in Google Cloud.
3. Set server environment variables from [.env.example](../.env.example). Supply the Supabase URL, publishable and secret keys, a comma-separated list of confirmed beta emails, and provider credentials. Leave `SIGNAL_LOCAL_ONLY` unset. An empty invite list admits nobody. Configure the voice agent's maximum duration and provider spending alerts separately.
4. Build with `npm run build`. The package step writes the site-specific ZIP. Check its homepage, bridge and permissions before distribution. Preview builds default to the production origin. Use a separate origin and credentials for isolated staging.
5. Load the downloaded ZIP after extraction. For optional snapshot feedback set `SIGNAL_EXTENSION_ID` to the trusted Chrome extension ID and redeploy. Unpacked IDs can differ by machine. A stable store ID is needed for general distribution of that feature. Voice uses the Signal window directly.
6. Verify sign-in, sign-out, denied access, first voice connection, mute, review, saving and deletion with a test account. Repeat on a machine without a local server. Verify no credentials or transcripts appear in the ZIP or saved summaries.

Daily limits reset at midnight UTC. The defaults in the SQL function are three voice starts, thirty coding requests and ten snapshots per account. Attempts count before the upstream call, including provider failures. These limits do not cap minutes per voice conversation.

## Local checks

Run `npm run dev` without Supabase configured for local practice. For a local production build, use `SIGNAL_LOCAL_ONLY=1 npm run start -- --hostname 127.0.0.1`. Keep this mode on a private machine. Run `npm run test:beta`, `npm run test:voice`, `npm run test:assistant`, `npm run test:runner`, `npm run lint` and `npm run build` before release.

## Current invitation beta

Production runs at https://signal-mock-interviewer.vercel.app. The Git repo and Vercel are independent. Deploy from the linked workspace with `vercel deploy --prod` after testing. Keep local credentials and invitations outside the build.

With Supabase unset, production uses the comma-separated SHA-256 digests in `SIGNAL_INVITE_HASHES`. Generate each code with 16 random bytes encoded as lowercase hex. Hash that string without a trailing newline. Removing a digest and redeploying revokes its code. The cookie lasts 14 days and the code remains usable until revoked. Each code shares its own daily allowance across devices.

The private Vercel Blob store uses one object per reserved attempt, containing only a marker. Paths record the UTC date, pseudonymous invitation ID, feature and slot. Each code allows three voice starts per UTC day. Disable unused codes after the trial and clear usage markers when no longer needed. The Google and Supabase instructions above apply when switching to individual accounts.

OpenAI features are unavailable until a valid production key is configured. To enable snapshot review, also configure a stable Chrome extension ID and rebuild the ZIP.

## Plans and Stripe sandbox

Open `/plans` to see current options. Checkout is disabled on Vercel production and rejects live Stripe keys. No public payment endpoint is enabled by these steps.

1. Use a dedicated Signal Supabase project. Run `database/beta.sql` then `database/memberships.sql`. Configure the Supabase keys, Google sign-in and callback from the hosting checklist. Set `SIGNAL_MEMBERSHIPS=1` and `SIGNAL_BETA_CAPACITY` to the total number of self-service seats. Setting capacity to 0 closes enrollment while preserving existing seats with memberships enabled. A signed-in user can join from Plans. Existing invitation codes still work. Sign out of a shared code before starting individual checkout.
2. In a Stripe sandbox, put the server secret in `.env.local` as `STRIPE_SECRET_KEY`. Never send the key in chat or commit it. Run `npm run setup:stripe` to create or reuse the test product and monthly USD 9 price. Copy the printed price ID setting into the same file. Configure the sandbox customer portal for cancellation and payment method changes. Use a separate test database and test provider budgets.
3. Restart the local app. Sign in, visit Plans and start a test checkout. Use Stripe test payment methods only. Return to Plans and verify Pro. Test cancellation, duplicate checkout and portal access. The server queries Stripe for active subscriptions on account checks. Return URLs cannot grant access. Failed Stripe lookups fall back to existing beta or free access. Pro and beta share daily counters. Current Pro limits are five voice starts, fifty assistant calls and ten snapshots per UTC day.
4. Real payments require a separate launch decision, live onboarding, live and test customer isolation, verified billing event handling, and review of cancellation, refund and tax settings. Changing the key alone cannot enable charges.

## Optional five-minute guest demo

Use a separate private ElevenLabs agent. Require authentication, set maximum duration to 300 seconds, enable the same overrides as Sam, and set a positive daily call limit no higher than the total demo allowance. Configure provider spending controls separately. Set `SIGNAL_DEMO_AGENT_ID`, a random server-only `SIGNAL_DEMO_SALT` of at least 32 characters and `SIGNAL_DEMO_STARTS` (1–100) on Vercel with private Blob enabled. A value of 0 disables demos. The API checks agent settings before granting a URL. The regular interview timer continues after demo voice ends.

The allowance counts signed URL attempts across the entire campaign, including upstream failures. It does not reset daily. Blob stores a keyed digest of the Vercel-reported IP and a numbered slot. Shared networks may share eligibility. A browser cookie also marks successful authorization. Clear campaign markers under demos/ only when intentionally resetting the campaign. This caps authorizations, not the provider invoice.

### First 25 accounts

Set SIGNAL_MEMBERSHIPS=1, SIGNAL_BETA_CAPACITY=25 and SIGNAL_BETA_ACCOUNTS_ONLY=1 together with the Supabase variables. Share /plans#beta. Signing in alone does not reserve a seat. The first 25 confirmed accounts to join receive voice access. The database serializes reservations, including requests from stale pages. When full, the page shows enrollment is paused. Written practice stays open. Local and hosted apps using the same database share the count, so use the same capacity across deployments. Deleting an enrolled account releases its seat.

Account-only mode disables shared codes (including stored cookies), the email allowlist and guest demos. Set capacity to 0 and keep memberships enabled to pause new enrollment earlier without removing current members. Adjust capacity and redeploy to reopen. The number of accounts limits daily voice starts, not the duration or cost of calls.

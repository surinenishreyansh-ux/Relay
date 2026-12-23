# Relay early access

Review free-tier capacity before deployment. Use only the approved Free configuration. Do not attach a payment method, purchase capacity or rely on promotional credits.

## Local preview

Use Node 24.14.1 and npm. Run `npm ci` once, then `npm run dev` at http://localhost:3000. On Windows use npm.cmd if PowerShell blocks npm.ps1. To test production stop the development process, then run `npm run build` and `npm start`. Use one process per port. Next alone does not serve the API.

The default mode is prelaunch. There is no registration fallback to SQLite. Without Supabase keys the website and interactive previews render, but the form returns a temporary availability message. The /health endpoint checks the HTTP process, not database readiness.

## Configuration

Keep local secrets in .env (ignored by Git). Start with .env.example on a new machine. The server uses these values.

| Variable | Value |
|---|---|
| RELAY_MODE | prelaunch |
| NEXT_PUBLIC_SITE_URL | http://localhost:3000 locally. Omit on Render so RENDER_EXTERNAL_URL supplies the assigned HTTPS origin. Set an explicit HTTPS origin without a trailing slash only when connecting a custom domain. |
| NEXT_PUBLIC_CONTACT_EMAIL | Optional. Leave empty to hide contact information. |
| SUPABASE_URL | Project HTTPS origin from Connect or Project Settings |
| SUPABASE_PUBLISHABLE_KEY | sb_publishable_ key for sign-in |
| SUPABASE_SECRET_KEY | sb_secret_ server secret for the Data API. Never prefix this with NEXT_PUBLIC_, send it in chat or commit it. |
| PORT | Defaults to 3000 locally. Supplied by Render. |

Hosted startup requires prelaunch, a secure site origin, Supabase URL and publishable key. Without the secret, the hosted site shows previews only and registration stays closed. No payment, messaging or AI credentials are needed. Render binds to 0.0.0.0. Local preview binds only to loopback. Local and hosted registration use matching browser origins. Rebuild and restart after changing environment variables.

## Supabase

For a new Supabase project open SQL Editor and run migrations/002_waitlist.sql followed by migrations/003_waitlist_retry.sql and migrations/004_batch_onboarding.sql in full. For a project already on 003, run only 004 once. The older 001 migration is for the future product and is not required. Enable Data API access to public. Tables use RLS with no visitor policies. Explicit grants allow service_role to read the admin allowlist and read, insert and update restricted columns on waitlist. The RPCs use invoker rights. Do not grant access to anon or authenticated. A no-policy RLS informational advisory is intentional.

Use the [API Keys panel](https://supabase.com/dashboard) to configure the environment. Use a dedicated secret for the server. Supabase Auth verifies the administrator and each API operation checks the allowlist again. Sessions are memory-only with a 30-minute maximum and an HttpOnly SameSite cookie. Restarting signs administrators out. Use one instance until moving sessions and rate limits to shared storage.

### First administrator

1. Disable public sign-ups in Supabase Auth for the dedicated waitlist project. No visitor account is needed.
2. In Authentication → Users create a confirmed user you control. Use a unique password. Copy the exact UUID from the user record.
3. As project owner in SQL Editor replace the placeholder with that verified UUID. This grants access to all registration data.

```sql
insert into public.relay_admins (user_id)
select id from auth.users
where id = 'REPLACE_WITH_VERIFIED_UUID'::uuid
and email_confirmed_at is not null
on conflict do nothing;
```

4. Open /admin and sign in. To revoke access delete that UUID from public.relay_admins and revoke its Supabase Auth sessions. Do not assign roles from user-editable metadata.
5. Metrics use UTC, with weeks starting Monday. Search applies to the list and CSV. Top metrics cover the entire list. Notes are internal. CSV exports contain private contact details, exclude notes and escape spreadsheet formula prefixes. Keep exports private.

## Deployment after approval only

1. Review the local prelaunch branch and git status. The supplied [GitHub repository](https://github.com/surinenishreyansh-ux/Relay) is public. Pushing will publish the source. After explicit approval run `git push -u origin prelaunch`. Do not force-push.
2. In Render choose New → Blueprint and select the repository, prelaunch branch and render.yaml. Inspect the preview before approving it. The Blueprint requests one free Node web service with automatic deploys off. Stop if the account requires payment. No disk or Render database is required.
3. Supply the three SUPABASE_ variables from the table. Keep NEXT_PUBLIC_SITE_URL unset. Let Render supply the actual URL. Later, add NEXT_PUBLIC_CONTACT_EMAIL when a business mailbox exists. Never supply the local .env file to Render. The Blueprint starts Node directly with a 256 MiB old-space ceiling. Do not override it with a paid instance or worker.
4. After approval deploy, open the assigned URL and check /health, /robots.txt, /sitemap.xml and /admin. Check the canonical and share image URLs use the assigned hostname. Verify a consented registration, referral, duplicate and administrator access on a private staging installation before promoting the link. No production test submissions are created by the browser suite.
5. Use manual deploys for subsequent reviewed commits. Revert the service to a previous prelaunch release if needed. Never roll the public service back to the payment-enabled prototype.

## Tests and operations

Run npm run check:launch manually before deployment. It verifies the reviewed Blueprint and checks server configuration, then makes two read-only HEAD requests to verify the migration column and administrator allowlist count. It does not create registrations, test a login or check billing. Never schedule this as a keep-alive.

- `npm test` includes original demo and integration tests plus prelaunch API tests. Supabase Auth and REST responses are mocked in the Node tests.
- `npm run browser` needs desktop Chrome and the local prelaunch server. It intercepts registration submissions and uses temporary browser state. Screenshots remain local.
- `node test-concurrency.cjs` needs PostgreSQL CLI utilities on PATH and unused loopback port 56397. It creates an isolated temporary cluster, exercises competing inserts and stops it. No configured Supabase credentials are used.
- POST /api/waitlist accepts email and one optional use case. The server records consent for access and setup messages only. New receipts use a random local browser key bound to the normalized email. The key stays in memory if storage is unavailable. Repeating the signup from that browser restores the original queue number, share code and current referral count. Legacy full forms keep the original 24-hour identical retry window. A different browser receives a generic response without the original receipt. New and duplicate requests remain distinguishable because new registrations immediately receive a real queue number. Stronger enumeration resistance requires verified ownership before showing any receipt. Avoid logging bodies, cookies, referral queries and invitation paths.
- Referral and campaign parameters persist in session storage through navigation and are removed on successful receipt. The first committed attribution wins. Counts exclude archived registrations and do not verify that each referral is a distinct business.
- One valid referred registration counts once. Archived entries are excluded from referral credit. Duplicates never earn credit. No rewards or queue changes. Use archive for lifecycle changes. Resolve deletion requests in Supabase with appropriate authorization. Do not manually renumber rows.
- Browser events use the local relay:analytics CustomEvent with only an event name and optional category index. There is no tracking provider, cookie identifier or external analytics transmission. Add consent controls before attaching one.
- The contact mailbox is optional. Review legal copy, retention and privacy request handling before public distribution. This version sends no email or WhatsApp notifications. Sharing requires visitor action.

## Preserved product

app/product.tsx contains the existing dashboard, onboarding and checkout. app/launch.tsx is the new public surface. start.js selects either backend/waitlist.js or the original backend/api.js. The prelaunch handler denies the original API, including payments, activation and webhook calls. The local-only demo and integration modes require an explicit RELAY_MODE change. For the old demo run npm run browser:demo after changing modes and restarting. See legacy/README.md for the earlier development notes.

## Batch onboarding and rollout

- Coordinate migration 004 with the application release. Pause administrator edits during rollout. Back up the database first. The migration renames the existing sales stage to crm_status, copies the first existing interest to use_case and preserves old referral URLs. Prior Invited and Converted stages initialize as invited and activated. Subsequent CRM edits are independent. Older API builds depend on the previous schema.
- No new environment variables or paid services. Keep the existing Render Free service, Supabase credentials and administrator allowlist. Verify SITE_URL resolves to the deployed origin before issuing links. Check host quotas before deploying.
- Apply filters in /admin before exporting. Referral count is a minimum. Select up to 20 eligible records per page. Pending entries can be invited directly. No transactional sender or automatic double opt-in is configured. The manual adapter returns private links once to authorized admins. Deliver each link individually to the associated email address. Never post links publicly. Reissue invalidates the prior link. Archive to block redemption.
- Opening a link does not use it. Acceptance makes one atomic POST, records activation and confirmation and clears the stored digest. Links expire after seven days. Possession grants access to the guided preview only. The commercial app stays disabled. A future sender must implement verified opt-in and delivery failure handling before automatic sends are enabled.
- Browser events include waitlist_view, waitlist_submit_success, waitlist_submit_error, referral_link_copied and invite_redeemed. They stay local. Use registration filters and CSV for durable cohort analysis.
- Verify with npm test, node test-concurrency.cjs (local PostgreSQL tools), npm run build, node node_modules/typescript/bin/tsc --noEmit and npm run browser against localhost:3000 (Chrome, mocked APIs). Run npm exec --yes --package=oxlint@1.55.0 -- oxlint with the changed JS, TS and TSX paths for temporary linting.

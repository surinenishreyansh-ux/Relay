# Relay

Local Next.js PWA and Node 24 API. Use fictional data. Live payments are disabled.

## Run

Use Node 24.14 or later in the 24 series. In Windows PowerShell run `npm.cmd ci` then `npm.cmd run dev`. Open http://127.0.0.1:3000. Use one server process. The built-in SQLite driver can print an experimental warning. For a production build stop the development server and run `npm.cmd run build` followed by `npm.cmd start`. The custom Node entry point serves the API and Next together. Running Next alone omits the API.

Run `npm.cmd test` for local tests including mocked provider responses. Run `npm.cmd run browser` with the production server in demo mode on port 3000 and Google Chrome installed. It creates a disposable browser profile, stores a simulated order and activity locally and writes viewport screenshots.

## Demo walkthrough

Choose Get started, pick WhatsApp AI, continue, use the sample number and simulate checkout. Configure the draft with sample details. Save, simulate authorization, run the suggested test and activate in demo. Pause, resume or delete from My automations. Demo activation is a local state change. It never calls providers. Failed, pending and cancelled orders can be reopened from Billing.

Install from Dashboard → Settings (Profile on mobile) or your browser's install menu. On iPhone use Safari → Share → Add to Home Screen. Installation depends on browser support and a secure context. Loopback is for testing on this machine. A physical phone needs its own trusted HTTPS endpoint and host/origin configuration. The offline fallback does not expose a workspace.

Browser identity uses a random 30-day HttpOnly cookie with a hash in relay.sqlite. Clearing or losing the cookie disconnects the workspace. This local development file contains plaintext test numbers, settings and order history. Keep it private. From the original browser and exact origin use Settings → Import prototype drafts. The importer reads relayOrders without clearing it, skips duplicate IDs, maps older appointment entries to booking and prices/hours bundles to WhatsApp, and retains only available fields. Review the broader template before use. Imports confer no provider authorization. Original files are in prototype.zip. Archived UI sources are outside public in legacy/.

## Architecture

- app/ contains the App Router page, responsive views, hash navigation, provider UI, vector illustrations and styling. public/ holds the PWA files, icons and original rule engine. Prices in public/rules.js are rupees. Edit entries 4–12 and restart. backend/catalog.js supplies display metadata and form schemas.
- start.js serves the Next build, /api and /webhook. server.js keeps the original test harness. backend/auth.js resolves identity. backend/store.js persists isolated SQLite workspaces. backend/business.js validates configuration and writes in-app activity. backend/api.js handles orders, draft lifecycle, authorization, execution and history. payment.js verifies Razorpay. backend/meta.js runs WhatsApp on the server.
- GET /api/workspace returns catalog, mode, provider availability, orders, items and the latest 500 events. POST JSON to /api/orders with i, number (international digits) and a UUID key. POST /api/payments with id and either a demo outcome or the provider callback. /api/configure, /api/connect, /api/test, /api/activate, /api/pause and /api/delete use a workspace-scoped draft id. /api/preview and /api/import support samples and migration. See backend/*.test.js for request examples. Web clients send the matching Origin and session cookie. A mobile client needs a token adapter.
- migrations/001_relay.sql is an unapplied PostgreSQL starting schema. Before deployment replace the SQLite adapter, seed automation_templates from the catalog, validate Supabase access tokens in auth.js against the project issuer and signing keys, map the verified subject to users.id and bind app.user_id transaction-locally for scoped reads under a non-owner role. Implement scoped server writes. No Supabase project or database is connected.

## Integration pilot

Copy .env.example to .env, set RELAY_MODE=integration and supply the values below. Restart the custom server. Demo mode ignores payment and messaging credentials. Never expose this test deployment publicly.

- Set ORIGIN to the exact HTTPS origin without trailing slash, behind a trusted private reverse proxy to loopback. Set ADMIN_PASSWORD to a unique random password of at least 16 characters. Sign in as owner. Restrict access at the proxy, rate limit login and redact bodies, authentication headers and webhook parameters.
- Set RAZORPAY_KEY_ID (rzp_test_ only) and RAZORPAY_KEY_SECRET with automatic capture in the test account. Orders are priced on the server. A valid checkout signature and captured INR amount with matching order and no refund are required. Pending callbacks can be retried. There is no asynchronous settlement or refund reconciliation.
- For WhatsApp set APP_ID, APP_SECRET, CONFIG_ID, VERIFY_TOKEN and VERSION. Configure Meta Embedded Signup for Business App Coexistence, business messaging and management access, HTTPS login domain and redirects. Register /webhook with VERIFY_TOKEN and subscribe to messages. Confirm the configured Graph version, app review and number eligibility with Meta. Signup expects the Coexistence completion event with WABA and phone number IDs. Use a consenting pilot number and replace sample data.
- Only WhatsApp and booking intake support provider activation. Authorize the purchased number, test a matching input, then explicitly confirm real replies. One owner, one number and one active profile per process. Restarting clears the in-memory token, active profile and event deduplication set. Reconnect and retest. Pause before handling conversations manually. Revoke access in Meta. Deleting a draft retains test billing and activity records.

## Limits and next phase

Responses use English keyword rules or editable trigger/response pairs. Extra preferences are stored only. Appointment requests require staff confirmation. No generative model, telephony, email, CRM, ticketing, calendar, social publishing or custom workflow runtime is connected. No external notification delivery. Staff requests suppress one reply. No background retry queue or guaranteed delivery. The local API serializes requests and uses a per-process rate limit. It is for a single-process pilot. Add verified accounts, tenant storage, managed token encryption, durable event processing, consent, account deletion, payment reconciliation and reviewed legal pages before a commercial launch.

<details><summary>Archived prototype notes, superseded by the instructions above</summary>

Use Node.js 24. No npm install is needed. Run `node server.js` and open http://127.0.0.1:3000 for practice. Run `node --test test.js` for offline tests with a simulated Graph API. The sample salon is fictional. Drafts stay in browser storage. Never enter customer or patient information.

## Checkout

Choose a package, enter an Indian business mobile number, and open checkout. With no keys, the modal simulates a payment locally. No funds move. Set up your draft after checkout, save it and open My automations in the same browser to revisit it.

For optional Razorpay test checkout set HTTPS ORIGIN, ADMIN_PASSWORD and both RAZORPAY fields in .env. Use only test keys and test data. Configure automatic capture in the test account. Run `node --env-file=.env server.js` behind the HTTPS proxy. Sign in as owner. Code creates an INR order, verifies the signature, checks capture and amount, and binds activation to the ordered package and number. Provider requests were tested with mocks only. Orders exist in server memory, including the entered number. The browser stores only its last four digits plus test order ID, business details and settings. Test payments have no commercial value. Do not put this on a public storefront. Add durable payment reconciliation, payment webhooks, multi-user authentication and refund handling before commercial use.

## Connect an eligible WhatsApp Business app number
Start with Razorpay test checkout configured. Simulated browser payments cannot activate WhatsApp.

1. Set up a Meta developer app with WhatsApp and Facebook Login for Business Embedded Signup for existing Business app users. Check current eligibility, review and provider requirements in [Meta's guide](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users). Configure business messaging and management permissions and any required business permissions. Check your selected Graph version and signup event format. This pilot expects the Coexistence finish event with both identifiers.
2. Put one server process behind an HTTPS reverse proxy to loopback port 3000. Configure your HTTPS domain for the Meta JS SDK and login redirects. Rate limit owner login and exclude request bodies, authorization headers and webhook query strings from logs. The private demo URL cannot serve as this endpoint.
3. Copy .env.example to .env locally. Set ORIGIN to the exact HTTPS origin without a trailing slash. Supply your Meta app ID, secret and signup configuration ID. Generate independent long random secrets for VERIFY_TOKEN and ADMIN_PASSWORD (at least 32 characters recommended). Keep secrets out of Git, browser code and chat. Run `node --env-file=.env server.js`. Incomplete settings leave only practice mode available.
4. In Meta set the callback to ORIGIN/webhook with the matching VERIFY_TOKEN and subscribe to messages. Visit your HTTPS origin, sign in as owner with ADMIN_PASSWORD. Replace all sample details. Open a saved automation after checkout, enter the number including country code and approve it through Meta. This subscribes the app to the selected account. The server checks the first page of numbers and requires Cloud API and business app flags. If provisioning is incomplete, check Meta before retrying.
5. Use a dedicated eligible pilot number. Review the draft, then reopen the automation in My automations and activate only when authorized to reply to real customers. Test with a consenting sender. Verify replies on their device. Pause after testing. Revoke the business integration in Meta to remove access. Pausing only stops new automated replies.

## Pilot limits

No live Meta test has been performed. No history or contact import. Single owner and number per process. A restart clears the token, active profile and deduplication cache and requires reconnection. It does not revoke Meta permissions. Browser draft edits require activation to update live rules. Only recent inbound English text messages trigger keyword rules. No generative AI, calendar, booking confirmation, reminders or persistent staff takeover. A request for staff suppresses the reply to that message only. Monitor the phone and pause when handling customer conversations. Failed sends are logged without customer data and require manual review. No delivery tracking or guaranteed retries. Before a public launch add tenant isolation, durable encrypted storage, a queue, delivery monitoring, consent and deletion controls, manual takeover state and abuse protection.

## Nine-choice prototype
The selector includes WhatsApp AI, AI voice calling, email, lead generation, customer support, appointment booking, sales follow-up, social media and custom AI. Older entries are retained for existing saved drafts. Pricing is illustrative. The hosted build simulates checkout. Only WhatsApp and appointment requests have a server path for Meta activation after verified test checkout. Other options simulate an event or phrase and a customizable response. Typing the configured trigger into the preview tests the workflow. There is no generative AI, telephony, email sending, scheduling, social publishing or calendar confirmation.
</details>

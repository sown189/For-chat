# Finessers 0.5 release gate — private test candidate

## Verified vs outstanding
- 30/30 actual Chromium DOM fixture tests passed on the identical operator.js blob 72f6b6d69a5bc2f08cc4d17484e74130fb35614a. These are local synthetic pages, not 30 external websites or live AI tasks.
- Reproduce: install Python Playwright, install its Chromium, run `python tests/browser_fixture.py` (or set CHROMIUM_PATH to your installed Chromium). Run `npm run test:release` for mocked billing/entitlement tests and `npm run build` for packaging tests.
- Desktop extension installation, real Chrome extension permissions, live AI reasoning, real test checkout, webhook delivery and usage counter concurrency must still be tested. Do not charge or market as finished.

## Provisioning — no secrets in Git or client bundle
Create a dedicated Finessers Supabase project in the approved organization; confirm any cost first. Apply release/schema.sql only there; verify RLS, service-role grants, auth email verification, rate limits, and concurrent usage reservation. Set staging-only variables via secure hosting dashboard:
FINESSERS_SUPABASE_URL, FINESSERS_SUPABASE_ANON_KEY, FINESSERS_SUPABASE_SERVICE_ROLE, FINESSERS_STRIPE_TEST_KEY, FINESSERS_STRIPE_PRICE_ID, FINESSERS_STRIPE_WEBHOOK_SECRET, FINESSERS_OPENROUTER_KEY, FINESSERS_TEXT_MODEL, FINESSERS_VISION_MODEL, FINESSERS_EXTENSION_ORIGIN. FINESSERS_RELEASE_ENABLED=test only after test credentials and checks are complete.
Use an explicitly selected Stripe sandbox/test account, a recurring USD $19.99 monthly test price, and signed webhook endpoint /api/release-webhook. Never use live credentials in staging. Use a dedicated provider key with a low spending cap. Check the exact Chrome extension ID and preview authentication compatibility; do not remove access protection casually.

## Mandatory acceptance gates
1. Install unpacked in desktop Chrome, test local click, typing, scroll, stop, permissions, stale actions, reconnect.
2. Complete at least ten consenting live browser navigation/research tasks; check outputs, latency, provider cost, and failure rate. Verify screenshot opt-in and multi-step behavior; no automated graded submissions.
3. Create a test customer, complete a sandbox payment; check access before/after payment, failed payment, cancellation, expiry, duplicate checkout, wrong-user isolation and usage limits; verify actual signed webhook delivery and replay handling.
4. Verify no provider secrets in ZIP/browser logs. Security review: auth rate limits, CSRF/CORS, token lifetime, raw webhook body, atomic quota, privacy/data handling, provider retention, deletion, refund/cancellation.
5. Review pricing/allowance (proposed $19.99, 200 requests per calendar month) against actual cost and beta feedback. Finalize legal text and operator contact details. Verify Chrome Web Store requirements; upload a root-manifest package under owner-controlled developer account. No publication before owner approval.
6. Recruit 10–20 consenting testers. Review bug reports and retention. Only then approve production payments and public launch.

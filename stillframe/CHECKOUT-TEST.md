# Stillframe $19.99 Your Art checkout preview
This is a test-only integration. No real payments can be taken: live Stripe keys and live Checkout sessions are rejected. Built-in art and the existing upload preview stay available.

## Configure and verify
- In the Minabocks Netlify project, add a server-only Functions-scope variable `STILLFRAME_STRIPE_TEST_SECRET_KEY` with a Stripe sandbox/test key. Do not enter the key in chat, repo, or a client-side variable. Use a key with Checkout Session creation and read access. Redeploy after adding it.
- Optionally register a Stripe **test** event destination at `https://minabocks.com/stillframe/api/checkout-webhook-test` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Save the signing secret as `STILLFRAME_STRIPE_TEST_WEBHOOK_SECRET` (Functions scope). Checkout can verify directly with Stripe without this webhook. A test return URL never unlocks anything.
- On the display, open /stillframe/upgrade/. Start the $19.99 test checkout, then open the link or scan it on a second device. Use a Stripe test card only. The original display should unlock after Stripe confirms payment, and retain the test unlock upon reopening.
- The Back to Stillframe link enters `?paid-test=1`, which gates the sender pairing at the server. Unrelated visitors still have the existing upload preview. `STILLFRAME_ENFORCE_TEST_UNLOCK=true` enforces the test gate site-wide; leave it unset on the public preview unless intentionally testing in a separate deployment.
- The browser cookie only identifies the display to Stillframe. The test unlock is stored separately from the artwork, and images remain display-local. Test purchases currently apply to that browser. Clearing site data can lose access; a production purchase-recovery path still needs design.
- Before accepting real payments, test device-to-device upload on hardware and confirm Vizio partner payment requirements. Do not use this endpoint for live purchases.

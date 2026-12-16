# PAAKS Purified Water website

Next.js static marketing website. Node.js 22 is used in CI.

## Development and release

Run `npm ci`, then `npm run dev` for local development. Run `npm run build:release` for deployment: it builds, removes internal artifacts, adds CSP protection, checks all pages/assets and runs the dependency audit. Deploy only the hardened `out/` output. `npm run build` by itself is not a release build. `npm run verify:release` performs the same hardening/checks on an existing export. `npm run start` is not used for static exports.

## Current pages and features

Homepage; products; sachet, dispenser-refill and empty-bottle detail pages; quality; delivery and dispenser cleaning; corporate/event supply; distributors; referrals; about; FAQs; contact; privacy. Eight native disclosure cards explain the purification sequence. Planned 500ml/750ml bottled water is clearly labelled as a concept, not a currently orderable product.

Enquiries are prepared in the browser and opened in WhatsApp; customers must send the message themselves. No enquiry database or payment processing is implemented. Corporate/event/delivery enquiries support sachets, refills, empty bottles and mixed supply. Cleaning enquiries collect equipment, machine count and location. Preferred dates use the visitor's local date and are checked again at submission.

Approved contacts: 0596 531 880 / 0204 760 043; sales@paakspurifiedwater.com; Choggu Yipala, Gurugu Road, Tamale; GhanaPost GPS NS-072-7649. WhatsApp uses the first number. Business map coordinates: 9.4391811, -0.861773. Tagline: PURE. SAFE. TRUSTED.

Maps load after visitor action. Expansion city markers do not confirm delivery coverage. Certification documents are pending, customer logo permissions need confirmation, and the referral programme remains a proposed pilot. Product concept imagery is labelled illustrative.

## Hosting and outstanding work

The domain is connected to Sites. The current audience remains owner-private, and robots.txt blocks indexing. At an approved public launch, change access and indexing together and test both domain variants without signing in.

Application response headers require hosting-level verification/configuration; meta CSP cannot provide frame-ancestors. Browser, mobile, screen-reader and performance QA remain outstanding. Current export excludes the factory layout; historical repository copies have not been erased.

Source mirror: https://github.com/emmapaakwesi-source/paaks-website
`.openai/hosting.json` retains the Sites identity. Never commit credentials.

## Free website traffic analytics (optional)

Google Analytics 4 (GA4) is an optional no-cost reporting option for site visits and engagement. The static site does **not** need a paid tracking plugin. To activate:

1. In Google's free Analytics service, create or select a GA4 property and a **Web** data stream for `https://paakspurifiedwater.com`.
2. Copy the stream's **Measurement ID** (format `G-XXXXXXXXXX`). It is not a password and must not be confused with the GA4 numeric property ID.
3. Supply `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX` in the *build environment* used by the site deployment, or in a local `.env.local` (never commit an actual ID unless you intend it to be public). Build again using `npm run build:release`, then publish the resulting `out/`. Changing an environment variable without rebuilding a static export will not activate tracking.
4. In a fresh browser, accept analytics consent; check GA4 Realtime for a `page_view`. Click a WhatsApp link or a telephone link and check for `whatsapp_click` or `phone_click`. The form emits `whatsapp_enquiry_prepared` when a valid WhatsApp enquiry is prepared; this is **not** a confirmed customer order and the event carries no form fields.
5. Decline analytics and verify in browser developer tools that no Google Analytics script or analytics network request is made. Revisit `/privacy` to change analytics preferences.

Analytics remains completely inactive if the Measurement ID is empty or invalid. No form data or personal identifiers are sent in event parameters. Consent is stored locally in the visitor's browser. This tracks only opted-in browsers, so figures undercount total site traffic; ads and remarketing are not enabled. Google Search Console (free) separately reports Google search visibility, **not** total website visits. For monthly management reporting, use free GA4 acquisition, engagement, pages and events reports; add order-success tracking later only if an order system can verify completed orders.

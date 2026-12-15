# Sun Over The Cloud

A progressive weather web application designed for exploring live meteorological conditions, multi-day forecasts, and monthly climate history graphs.

---

## Features

- **Live Weather & Forecasts**: Real-time temperature, feels-like, wind, humidity, sunrise/sunset, and precipitation data powered by MET Norway, enriched with 15-minute high-resolution next-hour precipitation forecasts (`minutely_15`) from Open-Meteo.
  - **Explicit 1-Hour and 24-Hour Precipitation Indicators**: The conditions grid provides clear, compact precipitation metrics:
    - **"Rain 24h"** and **"Snow 24h"** (`Pluie 24h` / `Lluvia 24h`, without unwanted spacing between numbers and units) show rolling 24-hour accumulations from MET Norway.
    - **"Rain 1h"** (`Pluie 1h` / `Lluvia 1h`) is displayed directly in the conditions metrics whenever upcoming precipitation is expected within the next hour (from Open-Meteo `minutely_15`, or falling back to MET Norway `next_1_hours` precipitation if Open-Meteo times out or is unavailable).
  - **Next-Hour 15-Minute Rain Forecast**: Whenever precipitation is expected within the next 60 minutes, the top current-weather card on both desktop and mobile automatically displays a "Rain in the next hour" section with the upcoming 4 quarter-hour (15-minute) slots, showing each slot's local time, visual intensity bar, and millimeter amount (`mm`). On desktop, a compact one-line version of those four slots is also shown directly in each **collapsed** favorite card, so the next-hour rain is visible without expanding the card. The section header also displays the **total precipitation expected during the next hour** (sum of the 4 slots), and hovering any slot reveals its exact quarter-hour window and amount (e.g. `14:15 – 14:30 · 1.2 mm`). When all 4 upcoming 15-minute slots are dry (`0 mm`), the section remains hidden to keep the card compact. Open-Meteo `minutely_15` enrichment uses a single fast 2-second timeout so a slow upstream never stalls `/api/onecall`.
  - **Prioritized, Deduplicated Weather Refreshes**: The mobile carousel and the desktop favorite cards both mount (one of them hidden by CSS), so the same locations used to be requested twice and all at once — a five-location PWA could fire around 20 MET Norway/Open-Meteo calls within a second, and the late ones lost their `minutely_15` rain slots. Client requests now share one in-flight request per location, are queued by priority (the visible carousel slide first, then its neighbours) with a small gap between upstream calls, and resolved results are briefly reused. MET Norway and Open-Meteo calls also get one short retry on `429`/`5xx` responses, so later favorites keep their next-hour rain forecast instead of silently falling back to stale data.
  - **Desktop Weather Card Readability & Non-Wrapping Text**: The top weather card layout balances left and right columns across viewports (`md:grid-cols-2 lg:grid-cols-3` condition grid with a reserved minimum width for the primary weather info). Long city names (e.g. `Saint-Maur-des-Fossés`) stay legible without premature truncation, and inline mentions such as feels-like temperature `(X°C ressenti)` and precipitation badges enforce `whitespace-nowrap` to prevent awkward line breaks.
- **Monthly Climate History Graphs**: Interactive bar and line charts for monthly precipitation, humidity, and cloud cover powered by Open-Meteo, backed by Cloudflare KV caching (`monthsummary:*`, 2-hour TTL for the current month and 30-day TTL for past months) and a 6-second bounded upstream timeout that avoids cascading 20-second fallback stalls.
- **Mobile-Optimized PWA Experience & Zoom Prevention**:
  - Native application feel with touch gestures configured to prevent accidental pinch and double-tap zooming (`viewport` non-scalable, `touch-action: pan-y`, `overflow-x: hidden`, `overscroll-behavior-x: none`, and WebKit gesture suppression).
  - **Complete Zoom/Unzoom Suppression in PWA Mode**: When launched as an installed PWA (detected via `display-mode: standalone`, `fullscreen`, `minimal-ui`, iOS Safari `navigator.standalone`, or PWA launch parameters), all unwanted zooming and unzooming gestures are strictly prevented to deliver an authentic native app experience:
    - **Trackpad Pinch & Wheel Zoom**: Intercepts `wheel` events with `ctrlKey` / `metaKey` to block macOS trackpad pinch gestures and Ctrl+Wheel zooming.
    - **Keyboard Zoom Shortcuts**: Intercepts `Ctrl` / `Cmd` combinations with `+`, `-`, `0`, `=`, and numpad keys.
    - **Multi-Touch Pinch-to-Zoom**: Suppresses multi-finger `touchstart` and `touchmove` events on mobile touchscreens without impacting single-touch interactions (such as dragging favorite cards).
    - **WebKit Native Gesture Suppression**: Captures and cancels iOS Safari `gesturestart`, `gesturechange`, and `gestureend` events.
    - **Double-Tap Zoom Protection**: Suppresses accidental double-tap zooming on non-interactive elements while preserving instant click responsiveness on buttons, links, and form fields.
    - **iOS Input Focus Stability**: Enforces minimum 16px font sizing on inputs and selects in PWA mode to prevent iOS Safari from automatically zooming into form fields.
  - **Preserved Browser Accessibility**: Outside of PWA standalone mode, standard desktop browser zoom shortcuts and pinch gestures remain fully operational for accessibility.
  - **Single-Line Header**: Seamless horizontal navigation on mobile. When authenticated, the account action compresses into a symbol button (`Settings` gear on Home, `Home` icon on Account).
  - **Mobile Sticky Footer Navigation**: A fixed bottom navigation bar on every page (mobile only) with **Home** (back to the weather page), **Favorites** (a list icon shown automatically when authenticated with more than 2 favorite locations, opening the vertical [`/favorites`](/favorites) list), **Search** (opens the dedicated full-page search view), and **My Account**. The bar respects the iOS safe area (`pb-safe-bottom`) and a `shrink-0` spacer below the footer reserves the bar's full height (`calc(4rem + env(safe-area-inset-bottom))`), so the last footer row is never hidden behind it — even on pages taller than the viewport, where the spacer used to be flex-shrunk to zero.
  - **Mobile Favorites Vertical List (`/favorites`)**: When an authenticated mobile/PWA user has 3 or more favorite locations, tapping the list icon in the sticky footer opens a vertical list of all saved favorites displaying each location's flag, name, current weather icon, and temperature (loaded instantaneously from IndexedDB). Tapping any location in the list navigates to the Home page and scrolls the horizontal carousel directly to that location's slide.
  - **Dedicated Mobile Search Page (`/search`)**: A full-page search view (header/footer preserved) replacing a fragile overlay panel. Tapping a result row navigates home and displays that location (the weather is fetched, persisted and focused in the carousel via a `sessionStorage` hand-off). Logged-in users can also add a result to their favorites directly from the results with a star action:
    - A successful add is written to the local IndexedDB favorites cache immediately, so the location shows up on the home carousel and in the account list without waiting for the next server refresh (the server stays the source of truth on the following sync).
    - A failed add surfaces an explicit error and leaves the star actionable: the favorite is never reported as saved when it is not, and it is not added to the local cache either.
  - **Swipeable Location Carousel (Mobile, Logged-In)**: On mobile, the home page is centered on a single location: a full-height weather view (current conditions, forecast and on-demand graphs — the same view as an expanded favorite card) that can be swiped horizontally to switch between all saved locations, with page indicator dots for quick jumps.
    - Built on native CSS scroll-snap (no carousel dependency); each slide scrolls vertically while swiping switches slides horizontally.
    - Every slide owns its data through the shared `useLocationWeather` hook: instant render from the IndexedDB cache, then transparent background refresh (same stale-while-revalidate lifecycle as favorite cards).
    - The last selected/searched location appears as an extra first slide while it does not match any favorite, and a fresh search selection (from the dedicated `/search` page) automatically brings its slide into view.
  - **Mobile Bottom Bar & Below-the-Fold Footer**: Language selector (`BottomControls`) and logout button are positioned cleanly at the bottom of the page before the footer. On mobile viewports, `<main>` reserves at least the full viewport height below the header (`min-h-[calc(100dvh-3.75rem-var(--safe-top))]`), ensuring that on short pages (such as `/search` before any query is entered) `BottomControls` and `Footer` remain below the fold and only appear above the sticky navigation bar when scrolling down.
- **Instant Visual Load via Local Database (IndexedDB & PWA Stale-While-Revalidate)**:
  - Local IndexedDB database (`sun_over_the_cloud_pwa_db`) stores weather snapshots, multi-day forecasts, and user favorites.
  - On app launch, cached information is rendered immediately (0ms visual delay) instead of waiting for network requests.
  - **Smart Expiration Filtering**: Expired past forecast hours and elapsed 15-minute precipitation slots are automatically filtered out. When opening after an interval (> 2 hours), current conditions are seamlessly projected from the forecast prediction for the current hour, and the feels-like temperature is recomputed with `calculateFeelsLike` using the projected temperature, cached humidity, and wind speed instead of copying the air temperature verbatim.
  - **Transparent Background Synchronization**: Fresh meteorological observations and multi-day forecasts are fetched in the background from MET Norway and Open-Meteo, smoothly updating the interface and local IndexedDB store.
  - **Resilient PWA Safe Areas Across Navigation**: The header, fixed footer navigation and mobile carousel all derive their iOS notch/Dynamic Island and home-indicator spacing from the `--safe-top` / `--safe-bottom` custom properties, paired with `apple-mobile-web-app-status-bar-style: black-translucent` so the standalone iOS webview extends behind the status bar instead of stacking `--safe-top` below an opaque native bar. Because Next.js client-side navigation (and some iOS WebKit versions) can make `env(safe-area-inset-*)` resolve to `0`, a `SafeAreaInsets` controller measures the real insets, repairs a missing `viewport-fit=cover` viewport tag, and re-applies the last known per-orientation values after every navigation (while forcing `--safe-top: 0px` if an already-installed iOS WebClip still runs below an opaque status bar). The header therefore never slides under the Dynamic Island and the carousel height (and its page-dot gap) stays stable, while regular browser tabs keep using the native `env()` values.
  - **Automatic PWA Service Worker Updates**: The service worker (`/sw.js`) is registered with `updateViaCache: 'none'`, checks for updates whenever the app returns to the foreground (`visibilitychange` / `focus`), and treats both document navigations and Next.js App Router RSC payloads (`_rsc` / `RSC: 1`) as network-first (`cache: 'no-store'`), ensuring new deployments appear immediately without having to force-quit the installed PWA. Its install step precaches only files that actually exist (a single missing URL used to abort the whole install), static fetches are retried once before falling back to the cache, and a cache miss always resolves to a real `Response` instead of `undefined`.
  - **Crash-Proof Chunk Loading (Firefox)**: A tiny inline guard runs while the initial HTML is parsed and watches for failed `/_next/static/*` scripts or stylesheets. On the first failure it reloads the page once with a `?chunk_retry=1` marker (which prevents reload loops and is removed after a successful load), so a transient network hiccup or a stale cached app shell can no longer leave the app unhydrated with an endless loading screen — the issue that used to affect Firefox first loads while Chrome happened to recover.
- **Favorite Locations on Home**:
  - When logged in, favorite locations are displayed as cards directly above the search bar (desktop; on mobile they are presented as the swipeable carousel described above).
  - Collapsed view displays location name, country flag, current temperature, and weather icon/condition with a quick un-favorite action button.
  - Clicking a favorite card smoothly expands it with lazy-loaded full-day and multi-day forecasts, while keeping monthly graphs accessible on-demand via a button.
  - **Single-Card Display & Mutual Exclusivity (Desktop)**: On desktop viewports, exactly one expanded weather card is open at any time. Clicking to expand a favorite card automatically dismisses the search weather card and collapses any previously expanded favorite. Conversely, selecting a location from search collapses any open favorite card. In addition, when landing on the home page, if the current geolocated or restored location already belongs to the user's favorites, it is not duplicated in the search section.
  - **Smooth Viewport Scroll Management**: Expanding or collapsing cards dynamically shifts the document height. The viewport scroll is smoothly animated and positioned so that the newly opened card or search result remains comfortably framed in view without jumping or disorientation.
  - **Drag & Drop Organization**: An "Organize" button next to "My Favorite Locations" activates reorder mode, enabling favorites to be repositioned via desktop drag-and-drop, mobile touch gestures, or accessible up/down controls with instantaneous IndexedDB persistence and background backend synchronization.
- **Interactive Search & "New City" Section**:
  - When favorites or popular cities are present, a dedicated "New city" section title clearly separates favorite cards from the location search input.
  - Autocomplete location search with geolocation fallback. Results are ranked by population, so major cities (e.g. Boulogne-Billancourt for "Boulogne") surface before tiny same-prefix villages.
  - **Separator-insensitive search**: the geocoder indexes compound names with hyphens ("Saint-Maurice-de-Lignon"), but users type spaces and mixed casing ("Saint Maurice de Lignon", "SAint-Maurice de Lignon"), which used to return nothing. `/api/search` now expands each query into its separator variants (hyphen-joined and space-joined), queries them in parallel and merges the answers, deduplicating the same place returned by several variants and ranking an exact name match first (accent-insensitive, like the geocoder itself) before falling back to population. A single-word query still costs exactly one upstream call, all variants share one normalized KV cache key, and a failing variant never hides the results of the others.
  - **Reliable "Use my location"**: tapping the map-pin selects the current position and keeps it visible (a programmatic clear of the input no longer dismisses the freshly selected result). The debounced search also no longer re-runs on every render, so stale results can no longer overwrite a fresh selection.
  - Search results include an immediate "Add to favorites" toggle button.
  - **Instant clear button**: when the field contains text, a cross button empties the query and wipes the current results in one tap (no need to delete the text character by character).
  - **30-day sliding geolocation consent**: a successful "Use my location" is remembered locally for 30 days (refreshed on each use) together with the resolved position, so the app can restore "my location" on later launches without re-triggering the browser permission prompt. Denying the permission clears the cached consent.
  - Last searched location can be dismissed via a close button, clearing cached weather and stored selection.
- **Forecast Display**:
  - **Rolling Next-Hours Forecast**: The first forecast block ("Next hours") presents a rolling 24-hour window of upcoming hourly slots starting from the current local time.
  - **Full 24-Hour Calendar Days**: Subsequent forecast groups ("Tomorrow" and upcoming days) display full calendar days (00:00 to 24:00) with complete hourly slots, representative midday condition icons, and daily min/max temperatures, ensuring "Tomorrow" is never truncated by the rolling next-hours window.
  - **Mobile-Responsive Hourly Slots**: Compact horizontal scrolling strips with compressed card padding show at least 5 slots simultaneously without horizontal scrolling on mobile viewports.
  - **Compact Day Headers**: Each expandable day row ("Next hours", "Tomorrow", weekday names) renders its label, representative weather icon and daily min/max temperatures in a slightly larger type for readability, while trimmed vertical paddings/margins keep the row from growing taller, so more days stay visible without extra scrolling on mobile/PWA.
  - **Sunrise & Sunset Markers**: Every day's hourly strip interleaves a sunrise and a sunset marker at their exact time slot (computed locally from the coordinates with `suncalc`, so it works for any forecast day, not only today). Scrolling a day horizontally shows when the sun rises and sets, with the marker time matching the surrounding hourly slots and its label translated in English, French, and Spanish. Polar days/nights, where the sun never rises or sets, simply omit the corresponding marker.
- **Internationalization (i18n)**: Full support for English, French, and Spanish with dual persistence: locally in IndexedDB (`preferences_cache` store) + `localStorage`, and remotely on the user's D1 account (`preferred_language` column via `migrations/0004_add_preferred_language.sql` and `POST /api/language`). On sign-in from a fresh browser where the default language was never explicitly changed, the account's saved language preset automatically overwrites the untouched default; explicit local choices are preserved, and authenticated changes sync immediately to D1.
- **Consistent Typography & Console Hygiene**: The Geist font variables are wired into Tailwind's font tokens (`--font-sans` / `--font-mono`), so the preloaded typeface is actually rendered instead of downloaded and ignored, and the unused Geist Mono family is no longer preloaded. This also removes Firefox's "preloaded resource was not used" console warnings.
- **User Authentication & Accounts**: Secure PBKDF2 credential hashing, Google OAuth, 30-day session cookies with sliding (rolling) session renewal on active app usage, and account management (where clicking "Change My Password" opens the password form directly in place of the button, restoring the button once saved or cancelled). Changing the password requires re-entering the **current** password — a stolen session cookie alone can no longer rotate the password and lock the owner out — and every flow that sets a password (registration, change, reset) enforces the same 15-character minimum through the shared policy in `src/lib/passwordPolicy.ts`. A failed Google sign-in redirects back to the home page with a visible, translated amber banner (instead of silently returning the visitor logged out), and the `?error=` parameter is stripped from the URL so a refresh does not show it again. Each user's last sign-in timestamp (`last_login_at`, integer Unix milliseconds matching `created_at`) is automatically initialized upon registration or first OAuth sign-in, and updated in D1 upon each successful sign-in (email/password or Google OAuth) for administration dashboards (`cloudflare-sites-administration`).
- **CSRF Origin Checks & Registration Anti-Spam**: Every custom mutating API route (register, login, logout, password change/reset, account deletion, favorites, the sliding-session refresh in `check-auth`, the `/api/search` cache write and the cron writer) rejects a present cross-site `Origin`/`Referer` with `403 {"error":"invalid_origin"}`, while requests without either header (curl, tests, same-origin navigations) stay allowed. Registration also rejects RFC 2606 reserved domains, the `.example`/`.test`/`.invalid`/`.localhost` TLDs, `example-*` test artifacts and a list of disposable mailbox providers with a generic `400` message; `E2E=1` / `NODE_ENV=test` explicitly bypasses that policy for the e2e journeys that use `@example.com`. The session cookie stays `SameSite=Lax`, so no double-submit token is required.
- **Google OAuth Login CSRF & PKCE Protection**: Each Google sign-in starts with a single-use transaction (`state` + PKCE `code_verifier`) stored in a 10-minute `httpOnly` `oauth_tx` cookie. The callback rejects any flow whose echoed `state` was not started by the same browser (login CSRF: an attacker can no longer force a victim into completing the attacker's own login), completes the token exchange with the S256 `code_verifier` (intercepted authorization codes are useless without it), consumes the transaction cookie in a single step, and refuses to provision an account from an email Google reports as unverified. Failures redirect home with explicit `?error=` codes (`oauth_not_configured`, `oauth_state_unavailable`, `state_mismatch`, `email_not_verified`, `oauth_failed`).
- **Optimistic Auth**: Favorites render instantly from a local session flag, with background verification and a header sync spinner.
- **Privacy Policy & Terms of Service**: Dedicated legal routes ([`/privacy`](/privacy) and [`/terms`](/terms)) detailing data protection (minimal retention, Argon2 credential hashing, client-side geolocation consent, GDPR account deletion rights) and service conditions. Both pages support dark mode, responsive typography, and full English, French, and Spanish translations.
- **Footer Links**: Links to the author's Personal Page (`louisvolant.com`), Portfolio (`louisvolant.com/portfolio`), Privacy Policy, Terms of Service, copyright notice, and the theme toggle share a single compact footer row.
- **Sitemap & Search Engine Optimization (SEO)**: Dynamically generated [`/sitemap.xml`](/sitemap.xml) via Next.js App Router metadata route covering all public indexable pages (`/`, `/search`, `/register`, `/privacy`, `/terms`) with optimized change frequencies and priorities. Private user portals (`/account`) and internal APIs (`/api/`) are disallowed in `robots.txt` to prevent search engine indexing of authenticated surfaces.

---

## Configuration

Create a `.env.local` file in the project root with the required environment variables:

```env
# Session Cookie Secret — mandatory in production: the server refuses to sign
# or verify sessions (fail closed) when it is missing.
SESSION_COOKIE_KEY=...

# MET Norway User-Agent (Terms of Service requirement)
MET_NO_USER_AGENT=SunOverTheCloud/1.0 contact@yourdomain.com
```

D1 and KV need no environment variables: they are Cloudflare bindings declared in `wrangler.toml` (see [Data storage](#data-storage-d1--kv) below).

---

## Getting Started

### Installation

```bash
npm install
```

### Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser. `next dev` proxies the Cloudflare bindings (`DB`, `CACHE`) through `initOpenNextCloudflareForDev()` (configured in `next.config.mjs`), so the local D1/KV emulation is used. To run the real Worker locally instead (closer to production), use:

```bash
npm run preview
```

### Browser Console Debug Logging (`DEBUG=TRUE`)

By default, verbose client-side debug logs (weather payload inspection, IANA timezone formatting, `useEffect` trace logs, and IndexedDB cache diagnostics) are suppressed to keep the browser console clean. To enable them at runtime, open the browser DevTools console and run:

```js
DEBUG=TRUE
// or persist across reloads:
localStorage.setItem('DEBUG', 'TRUE')
```

### Quality Verification

Before committing or pushing changes:

```bash
# Build production bundle
npm run build

# TypeScript validation
npx tsc --noEmit

# End-to-end tests
npx playwright test
```

**End-to-end onboarding journey** (`tests/e2e-onboarding.spec.ts`): chains the full visitor lifecycle — first search, registration, adding favorites, password change (including the rejection of a wrong current password before the correct one is accepted), favorite removal, logout and login with the new password — against an in-memory fake backend. It covers the real frontend (routing, forms and validation, optimistic auth, IndexedDB restore, session hand-off) while running deterministically without a database or external APIs.

**Add favorite from the search page** (`tests/favorite-from-search.spec.ts`): an already logged-in user adds a location from the dedicated mobile `/search` page and finds it on both the home carousel and the account list; a failing `add-favorite` request surfaces an error instead of filling the star, and the location is not listed anywhere.

**Search query helpers** (`tests/search-query.spec.ts`): pure unit tests for the separator-variant expansion, the shared cache-key normalization, the coordinate-based deduplication and the exact-name-then-population ranking, with no server and no network involved. The end-to-end behavior is covered by `tests/api-weather.spec.ts`, which queries the live geocoder and asserts that a spaced or mixed-separator query still returns the hyphenated place as its first result.

**Forecast day-header density** (`tests/forecast-header-density.spec.ts`): on a mobile viewport, measures the computed font sizes of a forecast day label and min/max temperature (asserting they were enlarged) together with the row height (asserting the tighter paddings/margins keep it compact), so the two adjustments cannot silently drift apart.

**Last login tracking in D1** (`tests/last-login-tracking.spec.ts`): verifies that `last_login_at` is initialized upon password and OAuth account registration, updated upon password and Google OAuth login, and gracefully handles unmigrated schemas without interrupting authentication.

**Weather and search Edge CDN caching** (`tests/api-cache-headers.spec.ts`): verifies that `/api/onecall`, `/api/forecast`, `/api/search`, and `/api/onecallmonthsummary` return explicit `Cache-Control` headers with `s-maxage` and `stale-while-revalidate` directives to allow Cloudflare CDN edge caching and minimize Worker CPU time.

**Next.js global cache header rules** (`tests/next-config-headers.spec.ts`): verifies that `next.config.mjs` configures immutable caching on static assets, 24-hour edge caching on metadata, and 1-hour Edge CDN caching on pages without clobbering `/api/*` route headers.

**PBKDF2 serverless password hashing** (`tests/password-utils.spec.ts`): verifies that `passwordUtils.ts` uses 30,000 PBKDF2 iterations to bound CPU consumption on Cloudflare Workers single-core isolates while maintaining backward compatibility with legacy 100k hashes.

**Shared password policy** (`tests/password-policy.spec.ts`): verifies that every flow setting a password enforces the same 15-character minimum (`src/lib/passwordPolicy.ts`) and that malformed input (missing, empty, non-string) is rejected deterministically.

**Google OAuth login CSRF & PKCE** (`tests/oauth-state.spec.ts`): verifies that each login attempt carries a unique URL-safe `state` and `code_verifier`, that the S256 code challenge matches the verifier sent on token exchange, that a foreign/missing echoed state is rejected in constant time, and that the login route fails closed (explicit `?error=` redirect) when Google is not configured or the transaction cookie cannot be stored.

**Hashed password reset tokens** (`tests/reset-token-security.spec.ts`): verifies against an in-memory D1 double that only the SHA-256 hash of an emailed token matches the stored row (presenting the leaked `token_hash` itself fails), that a valid token is redeemed exactly once and consumed, that unknown tokens never touch the password, and that the reset endpoint enforces the shared 15-character policy.

**Cron scheduler batching and pagination** (`tests/cron-scheduler.spec.ts`): verifies that `/api/cron/scheduler` processes locations in bounded chunks, handles empty lists gracefully, and returns pagination metadata to eliminate Worker CPU spikes. It also verifies the bearer-secret gate (`CRON_SECRET`): without a configured secret the endpoint stays open outside production, while a configured secret rejects missing, wrong or malformed `Authorization` headers with `401` and accepts the exact value.

**Timezone offset memoization** (`tests/timezone-offset.spec.ts`): verifies that `getTimezoneOffsetSeconds` in `metNorwayService.ts` calculates and memoizes IANA timezone offsets in memory (12h TTL), handles invalid timezones gracefully, and avoids repeated ICU `Date.toLocaleString` CPU costs on weather requests.

**Package dependencies and security overrides integrity** (`tests/dependencies-integrity.spec.ts`): verifies that `package.json` contains no duplicate dependencies between `dependencies` and `devDependencies`, asserts that transitive security overrides (`serialize-javascript`, `deepmerge`) are active, and validates that core frameworks (Next.js 16.4.6+ — the security-patched release — React 19.3.1+, Tailwind CSS 4.3.5+, `@opennextjs/cloudflare` 1.20.16+, and Wrangler 4.158.0+) satisfy modern security and stability requirements.

**Cloudflare Worker bundle verification** (`tests/worker-bundle.spec.ts`): verifies that `wrangler.toml` targets the correct entrypoint and assets directory, and asserts that `.open-next/worker.js` and `.open-next/assets` are properly compiled and populated by `@opennextjs/cloudflare`.

**Language preference persistence & account sync** (`tests/language-sync.spec.ts`): verifies D1 `preferred_language` persistence (`POST /api/language`, `/api/check-auth`, `/api/login`), graceful fallback on unmigrated schemas, IndexedDB `preferences_cache` storage, overwriting untouched default `'en'` with the account's preset on sign-in, and preserving explicit local choices.

---

## Cloudflare Workers Deployment

This app runs on Cloudflare Workers via the OpenNext Cloudflare adapter (`@opennextjs/cloudflare`).

### Architecture

- `open-next.config.ts` configures the `cloudflare-node` worker wrapper with `edge` converter, `fetch` external request proxy, and dummy incremental, tag, and queue caches, plus an external middleware using the `cloudflare-edge` wrapper and `node:crypto` as an edge external.
- `wrangler.toml` serves `.open-next/worker.js` with static assets from `.open-next/assets` (`ASSETS` binding), `compatibility_date = "2025-04-01"` and `nodejs_compat` flag. `keep_vars = true` preserves dashboard-managed variables on each deploy.
- `next.config.mjs` sets long-lived immutable caching for `/_next/static/*`, 24-hour edge caching for metadata (`sitemap.xml`, `robots.txt`, `manifest.json`, `favicon.ico`, icons), and 1-hour Cloudflare Edge caching (`s-maxage=3600`) for pre-rendered pages while preserving route-level `Cache-Control` headers on `/api/*` routes.
- Password hashing uses PBKDF2-HMAC-SHA256 through the Web Crypto API (`src/lib/passwordUtils.ts`), stored as `pbkdf2$sha256$<iterations>$<salt>$<hash>`. The iteration count is configured to 30,000 to keep CPU execution bounded (~50ms) on Cloudflare Workers single-core isolates while maintaining dynamic verification for existing 100k hashes. The previous WASM-based `hash-wasm` Argon2id could not run on workerd, which refuses runtime WebAssembly compilation ("Wasm code generation disallowed by embedder"), so every registration failed with a 500.
- **Native `fetch` everywhere on the server**: all outbound HTTP from API routes and server services must use the native `fetch` — never axios or Node-http-based clients such as node-mailjet. The Node.js http stack can hang on Cloudflare Workers until the runtime cancels the request ("Worker's code had hung"). This now covers the MET Norway service (`metNorwayService.ts`), the Open-Meteo day/month summary service (`oneCallService.ts`, used by `/api/onecallmonthsummary` and the cron scheduler), the Open-Meteo geocoding cache lookup in `/api/search`, and Mailjet password-reset emails (native `fetch` to `api.mailjet.com` with Basic auth, best-effort so a Mailjet outage never leaks account existence). Slow upstreams are bounded with `AbortSignal.timeout`.
- **Data storage is Cloudflare D1 + KV — no TCP database driver**:
  - **D1 (SQLite, binding `DB`)** holds the durable, relational data: `users` (including `created_at` and nullable `last_login_at` timestamps in milliseconds), `user_favorites` and `password_reset_tokens`. Password-reset tokens are persisted only as SHA-256 hashes (`migrations/0003_hash_reset_tokens.sql` renames the column to `token_hash` and expires the few pre-migration plaintext links), so a copy of the database alone can never redeem a reset link. The schema lives in `migrations/` (applied with `npm run db:migrate:local` / `db:migrate:remote`) and every query is a prepared statement executed at the edge (`src/lib/data.ts`). There is no connection to open, pool, or time out, which removes the whole class of cold-start handshake failures and "Worker's code had hung" (error 1101) typical of TCP-based database drivers on workerd.
  - **KV (binding `CACHE`)** holds the disposable caches: geocoding results and Open-Meteo day summaries, stored as JSON with a 30-day `expirationTtl` (`src/lib/cache.ts`). They regenerate on demand and are safe to lose.
  - The Google OAuth callback, credential login, registration, password change/reset, account deletion, favorites and the cron scheduler all read/write D1 through the typed helpers in `src/lib/data.ts`. Sessions are stateless: they live in a signed cookie (`src/lib/session.ts`), so there is no server-side session store. The signing key comes from `SESSION_COOKIE_KEY`; a production deployment without it fails closed (sessions can neither be signed nor verified) instead of silently falling back to a predictable hardcoded secret, while local development and tests use a random per-process key.
- **Cloudflare Edge CDN caching on weather and search APIs**: `/api/onecall`, `/api/forecast`, `/api/search`, and `/api/onecallmonthsummary` return explicit `Cache-Control` responses with `s-maxage` and `stale-while-revalidate` directives so repetitive meteorological and geocoding queries are answered directly by Cloudflare's global CDN cache without invoking the Worker, reducing CPU time to 0 ms for cached hits.
- **Cron scheduler batching and bounded concurrency**: `/api/cron/scheduler` processes favorite locations in bounded chunks of 3 with configurable pagination parameters (`limit`, `offset`) to smooth CPU execution and prevent p99 CPU timeout spikes on Cloudflare Workers. Because schedulers never send an `Origin` header, the endpoint is additionally gated by a bearer secret: requests must carry `Authorization: Bearer <CRON_SECRET>` (compared in constant time, `src/lib/cronAuth.ts`), and a production deployment without `CRON_SECRET` configured fails closed with `503 {"error":"cron_secret_not_configured"}` so no visitor can trigger mass upstream fetches. Set the secret with `wrangler secret put CRON_SECRET` and configure the external scheduler to send the header.
- **Timezone offset memoization**: `getTimezoneOffsetSeconds` caches IANA timezone offset calculations in memory (`src/services/metNorwayService.ts`, 12h TTL) to avoid expensive `Date.toLocaleString` formatting and ICU Intl runtime parsing on every weather request.

### Data storage & migrations

The bindings are declared in `wrangler.toml` (`DB` for D1, `CACHE` for KV). Apply the schema to the D1 database:

```bash
npm run db:migrate:local    # local D1 emulation used by `next dev`
npm run db:migrate:remote   # production D1
```

### Environment Variables

All variables are managed via the Cloudflare dashboard or `wrangler secret put`. No `[vars]` block is committed:

```text
BACKEND_URL, CRON_SECRET, FRONTEND_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET,
MAILJET_API_KEY, MAILJET_API_SECRET, MAILJET_SENDER_EMAIL, MET_NO_USER_AGENT,
NEXT_PUBLIC_BACKEND_URL, REDIRECT_URI, SESSION_COOKIE_KEY
```

For local development, copy these into `.env.local`.

### Rate Limiting (Cloudflare WAF)

The app enforces no in-code rate limit: login, registration and the password-reset request can be brute-forced, and the weather/search proxies can be used to burn upstream API quotas. The recommended mitigation lives in the Cloudflare dashboard and requires no code.

**1. Create a WAF rate limiting rule (recommended, works on the Free plan).**
In the Cloudflare dashboard go to **Security → Security rules → Create rule → Rate limiting**. Rate limiting rules are limited per plan (1 rule on Free, 2 on Pro, 5 on Business — see [Cloudflare rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/)), so a single broad rule protecting every mutating endpoint is the best use of the Free plan quota:

```text
Field / expression:
  (http.request.method eq "POST" and starts_with(http.request.uri.path, "/api/"))

Requests: 30
Period:   1 minute
Counting characteristics: IP address (default)
Action:   Managed Challenge (Block is a valid alternative)
Duration: 10 minutes
```

This covers `/api/login`, `/api/register`, `/api/password_reset/*`, `/api/changepassword`, `/api/delete_my_account` and the favorites mutations in one rule: humans pass the challenge once, scripted brute force and email-bombing loops fail.

**2. On a paid plan, add a second rule for the upstream-backed GET proxies.**
`/api/search`, `/api/onecall`, `/api/forecast` and `/api/onecallmonthsummary` are Cloudflare-CDN cached but a bot with unique coordinates can bypass the cache and exhaust the Open-Meteo / MET Norway quotas:

```text
Field / expression:
  (http.request.method eq "GET" and starts_with(http.request.uri.path, "/api/"))

Requests: 120
Period:   1 minute
Action:   Managed Challenge
Duration: 1 hour
```

**3. Optional: registration CAPTCHA.** For targeted registration spam, add [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) to the `/register` form (invisible or managed mode) and verify the token server-side before `createUser`.

**Alternative: the Workers `ratelimit` binding (in-code).** If you prefer limiting inside the Worker, declare a beta [rate limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) in `wrangler.toml`:

```toml
[[ratelimits]]
name = "AUTH_RATE_LIMITER"
namespace_id = "1001"
simple = { limit = 30, period = 60 }
```

and call `env.AUTH_RATE_LIMITER.limit({ key: clientIp })` at the top of the auth routes. Caveats: the binding is in beta, the window must be 10 or 60 seconds, and counters are tracked per Cloudflare location (colo), so it is best-effort protection — a determined distributed attack still needs the WAF rule above.

### Commands

```bash
# Next.js production build
npm run build

# Build the Cloudflare Worker bundle (Next.js build + OpenNext bundling)
npm run build:worker

# Run the built Worker locally with local D1/KV bindings
npm run preview

# Build and deploy to Cloudflare Workers
npm run deploy
```

The Cloudflare dashboard build command must run the OpenNext bundling step: use `npm run build:worker` as the build command with `npx wrangler deploy` as the deploy command.

### Known follow-ups

- **Registration CAPTCHA and email verification.** Rate limiting of `POST /api/*` (including registration) is covered by the Cloudflare WAF rule documented in [Rate Limiting (Cloudflare WAF)](#rate-limiting-cloudflare-waf) — it must be created in the dashboard, not in code. If registration spam persists after enabling it, add Cloudflare Turnstile on the registration form and email verification.
- **Rename the `_id` field to `id`.** The D1 columns are already named `id`; `_id` only survives as a compatibility alias in the data-access layer (`src/lib/data.ts`) and is still exposed through the API and the frontend. Renaming it is a breaking change for cached PWA clients and for favorites persisted in IndexedDB, so it should be rolled out in two steps: first return both `id` and `_id` (with the frontend accepting either), then remove `_id` once the new client has been deployed everywhere.

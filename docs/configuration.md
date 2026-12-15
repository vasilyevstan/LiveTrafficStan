# Configuration

## Environment overrides

LiveTrafficStan works with checked-in defaults. Optional Vite environment
variables can be placed in `.env.local`:

```bash
cp .env.example .env.local
```

| Variable | Default | Validation and meaning |
| --- | --- | --- |
| `VITE_CENTER_LATITUDE` | `59.437` | Finite number from -90 through 90 |
| `VITE_CENTER_LONGITUDE` | `24.7536` | Finite number from -180 through 180 |
| `VITE_CENTER_LABEL` | `Tallinn, Estonia` | Non-empty display label; blank uses the default |
| `VITE_MAP_STYLE_URL` | `https://tiles.openfreemap.org/styles/positron` | HTTPS URL or root-relative path |
| `VITE_MAP_DARK_STYLE_URL` | `https://tiles.openfreemap.org/styles/dark` | HTTPS URL or root-relative path |
| `VITE_GEOCODER_ENDPOINT` | `https://photon.komoot.io/api` | HTTPS Photon-compatible forward-search endpoint or root-relative deployment path; protocol-relative and credential-bearing URLs are rejected |
| `VITE_AIRCRAFT_ENDPOINT` | `/api/aircraft` | HTTPS URL or root-relative path |
| `VITE_AIRCRAFT_PHOTO_ENABLED` | `false` | Exact `true` or `false`; exposes the direct-browser selected-details and fine-pointer hover evaluation paths and does not add a proxy |
| `VITE_FLIGHT_ROUTE_ENABLED` | `true` | Exact `true` or `false`; controls automatic selected-aircraft ADSB.lol plausible-route lookup |
| `VITE_AIRPORT_BOARDS_ENABLED` | `false` | Exposes explicit on-demand boards in airport details; requires the corresponding protected Worker deployment; no startup request or endpoint override |
| `VITE_OBJECT_SHARING_ENABLED` | `false` | Exposes explicit Share object actions; requires the matching enabled Worker/D1 configuration; fixed endpoints, no startup work without an object-link intent |
| `VITE_WEATHER_ENDPOINT` | `/api/weather/metar` | Root-relative same-origin METAR route with no query or fragment; protocol-relative and absolute URLs are rejected |
| `VITE_MARINE_REST_ENDPOINT` | `https://meri.digitraffic.fi` | HTTPS URL or root-relative path |
| `VITE_MARINE_MQTT_ENDPOINT` | `wss://meri.digitraffic.fi:443/mqtt` | Secure WebSocket URL or root-relative path |

Invalid numeric ranges, malformed URLs, or disallowed URL protocols fail
explicitly during application startup. Trailing slashes are removed so provider
paths can be appended consistently.

Every `VITE_*` value is embedded in browser JavaScript. These variables are
configuration, not a secret store. Never place API tokens, private endpoints,
credentials, or personal information in them.

## Fixed visitor analytics

`WEB_ANALYTICS_CONFIG` in `src/config/appConfig.ts` contains the public
Cloudflare installation token, enabled flag, exact production origin and
official script URL. The token is intentionally browser-visible; it is not a
management credential. There is no environment/hostname/collector override.
Only an ordinary production build at exact `https://trackstan.xyz` installs
one official beacon per document, with `spa:false`. Development, preview and
the backup Workers origin remain unmeasured; PWA-retirement builds are excluded.
There is no geographic exclusion, including for EU visitors.

The collector is the only added `connect-src` host in `public/_headers`.
Root and index HTML retain `no-transform` to suppress account-side automatic
injection. Existing map/provider/image permissions and cache policies remain.
The script and collector are external network-only resources, never added to
the installed-app shell/cache.

To disable this integration, set `WEB_ANALYTICS_CONFIG.enabled` to `false`,
run the normal checks and release. **Keep `no-transform`** while the account
automatic setting is enabled; otherwise an edge-injected beacon could replace
the disabled manual one. There is no new local-storage preference, consent
cookie, endpoint, Worker binding or scheduler. See
[collection boundaries](data-sources-and-licensing.md#visitor-analytics).

Authorized **Web Analytics -> trackstan.xyz -> Manage site -> Enable with JS
Snippet installation** setup is verified as of 2026-10-13: the same public
token remains, account `autoInstall` is false, a fresh official POST returned
`204`, and new exact-host data appeared after aggregation. No app redeployment
or credential change was needed. Follow [the exact runtime receipt](hosting-and-deployment.md#visitor-analytics-production-receipt-2026-10-11)
and the resolved #448 history. Keep the existing single script and
`no-transform`; do not recreate the site/token or change the collector,
referrer policy, providers or protected credentials speculatively.

## Worker deployment controls

The production workflow passes Worker-only values separately from the browser
build:

| Variable | Default | Validation and meaning |
| --- | --- | --- |
| `AIRCRAFT_DELIVERY` | `oci-private-relay` | The only supported production mode; deploy and rollback workflows reject other values, and the Worker fails closed |
| `ORBITAL_CATALOG_ENABLED` | `false` | Exact `true` enables the fixed CelesTrak Cron, KV snapshot binding, SQLite Durable Object cadence coordinator, and same-origin catalog route; every other value leaves the updater and route disabled |
| `STARLINK_CATALOG_ENABLED` | `false` | Exact `true`, together with `ORBITAL_CATALOG_ENABLED=true`, enables the independent 12-hour Starlink acquisition row and literal `/api/orbits/starlink` storage/bootstrap route; it adds no Cron, namespace, Durable Object, or browser-direct provider access |
| `AIRPORT_BOARDS_ENABLED` | `false` | Exact `true` enables the fixed board route with `AIRPORT_BOARD_COORDINATOR`; source defaults remain disabled |
| `OBJECT_SHARING_ENABLED` | `false` | Repository deployment variable; exact `true` enables the fixed sharing APIs and matching browser action |
| `OBJECT_SHARES_DATABASE_ID` | unset | Non-secret UUID of the qualified reserved D1 database; required when sharing is enabled; retain when disabling so bounded cleanup continues |
| `AERODATABOX_RAPIDAPI_KEY` | protected secret | Worker-only credential installed atomically from the main-restricted production environment; never use a `VITE_*` variable |
| `RELEASE_SHA` | unset | Exact 40-character lowercase source SHA added to Worker API responses |

`ORBITAL_CATALOG_ENABLED` is not a browser feature preference and is never
accepted from an HTTP request. The checked deployment workflow resolves one
dedicated `livetrafficstan-orbital-catalog` Workers KV namespace, generates the
exact Wrangler configuration, attaches one named SQLite Durable Object
coordinator and one offset two-hour Cron, and records the KV namespace
identity. A disabled deployment removes the Cron and omits both orbital
bindings.

Issue #211 adds no second flag, binding, namespace, service, or manual refresh.
When the protected flag is enabled, current Worker source publishes schema 2
catalog `celestrak-curated-v1` through KV key
`orbital:catalog:v2:curated-v1`, and immutable bootstrap
`/orbital-data/curated-2026-09-30-v1/catalog.json`. The v2 key stores one
internal publication-version-1 bundle containing public schema 2 and the exact
same-refresh public schema-1 `visual` snapshot. The retained
`orbital:catalog:v1` key and `/orbital-data/v1` plus `/orbital-data/v2`
schema-1 assets remain read-only rollback/default-route candidates; no refresh
writes the v1 key. The Durable Object class, binding, namespace, object name,
and schema-1 admission row remain unchanged.

Issues #257 and #271 reuse those exact resources. The existing Cron still enters the
same coordinator once; curated work runs first, then the coordinator may
reserve the Starlink row immediately before its actual GP request. That second
row enforces a 12-hour start interval without resetting curated cadence,
global terminal blocks, or `Retry-After`. On first activation, an absent row
is seeded from the immutable bootstrap GP retrieval at
`2026-10-02T08:40:03Z`, making the initial not-before boundary
`2026-10-02T20:40:03Z`; the public bootstrap route remains usable before that
boundary. The released v1 key and
`/orbital-data/starlink-2026-10-02-v1/catalog.json` remain read-only
compatibility evidence. Current refreshes publish one aligned schema-1/schema-2
bundle to `orbital:catalog:v2:starlink-shell-balanced-v1`; schema 2 also has
immutable fallback
`/orbital-data/starlink-shell-balanced-2026-10-02-v1/catalog.json`.
Disabling the Starlink flag leaves curated acquisition and
`/api/orbits/catalog` unchanged.

The earlier shell-balanced application source
`e2b2afaa04466116719310d6286441f8e6ba60ca` sets both orbital flags to
`true`, uses KV namespace `59178d55418247c4bab473b52a5dc07d`, and runs Cron
`17 */2 * * *`. Canonical run `37203064394` deployed version
`816506f7-2cb1-4e6c-8626-ae990eb62b8a`; its overall smoke remains failed on
the separate private-aircraft `502` (#174). These Worker settings do not change
the user-facing default: ORBITS starts off on a first visit; explicit,
remembered, or shared ORBITS visibility still applies. The current client
includes the bounded Starlink sample with ORBITS, without a second switch.

The exact-NORAD purpose/image manifest adds no environment variable, provider
endpoint, secret, scheduler, Worker binding, or PWA-shell entry. Purpose is
compiled into the browser bundle. Schema-2 manifest `2026-10-07-v1` retains
nine official descriptions and adds exact COSMOS 1953 community facts from
Wikidata under CC0, pinned to a source revision. This is a reviewed static
snapshot, not a bulk importer or browser metadata client; the 16-record cap
is unchanged. A reviewed image uses only its immutable
same-origin `/orbital-enrichment/<version>/` path after exact selection. The
loader omits credentials and referrer, rejects redirects, validates exact
status/media type/bytes/SHA-256 before creating a Blob URL, and leaves failures
terminal for the running tab.

The committed `wrangler.jsonc` remains credential-free. Cloudflare account ID
and API token stay in the protected `production` environment; the namespace ID
is a non-secret deployment identifier discovered only through the authenticated
Cloudflare API.

## Operational defaults

The following behavior is centralized in `src/config/appConfig.ts` rather than
spread through components:

| Setting | Current value |
| --- | --- |
| Initial Home framing | Comparable to a 30 km local view |
| Maximum eligible aircraft enclosing radius | 463 km (ADSB.fi's 250 NM maximum) |
| Maximum eligible marine/local-context enclosing radius | 100 km |
| Local ruler endpoint/pair bound | Two session-only points; pair distance at most 200 km, derived from twice the existing 100 km local radius |
| Local ruler rendered geometry | At most 128 coordinates; geodesic arc step 0.05 degrees |
| Local ruler center clearance | Hit-tested 120x120 CSS px square at the actual canvas center |
| Zoom-out sample bound | At most 12 aircraft and 12 ships from the last eligible view |
| Zoom-out sample separation | At least 64 CSS pixels within each traffic kind |
| Zoom-out sample opacity | 85% of normal freshness opacity at zoom 7; native linear fade to zero at zoom 3 |
| Zoom-out sample maximum age | 2 minutes, or the existing provider expiry if shorter |
| Touch marker hit extension | 8 CSS pixels per axis after an exact miss |
| Vessel minimum-length presets | 0, 25, 50, 100, 150 m |
| Vessel maximum-length presets | 24, 49, 99, 149 m, or none |
| Default minimum vessel length | 50 m |
| Default unknown vessel length | Excluded until explicitly included |
| Vessel search/result bound | 64 characters / 20 accessible results |
| Reported-speed boundary | 1 knot = 1.852 km/h |
| Aircraft refresh | 20 seconds |
| Aircraft maximum rate-limit backoff | 5 minutes |
| Aircraft stale / expiry | 45 seconds / 120 seconds |
| Aircraft search/result bound | 64 characters / 20 accessible results |
| Aircraft metadata request deadline | 5 seconds across index and shard reads |
| Aircraft metadata response caps | 512 KiB index / 512 KiB shard |
| Aircraft metadata shard cache | 8 validated prefix shards |
| Aircraft metadata snapshot age | Valid through 45 days; 24-hour future-clock tolerance |
| Aircraft photo lookup | Disabled by default; explicit selected-details action or 500 ms fine-pointer dwell, exact live ICAO24 only |
| Photo request deadline / response cap | 8 seconds / 32 KiB |
| Photo JSON tab cache | 32 successful or no-photo entries / 1 hour |
| Vessel reference photos | 8 reviewed exact-IMO entries; 640 px maximum dimension; 512 KiB per image / 1 MiB total |
| Plausible route lookup | Enabled by default; one request for each newly selected eligible live aircraft |
| Route request deadline / response cap | 10 seconds / 32 KiB |
| Route tab cache | 32 successful exact-identity entries / 6 hours |
| Route failure cooldown / maximum `Retry-After` | 60 seconds / 5 minutes |
| Port asset request deadline / cap | 5 seconds / 512 KiB |
| Port records / rendered zoom range | 1,081 / zoom 5 through 13 |
| Airport asset request deadline / cap | 5 seconds / 1.5 MiB |
| Airport records | 5,280 large and medium airports |
| Airport rendered zoom thresholds | Large points/labels 4/5; medium points/labels 7/8 |
| Traffic clustering | Off by default; separate aircraft/vessel sources, 42 px radius, 3-point minimum, maximum cluster zoom 10 |
| METAR station bound / request start gate | 50 explicit ICAO stations / at least 60 seconds |
| METAR client and Worker deadline / response cap | 8 seconds / 256 KiB |
| METAR stale / expiry | 75 minutes / 120 minutes |
| Orbital layer | Off by default; explicit enable only |
| Captured orbital view (#508) | Auto only; already accepted curated/Starlink position; no environment, preference or share setting |
| Orbital view look range / input (#514/#529) | Low entrance uses the 72-degree surface-target construction; signed +/-79 look bound, temporary native maximum 80; mouse axes inverted, touch/arrows unchanged; 0.2 degrees per CSS pointer pixel and 6 per arrow |
| High orbital framing (#529) | Center Earth when its diameter fits the original vertical FOV; fit to 85% of the shorter canvas dimension; public native FOV range 0.1-150 degrees, no clamping |
| Viewer local traffic (#529) | Retain only the exact eligible pre-entry area and normal cadence; low views sample at most 12 per kind with 64px separation; high views omit ground glyphs; no elevated peers |
| Orbital view motion | Selected-only existing 1-second model cadence; 1-second presentation delay; no extrapolation; reduced motion starts paused |
| Captured readiness | Five-second entry/style/resize and selected-update-stall bounds; no periodic camera correction |
| Browser orbital request | Literal same-origin `GET /api/orbits/catalog`; fixed schema-3 vendor preference, then schema 2 at `q=0.9`; credentials/referrer omitted; 5-second deadline; 512 KiB / 512-record complete-response limit |
| Orbital route compatibility | Native production-primary serves negotiated schema 3; a missing native key may use a complete legacy snapshot, but a corrupt native key fails closed. Legacy schema-2 negotiation and missing/other `Accept` schema-1 selection retain the current legacy bundle, retained v1 KV and immutable v1/v2 assets; no record mixing; equal-time legacy digest conflicts fail closed; representation-specific ETags and `Vary: Accept` |
| Curated scheduler sources | Production/default `orbital_source=space-track`: one GP-only topic per admitted attempt, due Starlink first or otherwise the 449 exact NORAD IDs in `curated-reference-2026-10-17-v5`; no SATCAT request or automatic membership expansion. Explicit legacy `celestrak`: ordered `visual`, `stations`, `weather`, `gnss`, `science`, GP then SATCAT for each group; no automatic acquisition failover |
| Curated upstream bounds | Native curated GP: 10 seconds, 512 KiB and at most 512 complete rows, with a 513-row overflow sentinel. Legacy: 10 seconds, 512 records and 512 KiB per response, 4 MiB aggregate. Both use the existing 90-second total refresh deadline |
| Curated publication | Native: one complete schema/source-contract-3 snapshot to `orbital:space-track:curated:v3`. Legacy: one internal versioned bundle and one final `orbital:catalog:v2:curated-v1` write containing schema/source contract 2 plus same-refresh schema 1. Publications stay at most 512 records / 512 KiB; no truncation, partial publication, retained-v1-key write, or extra fetch |
| Orbital producer admission | Native eligibility Cron `17,47 * * * *`; legacy `17 */2 * * *`; ticks do not bypass the shared two-hour parent floor, twelve-hour actual-Starlink start floor, `Retry-After`, source stops or physical ownership fences. Native acquires one GP topic per admitted attempt; browser revalidation cannot trigger acquisition |
| Orbital revalidation / stale / expiry | 2 hours / 6 hours / 24 hours |
| Orbital element age / future tolerance | 14 days / 10 minutes |
| Orbital clock initial skew / later jump | 2 minutes / 30 seconds |
| Orbital current-position cadence | At most once per second |
| Orbital prediction | Refresh every 30 seconds; 90-minute horizon; 30-second samples; 20 detailed results |
| Orbital prediction cancellation | One in flight plus latest desired request; yield every 8 objects |
| Orbital display tiers | Exact settled raw zoom `<2`: 192; `2 <= zoom <4`: 384; zoom `>=4`: every matching safe position through 512; no settled raw zoom means unavailable with no subset/exception claim; one safe selected exception once display is available |
| Starlink layer | Included with ORBITS in Live mode; no independent saved/share preference. ORBITS remains off by default. Legacy `starlinkVisible` is ignored on hydration and omitted on the next ordinary save, not rewritten at startup. Valid `starlink=0/1` is ignored, with other settings/navigation retained |
| Browser Starlink request | Literal same-origin `GET /api/orbits/starlink`; schema-3 vendor preference, then schema 2 at `q=0.9` and schema 1 at `q=0.8`; credentials/referrer omitted; 5-second deadline; 512 KiB / 512-record complete-response limit; strict selected-media validation |
| Starlink route compatibility | Native production-primary serves negotiated schema 3; missing native key may use a complete legacy snapshot, corrupt native key fails closed. Missing/legacy `Accept` receives schema 1; negotiated schema 2 retains its independent ETag; representations return `Vary: Accept`; legacy combined requests may receive fresher schema 1 while schema 2 is older than the 24-hour expiry |
| Starlink source and publication | Native: one GP-only request for public, undecayed `PAYLOAD` rows with names containing `STARLINK` and epochs in the source ten-day window; 12 MiB / 15,000-row cap with a 15,001-row overflow sentinel and 30-second epoch transfer allowance; one final schema-3 write to `orbital:space-track:starlink:v3`. Explicit legacy: fixed official `starlink` GP then SATCAT pair, 6 MiB / 15,000 rows per response and 12 MiB aggregate; one final aligned schema-1/schema-2 bundle write. Upstream requests have 30-second deadlines; legacy Starlink work has a 60-second total deadline, and the parent refresh remains bounded at 90 seconds |
| Starlink cadence/sample | One actual-start SQLite reservation per 12 hours, composed with parent/source/physical/retry fences; schema 1 remains the exact 150-record `inclination-raan-systematic-v1` sample; schemas 2 and 3 are exactly 512 records, 128 per fixed inclination band, selected by `inclination-shell-raan-phase-grid-v1`; no retry, truncation, rotation, viewport request, or completeness/representativeness claim |
| Orbital catalog discovery | Query at most 64 characters; exact type/source-group filters; 20 rows per page |
| In view | Collapsed peer below desktop Settings; direct action in the five-slot mobile dock. The surface sizes to actual content up to its viewport cap; normal counts stay in tabs and Explore orbits appears only in the Orbits context. All categories use `orbital.discovery.pageSize` (20) per page. Aircraft and current modeled orbits reuse local search only when the list is nontrivial or a query is active. Aircraft rank Highest altitude by default or Fastest speed; unknown measurements are listed last by stable ICAO24, with exact/prefix/substring search relevance taking precedence. Ships lists the complete filtered unexpired viewport population, sorted Longest/Deepest draught with unknown measurements last by MMSI. Rankings are component-local, not saved preferences or map filters |
| Saved objects | 50 total entries; 20 each for aircraft, vessels and satellites; 80-character labels; 512-byte records; 32 KiB versioned document; explicit additions only and no silent eviction; 20 session-only Saved activity items per tab |
| Mobile workspace | Width <=760px, or coarse-pointer landscape <=1024x480; one expanded nonmodal surface; ordinary live traffic selection starts expanded, captured views start compact, and task opening retains/suspends selection without remounting; no saved presentation state |
| Orbital selected track | 15 minutes; at most 31 points before gap/dateline splitting |
| Orbital reviewed image | 5-second total deadline; exact manifest byte count, media type, and SHA-256; one fulfilled Blob URL or terminal failure per immutable asset in the running tab |
| Marine metadata refresh | 5 minutes |
| Marine query REST refresh gate | 5 minutes |
| Marine MQTT connect timeout / reconnect | 10 seconds / 15 seconds |
| Marine REST lookback | 15 minutes |
| Marine snapshot flush | 1 second |
| Marine stale / expiry | 2 minutes / 10 minutes |
| Selected trail | Shown by default; visibility/duration remembered; observations session-only; 5, 15, 30, or 60 minutes |
| Trail point caps | 12 points/minute per object; 50,000 points overall |
| Session observation history | 60 minutes; 50,000 records; 16 MiB logical payload |
| History sampling | Newer provider source time; at most one sample per provider/entity per 10 seconds |
| Durable local history | Disabled by default; 1, 6, or 24 hours; default 1 hour |
| Durable history caps | 100,000 records; 32 MiB logical payload; first reached limit wins |
| Pending durable queue | 5,000 records or 4 MiB; oldest uncommitted records drop visibly |
| IndexedDB write / maintenance | 250 records per batch / prune every 5 minutes |
| Playback | 0.5×, 1×, 2×, or 4×; cursor publication at most every 100 ms |
| Historical trail gaps | Aircraft 120 seconds; vessels 600 seconds; session/navigation changes also split |
| Maximum interpolation duration | 1.5 seconds |
| Query/geolocation coordinate precision | 3 decimal places |
| Settled-viewport delay | 350 ms |
| Geolocation timeout / cached-position age | 20 seconds / 5 minutes |
| Place-search result/query limit | 5 results / 100 characters |
| Place-search cooldown / timeout | 1 second / 8 seconds |
| Place-search `429` fallback | 60 seconds when no readable `Retry-After` is exposed |
| Place-search session cache | 20 successful or empty queries / 15 minutes |

Changing these constants changes application behavior and should include
targeted tests where the value affects filtering, freshness, history, or motion.

Vessel reference photos are versioned static data rather than an environment
override. `src/config/vesselPhotoManifest.json` is the complete identity,
source, rights, checksum, and presentation contract. A selected live vessel or
a vessel held under a fine pointer for the existing 500 ms dwell must report a
valid exact IMO in that manifest. Changed source evidence, metadata,
transformation, or image bytes require a new manifest version and new
`/vessel-photos/<version>/` path; an existing immutable version is never edited
in place.

Trail duration and visibility are fields in the versioned preference schema.
The released
15-minute/180-point behavior remains the default. Reducing
the duration prunes immediately; increasing it collects future provider
observations only and does not reconstruct points that were not retained.
Hiding the trail changes only the selected-object line and does not change
provider acquisition.

Private history settings use
`livetrafficstan.history.settings.v1`. Observations use IndexedDB database
`livetrafficstan-history`, schema version 1, with primary key
`[provider, entityId, observedAt]`. BroadcastChannel
`livetrafficstan-history` is primary cross-tab invalidation; storage key
`livetrafficstan.history.invalidate.v1` is the fallback. These names are
versioned data contracts, not environment-variable overrides. Invalidation
messages are typed; destructive messages include the committed recording epoch
and Clear includes its receipt-time boundary. Pending batches retain their
enqueue epoch and are never rewritten under a later authorization.

Vessel search and filters are serializable React state, not provider
configuration. All criteria combine with AND after freshness and exact viewport
filtering. `all` includes unknown values; a specific known category,
navigation state, or speed band excludes unknown values; an explicit
`unknown` choice selects only unknown values. The one-knot split is exact:
below means `< 1.852 km/h`, while one knot or faster means `>= 1.852 km/h`.
Zero is a known reported speed. Minimum and maximum lengths are inclusive, and
missing length passes only when **Include unknown length** is selected.

Selected-vessel details distinguish **Heading (bow)**, the reported bow
direction, from **Course over ground**, the reported direction of travel over
ground. Each uses its own normalized value and the existing whole-degree
`deg` formatting. An unreported value omits only its own row; zero is valid,
and equal reported values still appear under both labels. Neither field is
inferred from speed or trail positions, including when stopped. This applies
to historical details without changing stored observations. It does not
change marker rotation: moving vessels retain course-first orientation, and
slow/stopped or unknown-motion vessels remain north-up. Aircraft **Direction**
keeps its existing course-first heading fallback.

## Captured orbital view (#508)

`ORBITAL_VIEW_CONFIG` centralizes `initialLookPitchDegrees` (72),
`maximumLookPitchDegrees` (79), `nativeMaximumPitchDegrees` (80),
`nativeMinimumFieldOfViewDegrees` (0.1),
`nativeMaximumFieldOfViewDegrees` (150), `earthFrameFraction` (0.85),
`earthAtmosphereBlend` (1),
`minimumTravelSpeedKmPerSecond` (0.00001, or 0.01m/s),
`interpolationDelayMs` (1,000),
`pointerDegreesPerPixel` (0.2), `keyboardStepDegrees` (6) and
`readinessTimeoutMs` (5,000). The mathematical native latitude limit in
`orbitalView.ts` is `atan(sinh(pi))`, approximately 85.051129 degrees;
it is geometry, not an adjustable coverage or provider bound.
Accepted source altitude/clock/element limits remain the existing orbital
contract, with explicit km-to-meter conversion and further native pose checks.

There is no enable flag, endpoint override, renderer setting, saved mode,
share field or production input. Auto entry never changes a Flat preference.
The existing orbital expiry timer uses the shorter of time-to-hard-expiry
plus 1ms and the existing position interval while visible; capture does not
change either channel's 2h/12h revalidation or 24h expiry boundary.
Return resumes through existing reconciliation and can legitimately refresh
only when the original acquisition/retry deadline permits.
Play uses the existing selected-only model interval, not a new catalog timer.
Pause freezes the displayed pose/time without freezing authoritative expiry;
five seconds without selected output Returns. A moving native display-limit
failure instead pauses at the last successfully painted pose. The temporary
native pitch limit, FOV and current base-style sky are restored on all exits,
including navigation exits that intentionally do not restore the old camera.
Keep numerical headroom below the pitch limit: a native
FromTo result can exceed its requested pitch by floating-point roundoff.
The look values describe the native surface-target construction, not one
physical off-nadir angle across altitudes. High framing is chosen from the
entry height and recomputed for aspect changes without changing the eye.
Atmosphere applies only to Earth-framed views.
The worker derives the forward azimuth from the same SGP4 position/velocity
already computed for a published position, subtracting Earth's rotation.
Below the horizontal-speed floor, direction is unavailable rather than
inferred from inertial speed. Looking keeps a travel-relative offset; unknown
direction holds the neutral/last accepted reference. An unsafe initial
oblique target falls back to nadir at the same forward azimuth, never backward.

Local traffic reuses `trafficContext`'s existing sample and opacity bounds,
not a new query limit. A retained eligible area continues normal 20-second
aircraft attempts and existing marine reception/deadlines; no eligible area
means pause, not acquisition from the orbital eye. Display layers remain
preferences. High framing suppresses ground drawing but not scoped reports.
There is no peer cap setting because the elevated-peer candidate did not
qualify and no peer implementation was added.
See [the complete experience](orbital-tracking.md#captured-orbital-views-508)
and [#510's actual production receipt](hosting-and-deployment.md#captured-orbital-view-production-receipt-2026-10-19).

### Earth day/night context (#563)

The outline-free #570 refinement of `EARTH_DAY_NIGHT_CONFIG` uses
60,000ms displayed-time buckets, a 512x512 local
shade image and a 12-degree solar-depression transition into night. Native
linear sampling makes the edge soft without a drawn line or polygon bands.
The muted tint is fully visible through map zoom 3.5 and fades to zero at
zoom 5; orbital View from here retains it independently of that zoom fade,
while the aircraft eye follows the fade. Pause
freezes the shade with displayed modeled time, not with a separate clock.

The approximation is calculated locally and uses one persistent native image
source/raster layer, existing displayed-time updates and theme rehydration.
Its 256KiB alpha field produces one 1MiB decoded RGBA image, not a download
or an animated canvas; theme changes reuse the alpha field. It adds no switch,
saved preference, provider, request or timer. It represents approximate
surface day/night with an illustrative soft transition, not a physical
twilight model, terrain shadows, spacecraft lighting,
weather or optical visibility. Explicit Return also retains the originating
satellite only while its owning generation remains valid; newer navigation
and automatic/error exits do not restore obsolete selection.

## Captured aircraft view (#625)

`AIRCRAFT_VIEW_CONFIG` in `src/config/appConfig.ts`:

| Setting | Default | Meaning |
| --- | --- | --- |
| `initialLookPitchDegrees` | 76 | Initial track-relative look angle from nadir. |
| `interpolationDelayMs` | 20,000 | Display lag behind the latest report (one aircraft cadence). |
| `maximumInterpolationGapMs` | 60,000 | A longer report gap jumps instead of gliding. |
| `maximumDrawableGlobeZoom` | 16.55 | Largest `zoom - log2(cos(latitude))` the eye may use on the globe projection; MapLibre 6.10 `vertical-perspective` draws nothing beyond about 16.65. An eye beyond it is drawn on `MAP_PROJECTION_CONFIG.capturedLowEyeProjection` (flat Mercator) instead. |

Any finite altitude above 0 is eligible. There is no fixed altitude floor:
the drawable zoom decides, and it depends on eye height, look pitch, canvas
size and latitude. Below the globe cap the view uses
`MAP_PROJECTION_CONFIG.capturedAircraftProjection` (`vertical-perspective`).
Above it the view switches once to `capturedLowEyeProjection` (`mercator`) and
stays there until Return. The view refuses only when even that cannot draw any
entry look, at the map's maximum zoom of 22. The hold notice and expiry reuse the
aircraft `staleAfterMs` and `expireAfterMs`. There is no environment override.

## Changing the center

For example, a local Tallinn-area variant can use:

```dotenv
VITE_CENTER_LATITUDE=59.45
VITE_CENTER_LONGITUDE=24.70
VITE_CENTER_LABEL=Tallinn Bay
```

The configured center is the immediate fallback and session home. At startup
the app uses the browser's location by default. If permission is already
granted, it resolves a rounded one-shot position before starting provider
queries. If permission is still undecided (`prompt`) or the Permissions API is
unavailable, it starts the first view on the configured center right away and
asks the browser for one position behind it, so the browser's permission
prompt appears without holding up the map; an accepted position becomes the
session home and recenters the map unless the user has already moved it or
chosen another place. A blocked or dismissed prompt, a denied permission, or an
insecure or unsupported browser keeps the configured center and leaves
**Use location** in Settings for an explicit retry; the page cannot re-open a
denied browser permission, so it must be allowed in the browser's site
settings first. If permission changes to granted while the page remains open,
one lookup updates the session home automatically. No app-specific permission
preference is stored. **Center** is normally
visible in the main dock and returns to the existing session Home without
requesting another position. The lookup remains bounded but allows up to
20 seconds for a cold operating-system position; a timeout keeps the current Home and
leaves the action available for an explicit retry.

A settled pan, zoom, rotation, pitch, Home, or real resize changes the traffic
viewport. The full map canvas is included even where floating controls cover
it. Center returns to the session Home using a fixed local camera framing;
there is no selectable traffic radius. Neither Home nor viewport coordinates
are persisted. A named-place or coordinate navigation changes only the current
view; it never changes session Home, so Center still returns to the latest
configured or rounded geolocated Home.

### Map-focused Find and Center

With focus on the actual map canvas, unmodified **F** opens the existing Find
task and focuses its current input, retaining the selected class, local/lookup
scope and draft. It does not submit, load a catalog, claim camera ownership,
move Home or clear selected/captured context. If that class has no usable
input, focus stays on its class selector rather than enabling data.

Unmodified **C** invokes the same currently available Center action and
disabled predicate as the button, including its ordinary committed-navigation
effects. Hidden mobile HISTORY controls remain unavailable through shortcuts.
The keys do nothing in inputs, selects, inspectors or other focused controls;
modified keys (including Ctrl/Cmd+F), repetition, IME composition and already
handled events are ignored. Arrow/zoom keys and native fullscreen Escape keep
their existing owners. Center and Find retain accessible shortcut descriptions
without a visible tutorial. Their shared nonvisual description remains outside
closed disclosures; there is no saved shortcut preference or global keyboard
listener.

### Menu feedback

Switches and selected values express ordinary state without a second paragraph.
Settings omits routine preference-saved, location-success and offline-shell-ready
messages. Real location, storage, map and provider problems retain their reason
and existing recovery action; Share/Copy retains its necessary outcome feedback.
Online failure of both traffic sources is **UNAVAILABLE**, not **OFFLINE**;
the latter remains reserved for the browser being offline.

Find has a visibly named **Search** action and keeps its pre-submit Photon URL
disclosure. Map/depth rights and request privacy are available once in Sources,
with active-depth safety and partial-result warnings beside DEPTHS.
History's **Storage details** distinguishes the 60-minute session buffer from
the selected 1/6/24-hour saved retention. No timing, preference format, storage
ownership, provider lifecycle or camera behavior changes with this copy policy.

### Passive center scale

One native MapLibre bar shows **approximate horizontal distance at the full
canvas center**, not ground distance beneath its corner or a scale valid
everywhere on the screen. It uses the existing metric (m/km) or
aviation/nautical (NM) preference. It is not coverage, traveled distance, a
route, clearance or navigational assurance.

The bar is available only after movement settles, with explicit **Flat**
preference, actual Mercator projection, positive canvas dimensions, pitch
within 0.5 degrees of top-down, and the existing safely representable local
footprint within the 100 km boundary. Auto globe, curved/transition, wide,
unsafe and numerically failing views hide it; the control never changes
projection, camera, Home or traffic acquisition to become available.

`LOCAL_MAP_TOOLS_CONFIG` in `src/config/appConfig.ts` sets the native maximum
width to 100 CSS px, maximum native/application spherical disagreement to
0.5%, and rendered-bar rounding/stroke allowance to one CSS pixel plus 0.5%
of the label's distance. The real native label, styled width and rendered
center-segment distance are checked. A fractional nautical rounding result
that exceeds the width bound is hidden, not squeezed into a misleading bar.
No zero/NaN/stale substitute is shown.

The noninteractive themed bar shares the existing visual-viewport, safe-area
and mobile dock budget. HISTORY and map errors suppress it. Mobile tasks,
selected inspectors, expanded credits and North/fullscreen companions take
precedence; very cramped visible viewports hide the whole bar. It adds no
dock entry, preference, provider request, polling clock or animation loop.
Theme/style changes reuse the same native control and map.

### Two-point local ruler

**Settings / View / Measure distance** starts a fresh measurement and clears
any prior result. The entry requires the same explicit Flat, actual Mercator,
top-down-within-0.5-degrees and safe local footprint as the scale, with no map
error or HISTORY. It never changes projection, tilt, zoom or Home to enable
it. The scale is hidden during placement, including on desktop.

Settings temporarily closes, retaining its scroll and valid focus origin.
The placement strip has 44px-high **Set at center**, **Done** and **Cancel**
actions. A genuine unmodified primary tap/click places point one, then two;
dragging, pinch and ordinary map-keyboard movement do not place points.
Alternatively, Tab to **Set at center** and activate it with Space/Enter.
The reticle marks the actual full-canvas center, which can differ from the
camera center after fit padding. When the second point disables that action,
its still-owned focus moves to Done.

**Done** restores normal map picking and the still-valid Settings origin,
retaining one passive line/endpoints and an **Approximate surface distance**
readout in View. **Clear measurement** removes it. **Cancel** or an owned
canvas/strip Escape discards the draft; native fullscreen owns Escape first.
Opening another task or explicitly expanding selected details cancels unfinished
placement without reopening old Settings. The same selected detail body,
identity and scroll remain mounted while temporarily compact.

Results use the existing units preference: metric m/km or nautical NM, at most
three significant digits. Equal valid endpoints are 0 m / 0 NM, not missing
data. The pair is limited to 200 km: a conservative local-diameter restriction
derived from twice the existing 100 km eligible-view radius, not a new provider
radius or a separately configurable global ruler. Both endpoints and the
complete spherical arc must remain valid within Mercator latitude limits.
Invalid pairs clear the draft with feedback rather than joining around bad
vertices. This is approximate surface distance, not a route, traveled path,
bearing, ETA, clearance or operational-navigation tool.

`LOCAL_MAP_TOOLS_CONFIG` sets 128 total rendered coordinates, a 0.05-degree
arc step and 120 CSS px center clearance. Placement rechecks the live pose,
movement and a hit-tested center square; an obscured or magnified-offscreen
center disables placement with a visible reason and usable Cancel. Short
landscape layouts can require revealing that region. Safe movement keeps
the first point. Unsafe/wide/pitched/Auto geometry clears endpoints and
results; supported recovery starts empty. Transient theme/style loading
temporarily disables placement but preserves valid geometry for rehydration.

Committed navigation, Show path/Return requests, HISTORY, map failure and
unmount clear the session. Theme, ordinary safe pan and units changes do not.
Endpoints/results never enter preferences, links, provider payloads, traffic
counts, trails, metadata, photos or private history. The tool adds no request,
timer, persistence, worker or map instance. Removing it needs no saved-state
migration.

## Compass / reset north

The N/needle beside Center is a separate **Reset north** action, not Home.
It appears when the settled, reported bearing is more than
`navigation.northResetToleranceDegrees` (1 degree) from north after wrapping.
It resets only bearing to 0, preserving the actual current center, zoom,
pitch and projection. `navigation.northResetDurationMs` is 250 ms; reduced
motion makes it immediate. No compass preference, sensor or device heading
is acquired or saved.

On mobile it occupies the map strip above Center, not a seventh dock slot.
With an open historical inspector, it uses the otherwise hidden Center slot
and reserves the current responsive dock row below the inspector. North and a
native fullscreen exit share that row; it is returned when neither remains.
HISTORY controls
and the remaining hidden dock actions keep their existing behavior.
The control has a 44x44 target, an accessible Reset north name and the existing
focus treatment. Focus returns to the map only while the activated compass
still owns it, before north alignment removes the button. An open native
credits popover retains its usual precedence over the map behind it.

Reset does not leave HISTORY, discard a captured path, rewrite its saved
Return camera, clear form input or change the current view label. It claims
explicit camera ownership and fences obsolete automatic movement. Normal
settled viewport filtering and provider cadence still apply: rotating a
rectangular footprint may change which objects are in view. No forced fetch,
MQTT reconnect, orbital refresh or navigation/coverage reset is introduced.

## Native workspace fullscreen

Use **Settings → View → Enter fullscreen**. The entire existing app-shell,
including inspectors, HISTORY, captured paths and credits, becomes the native
browser fullscreen element. A 44x44 exit companion appears beside Reset north;
it remains outside disclosures and available when the historical rail is hidden.
The browser's Escape, system and native exit overlays remain authoritative.

Only the standard Fullscreen API is used. Capability checking decides
availability, not the browser name. Desktop Safari and partial iPad support
include standard APIs from 16.4; iPhone and some embedded contexts remain
unavailable. A disabled entry explains unsupported or disallowed capability.
Declined entry and failed exit have distinct local feedback; a failed exit
keeps its action and the browser exit controls. No detailed rejection cause
is inferred from the browser's error.

There is no fullscreen preference, startup action, installation requirement,
CSS imitation, F11 detection, automatic reentry or new provider setting.
The browser can constrain page magnification in fullscreen; the application
does not counter-scale text or lock orientation/keys. Entry/exit preserves
camera, session Home and saved state, subject to normal resized-footprint
filtering and eligibility. See the [native acceptance
qualifications](development-and-testing.md#native-workspace-fullscreen-434).

## Coordinate entry and named-place search

The **Find** input submits only when the user activates **Search** or presses
Enter. Two strict decimal numbers separated by one comma are validated and
rounded locally, then used directly as the next camera target. Valid coordinate
input never calls a geocoder. Exponent notation, non-finite values, incomplete
pairs, extra numeric segments, and out-of-range coordinates are rejected.
Ordinary names containing commas remain named queries.

Named text uses the configured Photon-compatible endpoint with `q` and a
bounded `limit=5`. The browser sends `Accept: application/json`, omits
credentials, and adds no custom `User-Agent`, geolocation bias, or automatic
retry. Only one request remains active. New input, Escape, result selection,
Center, Use Location, coordinate navigation, or manual camera movement cancels
obsolete work.

Search starts only on explicit submit, with a one-second per-tab cooldown.
Successful and empty results are cached in session memory for 15 minutes, up to
20 entries. A `429` honors a readable `Retry-After`; otherwise the app requires
one minute before another network search. This is a local fair-use safeguard,
not a claim about an aggregate provider quota.

The default endpoint is called directly from the browser. All submitted
non-coordinate text, including object names and identifiers, therefore appears
in the Photon request URL, and Photon receives ordinary
network metadata such as the client IP address. Browser-derived Home
coordinates are not sent to Photon. A root-relative
`VITE_GEOCODER_ENDPOINT` is only a deployment substitution point; the checked
Cloudflare Worker does not add a geocoder proxy.

## Saved objects

Aircraft View from here exposes the same identity-only Save/Remove header action
as ordinary aircraft details, including during preparation, pause and hold.
It saves no camera, coordinates or playback and uses the same storage limits
and browser-profile privacy feedback.

Normal aircraft, ship, satellite, airport and port details expose an explicit
bookmark action. Saved appears inside the existing Find task rather than
adding another desktop disclosure or sixth mobile dock action. Empty Find
shows the bounded local list; typed Find ranks matching Saved identities first
and removes duplicate ordinary result rows. Matching In view rows show a
display-only Saved marker.

The stored version-1 projection contains:

| Class | Primary identity | Optional corroboration |
| --- | --- | --- |
| Aircraft | six-character lowercase ICAO24 | registration at save time |
| Ship | ordinary nine-digit MMSI | checksum-valid reported IMO |
| Satellite | NORAD catalog number | international designator and preferred current catalog owner |
| Airport | OurAirports numeric source ID | ident and source output version |
| Port | Natural Earth `ne_id` | source output version |

Saved labels are bounded save-time hints, not user-editable registry truth.
Changed corroboration is reported and never silently updates the identity.
Callsigns, vessel/port names, airport codes and coordinates cannot migrate or
replace a primary identity.

Opening Saved performs no request and starts no scheduler. Current aircraft
and ship states come only from the accepted data already held for the current
view/provider lifecycle; absence is "not in current data," never landed,
docked, gone or globally unavailable. A ship received before filters is
reported as filtered rather than absent. Offline, paused, source-failure and
HISTORY states remain distinct.
Objects received behind a hidden layer or vessel filter remain non-selecting;
Saved never changes display preferences to reveal them.

Satellite rows say **Modeled now** only when an already accepted, non-expired
catalog has a safe current modeled position. Catalog/sample absence, stale,
hard-expired, offline, clock-invalid, hidden, HISTORY and captured-view pauses
remain distinct. Airports and ports say catalog reference available/not
loaded/missing from the loaded snapshot; they are not monitored objects.

When opt-in durable history is enabled, an aircraft or ship row may show the
newest matching retained observation time. Saved does not enable history,
copy coordinates, or create a second observation record.

Explicit row actions preserve existing owners: View selects an exact current
object; Go uses the existing static/orbital navigation; Load explicitly
demands a static catalog; Find only prefills the existing query for the user to
submit; Enable uses the existing ORBITS action. Saved membership itself never
looks up, locates, enables, loads or navigates.

The local document uses `livetrafficstan.saved.v1`, with revision and clear
epoch fencing plus cross-tab invalidation. Unsupported/malformed data is not
overwritten. Clear Saved is confirmed separately from Reset preferences and
Clear history. The list is visible to anyone using the same browser profile;
browser/PWA removal and origin backups are outside the application's deletion
guarantee.

### Saved activity

Saved activity is a bounded in-memory projection over the same accepted state;
it is not persisted in the Saved document, preferences, private history, URLs,
analytics, caches or the application shell. Find shows at most 20 newest-first
items and a count of activity not yet viewed in that tab. Opening the visible
Find/Saved region acknowledges the current count without deleting the items.
Reloading, opening another tab or restarting the browser starts with an empty
activity list.

The initial state after startup, reload, a Saved addition, a map-view change or
return from HISTORY is a silent baseline. Later accepted provider revisions may
report an exact saved aircraft or ship as **Received in current map data** or
**Received again in current map data**. The wording does not distinguish global
first observation, provider reacquisition or physical entry into the viewport.
Registration, valid reported IMO and international-designator changes may add
one deduplicated identity-conflict item without rebinding the Saved identity.

A saved satellite may add **Upcoming modeled crossing of the current map area**
only from an already compatible current prediction. Enabling ORBITS, loading or
refreshing catalogs, changing filters/view, selecting an object, and keeping the
worker alive remain outside Saved activity. The same NORAD crossing is
deduplicated across curated and Starlink ownership.

Stale, missing, offline, source-error, paused, filtered, hidden-layer, catalog
not-loaded, hard-expired, HISTORY and captured-view states remain passive inline
Saved status. They do not create per-object activity or unread-count storms.
Airports and ports remain static references and create no activity.

## Scoped object discovery

**Find** has one input and one session-only draft on desktop and phones:
names, identifiers, callsigns, places or strict decimal coordinates. There is
no object-class, method or In view/Outside view selector. Desktop **More ->
Find**, phone **Find**, the map-focused **F** shortcut, **Find ships** and
Settings's **Find objects or places** open that same input. Settings does not
mount another location form.
Desktop More lists Find first and selects it each time the closed disclosure
opens. Mobile retains separate Find and Layers entry points.

Typing stays local: current eligible received aircraft/ships, the existing
bounded Digitraffic metadata cache, fulfilled airport/port catalogs and
accepted loaded orbital catalogs. It neither fetches nor prolongs source
retention. Find's draft does not mutate live filters; those remain separately
under **Layers -> Map filters**. A received object hidden by a layer or ship
filter has a disabled **View** and a reason, not a silent preference override.

**Search** is the explicit online operation. Non-coordinate text goes to
Photon for places, to Open Waters when compatible with ship name/MMSI lookup,
and to at most one compatible ADSB.fi exact lookup. The first named Search
also demands the existing OurAirports and Natural Earth assets once for this
session, independently of marker visibility. Existing Layers/weather demand
and fulfilled caches are reused; closing Find never creates a second loader.
A cold load is real transfer: the pinned airport/port assets are about
225,625/22,482 gzip bytes. Loading/error/retry stay distinct from zero matches.
Opening Find or typing never initiates these reads.

Nine digits select exact ship MMSI; other names of at least two characters
use ship name-prefix lookup. Six hexadecimal characters select aircraft
ICAO24; a compatible identifier containing a hyphen or beginning with an
N-number selects registration; otherwise up to eight alphanumeric characters
select callsign. This is bounded routing, not perfect identity inference.
For ambiguity, optional **`icao24:`**, **`reg:`**, **`callsign:`** or **`mmsi:`**
text prefixes choose the existing exact method without a form picker.
Normal provider validation remains authoritative; no fallback sequence
bypasses aircraft's 20-second or ships' five-second cooldown.

Mixed matches are stably ranked exact identity/name first, then prefixes.
Exact identities are deduplicated with received observations preferred;
source payloads and clocks are never merged. At most 20 rows render per
page, with the full available count and explicit source truncation. Source
errors remain independent and do not turn unavailable coverage into an empty
result. Rows are plain identity/action entries, with one short source/age
label and no expandable metadata report. Exact original and retrieval clocks
remain in native provenance tooltips, with report/model time in semantic
`time` attributes. **Sources** retains complete contributing credits and a
link to these bounds; full detail panels keep their existing provenance.

Available flags/country labels are synchronous bundled **MMSI flag state**
or **ICAO24 allocation**, not current location, nationality of occupants or
an inferred owner. Native flag glyphs depend on platform fonts; the country
name and basis remain available in the flag's accessible name and native
tooltip rather than a duplicated visible country line. Airport/place locality appears only where
its source supplies it. Ship identity search supplies no dated position,
city or current-location country; there is no automatic per-row Locate,
reverse geocoder or nearest-city inference.

Search never enables ORBITS or downloads its catalogs. Explicit **Enable
ORBITS** beside the Find coverage notice or in Layers retains its existing
semantics and the draft. Local satellite name, NORAD and COSPAR search covers
only the accepted curated catalog and bounded Starlink sample, not every
satellite or the complete constellation.

Find visibly identifies unavailable channels without opening **Sources**. A
retained catalog at the unchanged 24-hour safety limit is excluded, with its
retrieval timestamp and an expiry explanation. Fresh Starlink results do not
hide **Recheck curated catalog**. This action only rereads the existing
same-origin catalog; it cannot start upstream acquisition, and unchanged or
matching-ETag data remains expired. Explicitly Saved identities remain visible
as unavailable, not as navigable expired catalog results.

The bundled aliases **ISS / International Space Station** (NORAD 25544),
**Hubble / Hubble Space Telescope** (20580), and **Tiangong** (48274) use the
same exact, prefix and substring matching/ranking as provider names. Names
such as `HST`, `ISS (ZARYA)` and `CSS (TIANHE-1)` remain authoritative display
labels. Aliases do not add fuzzy spelling correction, alter source ownership,
duplicate objects, rewrite Saved labels or make unavailable objects navigable.

**Go to airport/port** commits ordinary navigation and opens the existing
static details even with all catalog markers off. It does not enable a
selected-only pin, weather, airport-board requests or remote object lookup.
Phone details open fully; **Back** restores the Find query and valid
focus/scroll context, while **X** deselects. Home, saved preferences and provider
controllers are unchanged.

All explicit Find result actions use the one-shot radii in
`FIND_VIEW_RADIUS_KM`: aircraft **25 km**, ships **20 km**, airports and ports
**40 km**, named places **50 km**, and satellites **1,500 km**. Actual zoom
adapts to the available canvas and controls rather than a fixed zoom number.
Typing/results alone, coordinates, Home/Center, map clicks, In view selection
and incoming shared links do not use these Find radii. No following, hidden
layer activation or new provider lifecycle is added. A broad satellite view
may truthfully pause aircraft/ships under the existing 100 km full-canvas rule.
Unsafe geometry or insufficient unobstructed space reports a framing failure.

**Go to satellite** revalidates the exact owner, current snapshot, element
identity and position age at activation, commits ordinary navigation and opens
that object's existing details. Phone Back uses the same Find suspension/return
path as static catalogs. This is a modeled map point, not the separate **View
from here** camera or optical visibility. Unavailable points keep a disabled
action and a reason: old/future elements, disabled ORBITS, paused modeling or no
safe current position. An already-loaded catalog still offers **Enable ORBITS**
when the layer is off. Element age remains at most 14 days; retrieval/publication
time cannot substitute for element epoch. Newer source elements are necessary
for old records, not a forced browser retry or guessed location. The demonstrated
COSMOS 2619 / NORAD100460 dependency is tracked separately in
[#545](https://github.com/vasilyevstan/LiveTrafficStan/issues/545).

Free exact IMO and arbitrary aircraft-name lookup remain unavailable.
Ship search itself returns identities, not timed positions. On an identity
result, **Locate** explicitly checks that one supported nine-digit MMSI's
newest original-clock report in the last 24 hours. The source operation uses
`interval=0&limit=1`, not metadata `seen` or arbitrary REST geometry. Leading-zero
identities remain searchable but cannot use this position operation.
Cached metadata remains identity-only until that explicit Locate succeeds.

Locate keeps the query, row ordering, result controls and focus. A qualified
report receives ordinary framing with the 20 km ship category radius; report and retrieval
times plus complete track credits are in **Source & age**. A dated report is
not a guarantee the vessel remains there. When the same MMSI is received live
in the framed eligible view within `locateLiveSelectionWaitMs` (30 seconds),
it is selected exactly as if clicked. Otherwise one temporary dated
last-report marker remains on the map and the row states whether the ship was
not received live, hidden by SHIPS/filters, or the check was interrupted.
No report in the window, a timeout, HTTP/source limits and malformed data are
distinct outcomes and do not move the map. A newer navigation, selection,
HISTORY, draft changes, closing Find, hidden/offline state
or an obsolete A-B-A response prevents late navigation. Pending activation
does not duplicate the request; timeout releases the same button.

Framing first checks the actual unobstructed map space. Reports beyond
85 degrees latitude or without usable framing space leave the camera and
existing context intact with an explanation; this is a conservative map limit,
not a provider-coverage rule. Successful explicit navigation clears previous
selection/trails, but never changes Home, filters, layer preferences or provider
lifetimes/cadence. Ordinary reception may subsequently supply the ship.
Aircraft original clocks still qualify the compact **Locate** action
(accessible name **Go to last report**) separately; it uses the same live
selection wait and dated marker for its exact ICAO24.
static and modeled points retain their own labels.

Editing/Clear immediately cancels pending object and place work. Closing,
HISTORY/captured view, hidden/offline and unmount fence obsolete work without
resetting cooldowns or shared Retry-After. Completed place data survives a
simple panel pause; ordinary committed navigation keeps its existing place
cancellation boundary. Online Search reports why it is unavailable, while
strict coordinates remain local and usable offline. No query, result or
location is persisted, and Home/provider controllers remain unchanged.

`appConfig.ts` re-exports the browser-neutral `DISCOVERY_CONFIG` shared with
the Worker. This avoids importing browser environment configuration into the
server boundary. There is no endpoint override, new credential or polling flag.

| Discovery bound | Value |
| --- | --- |
| Browser routes | Fixed POST `/api/find/aircraft` and `/api/find/ships`; no URL query |
| Submitted body / decoded identity response | 2 KiB / 256 KiB |
| Explicit ship position response / source credits | 32 KiB / at most 8, combined 2,048 codepoints |
| Total operation deadline | 8 seconds, including streamed reads |
| Query / ordinary text / credit | 100 codepoints / 256 / 2,048 |
| Results / scanned source records | 50 / 500; truncation and rejected records are explicit |
| Aircraft / ship local cooldown | 20 seconds / 5 seconds |
| Unguided rate-limit fallback | 60 seconds; readable `Retry-After` takes precedence |
| Received metadata age / scan bound | Original timestamps, 24 hours / 50,000 existing records |
| Aircraft snapshot / position age | At most 10 minutes / 24 hours |
| Ship position window / snapshot age | 24 hours / at most 10 minutes |
| Ship Locate framing / supported latitude | 20 km category radius / at most 85 degrees absolute |
| Locate live-selection wait (`locateLiveSelectionWaitMs`) | 30 seconds, covering one aircraft poll cadence |
| Future-clock tolerance | 120 seconds |
| Navigable modeled-point age | At most 15 seconds, exact snapshot/owner/element identity |

Identity search and Locate have independent ordinary cooldowns but share the
provider's actual HTTP `Retry-After` deadline; changing operation cannot bypass
a source limit. Only one logical operation is active. No typing/startup request,
automatic retry, success cache or persisted
query/result is added. The named upstream receives submitted text and ordinary
transport metadata; a fixed POST keeps that text out of browser resource URLs.
Aircraft lookup shares the private relay's persistent global 2-second
admission with viewport work. Busy/Retry-After is expected, not
permission to bypass the relay or add requests.

## Aircraft endpoint and proxy

The default browser request is root-relative:

```text
/api/aircraft/v2/point/{latitude}/{longitude}/{radiusNm}
```

Vite development and preview translate the point route to ADSB.fi's
`https://opendata.adsb.fi/api/v3/lat/{lat}/lon/{lon}/dist/{nm}`.
Production uses only `oci-private-relay`: the checked Worker sends the
validated app-owned path through `AIRCRAFT_RELAY` and the private Tunnel to
the fixed ADSB.fi relay. The protected token stays in the existing mode-600
temporary Wrangler secrets file, removed after exact-source deployment.
No current deployment choice enables shared Workers egress or browser-direct
live delivery. Historical rollback source retains its original contract.

Private mode never changes the browser endpoint and never falls back to
`worker-proxy`. Missing binding, missing/short secret, VPC failure, Tunnel
failure, or relay failure remains an explicit unavailable response. A
relay-local `503 Retry-After` pauses the existing aircraft scheduler without
resetting cadence or presenting an empty sky.

The client request remains credential-free and `no-store`, times
out after 12 seconds, and rejects responses larger than 4 MiB. Arbitrary
workflow endpoint URLs are not accepted.

For an aircraft-eligible viewport, the rounded camera center and conservative
enclosing radius are sent to ADSB.fi. The application decides eligibility
against the 463 km aircraft limit before rounding outward to the provider's
integer nautical miles. A 250 km viewport therefore requests 135 NM, or
250.02 km of transport coverage, and the exact 463 km maximum requests
ADSB.fi's documented 250 NM maximum, while the client still displays only objects
inside the actual viewport polygon. Ships, airports, and weather retain the
separate 100 km local boundary and receive no widened query. Deployment proxies
must not alter coordinates, units, or these boundary semantics.

The production Worker enforces the exact `/v2/point` path, canonical coordinate
ranges, and integer 1-250 NM radius. It rejects query strings and every other
method/path, never follows upstream redirects, keeps a ten-second total
deadline, rejects responses over 4 MiB, and preserves upstream status, body,
`Content-Type`, and `Retry-After`. It sends a stable public project User-Agent
to identify the public project; no browser cookie,
authorization, or arbitrary header is forwarded.

Live aircraft responses are never placed in a shared deployment cache.
Fingerprint-named application assets are cached immutably instead. See
[Hosting and Deployment](hosting-and-deployment.md).

## Aircraft photo evaluation

The browser photo section is omitted unless:

```dotenv
VITE_AIRCRAFT_PHOTO_ENABLED=true
```

This flag contains no credential and does not enable a Worker route. Source
configuration remains fail-closed at `false`; the protected V1.6.0 production
dispatch explicitly sets it to `true` after exact-origin acceptance from
<https://livetrafficstan.syntal.workers.dev>. The published low-volume browser
terms do not require an API key, email, membership account, or prior provider
contact.

The protected production workflow exposes the same value as the required
`aircraft_photo_enabled` dispatch input. That keeps activation explicit and
allows an accepted application source to be redeployed with `false` if a later
provider-contract or exact-origin check fails. It does not relax the direct
browser, unchanged-URL, attribution, storage, or provider-origin rules.

When enabled, selecting an aircraft makes one automatic lookup, and a fine
pointer remaining on one live aircraft for 500 ms makes one hover lookup. Only a valid
six-character ICAO24 is sent directly from the browser to the fixed
Planespotters hex endpoint. Moving away before the hover dwell cancels that
automatic attempt. Requests omit credentials, reject redirects, use
`cache: no-store`, enforce an eight-second deadline and 32 KiB response cap,
and never use the Worker.

Accepted responses contain zero or one photo. The regular thumbnail must use
the exact configured Planespotters CDN origin, and the returned source link
must use the exact Planespotters `/photo/` origin/path. Both URL strings remain
unchanged. The image loads directly from the provider CDN, links to the source
page in a new tab, and shows visible photographer credit.

Successful and no-photo JSON results may remain in one shared 32-entry
least-recently-used current-tab cache for at most one hour, so hover followed by
selected details does not spend another lookup. Errors are not cached. A `429`
blocks another attempt until its readable `Retry-After`, or for one minute
when that header is unavailable. Hover errors do not automatically retry;
selected details make one fresh attempt only when the aircraft is reselected
after a failure without a provider retry time.

No JSON, returned URL, credit, or image byte is written to Web Storage,
IndexedDB, Cache API, service-worker cache, Worker cache, KV, or R2. HISTORY
and vessel hover/details never start or expose the photo path. See
[Aircraft Photo Evaluation](aircraft-photo-evaluation.md) for the exact terms,
deterministic evidence, failed live-CORS gate, and enablement requirements.

## Modeled water depths

**DEPTHS** is on by default in **More → Layers**, not another primary dock
control. Ordinary zoom shows subdued seabed shading; zoom 10 or closer can
show sparse automatic `~85 m LAT` / `~82 m MSL*` labels. These are positive
approximate model depths, fixed in metres even with Aviation / Nautical
presentation units. They are not spot soundings, tide-adjusted water depth,
under-keel clearance, a safe route or navigation guidance.

Shading uses the matching global EMODnet World Base Layer v1 `2020` color
and land-only tiles. The product contains EMODnet 2018 around Europe and
GEBCO 2019 elsewhere. The land alpha removes land from the imagery without
changing the basemap. Numeric requests instead use the current regional
EMODnet mean service or GEBCO `LATEST` service. Their different model vintages
are intentional and visible; the palette is not a same-grid numeric legend.
EMODnet values are metres relative to Lowest Astronomical Tide; GEBCO is
nominal mean sea level, with coastal-source datum exceptions (`MSL*`).

`BATHYMETRY_CONFIG` is centralized, with no endpoint/environment override:

| Setting | Bound |
| --- | --- |
| Raster | Matched 256 x 256 PNG pair; maximum source zoom 12 |
| Each input image | 512 KiB streamed cap; signature/dimensions checked before decoding |
| Tile work | Existing MapLibre image queue, two matched HTTP images per tile |
| Complete composed tile cache | 32 entries / 30 minutes, current tab only |
| Automatic values | Zoom 10+, at most 12 stable geographic candidates and two concurrent reads |
| Label spacing | At least 160 CSS pixels; native collision placement can show fewer |
| Numeric response / deadline | 16 KiB; eight-second total batch deadline |
| Complete numeric cache | 128 value/no-data entries / 20 minutes, current tab only |
| Request rounding | Four decimal places for source grid cells, not a separate Home lookup |
| Rate limits | Source `Retry-After`, otherwise 60 seconds; no retry polling timer |

The entire local footprint must fit a supported regional box to select LAT
values: Europe (-36 to 43 longitude, 15 to 90 latitude) or the Caribbean
(-70 to -60, 11 to 19). Otherwise values use GEBCO. Boxes choose a provider,
not guaranteed coverage. Actual rendered ocean polygons gate numeric samples;
inland water, land, zero/positive elevations and valid no-data do not become
zero-depth labels. Invalid/wide geometry can retain imagery without numbers.

Moving the camera cancels obsolete values; existing settled reporting starts
the latest batch. Off, hidden, offline and unmount cancel owned work. Themes
rehydrate current data and reuse complete caches without moving the camera
or restarting traffic/orbital providers. Static depths remain model context
in HISTORY, not historical observations. No sample coordinates enter local
preferences, device history, an application-shell cache or a backend archive.
Default-on anonymous requests reveal the requested map area, which can
coincide with Home; no separate Home location is sent.

Legacy v1 preferences without `depthsVisible` default to true; explicit false
survives. Share links accept only `depths=0|1`. A legacy link without this
field does not overwrite an existing saved-off choice. Opening a link does
not automatically persist its overrides. Depth-source failures remain local:
see [depth troubleshooting](troubleshooting.md#depth-shading-or-numbers-are-missing).

## Captured journey overviews

Show path is explicit in selected aircraft and ship details. Its captured
inspector survives a fit beyond the live-traffic radius and clearly says
**not live**. Solid lines join received positions; dashed warm/blue lines are
past/remaining estimates. Missing sections are not bridged. The first received
ship position is never called its departure. Show path frames north-up, with no
rotation preference or orientation search. Hide/X do not move the map; Return
to local view restores the saved camera, including its prior bearing, without
changing Home. A short inspector keeps its compact identity/action header and
X fixed while the full-width body scrolls to facts/provenance.

All bounds are in `JOURNEY_CONFIG` in `src/config/appConfig.ts`, not new
environment variables or provider overrides:

| Boundary | Configured bound |
| --- | --- |
| Snapshot geometry | 4,096 total coordinates, at most 1,000 imported/received points |
| Aircraft arc / framing | 128 points per arc; 160-degree longitude extent; Mercator latitude limit; zoom at most 12; one north-up fit (bearing 0) |
| Open Waters track | One anonymous 24-hour window ending at the captured report second; 1,000 points; 256 KiB decoded; 10 seconds; no pagination |
| Portnet | Exact MMSI and compatible reported IMO; 24-hour actual-event context; at most two exact coded references; 512 KiB per response; one 10-second total deadline |
| Provider result cache | Eight fulfilled complete entries per provider, five-minute current-tab eligibility |
| Retry | Explicit Retry-After; 60-second fallback for throttling/unavailability; no automatic retry loop |
| Network asset | Fixed same-origin pinned `water-network.json`; 640 KiB decoded; SHA-256 validation; five-second load deadline; one fulfilled in-memory copy |
| Network section | At most 512 points; endpoints within 5 km of graph nodes; gaps left open; disconnected or unsupported portions unavailable |

Aircraft reuse the already accepted standing-route result without another
Show path lookup. Ships contact `https://ais.openwaters.io` and
`https://meri.digitraffic.fi` only on explicit capture, without credentials or
referrer. URLs reveal the selected public MMSI/time window, not browser Home
coordinates. No snapshot or imported history enters Web Storage, device history,
the service-worker shell or a backend archive. The fixed public graph may use
ordinary immutable HTTP caching; it is not included in the startup shell.

No deployment flag, secret, paid source or new backend binding is added.
Existing aircraft, orbital, marine-supplement and airport-board inputs remain
independent. See [data provenance and limitations](data-sources-and-licensing.md#captured-ship-journeys).

## Selected-aircraft plausible route

The browser route section is enabled by default and can be hidden with:

```dotenv
VITE_FLIGHT_ROUTE_ENABLED=false
```

The source is fixed in checked configuration:

```text
https://vrs-standing-data.adsb.lol/routes
```

It is not an environment-selectable provider URL and contains no credential.
The Cloudflare Worker is not involved.

Selecting a new eligible live aircraft starts one route request. The aircraft
must have a six-character ICAO24 address, a normalizable ICAO airline callsign,
and a finite current position. The stable request identity is callsign,
ICAO24, and optional registration; moving coordinates update the identity
snapshot used by a later manual refresh but do not start another request.
Selection, identity, history-mode, or unmount changes abort obsolete work.
Hover, ordinary ADSB.fi refreshes, map movement, theme changes, and provider
refreshes do not start or repeat a lookup.

The browser makes one direct credential-free GET, rejects redirects, disables
browser caching for the request, applies a ten-second deadline, and rejects
responses above 32 KiB. It validates exact callsign identity, airport fields,
coordinates, and route length before checking the current position against
each consecutive great-circle route segment. A result outside the larger of
50 NM or 20 percent of the segment distance remains unavailable.

The browser keeps only successful validated routes in a 32-entry in-memory
least-recently-used cache keyed by the exact normalized callsign, ICAO24, and
optional registration. Each entry remains eligible for reuse for six hours;
closing or reloading the tab clears it sooner. Reopening the same exact flight
reuses the route without a provider request; **Refresh** deliberately makes a
new request. Unavailable, implausible, incomplete,
throttled, provider, aborted, and expired results are never cached. No route
enters `localStorage`, `sessionStorage`, IndexedDB, traffic history, or the
service-worker cache.

Readable `Retry-After` seconds or HTTP dates are honored up to five minutes.
Other route-provider failures apply a 60-second local fallback. Retry or
refresh is disabled until that time, and no timer triggers an automatic retry.

Only a successful result is presented, below any aircraft photo and above the
telemetry facts, as **Departure** and **Destination** rows with no status text.
ADSB.lol/VRS remains credited for the separate plausible-route enrichment;
live traffic identifies ADSB.fi in its Source fact and provider disclosure. See
[Aircraft Plausible Route Enrichment](aircraft-route-enrichment-evaluation.md).

## Weather observations and proxy

The default browser request is root-relative and canonical:

```text
/api/weather/metar?ids=EETN%2CEFHK
```

The application derives the station set only from explicit four-letter
`icaoCode` values in the pinned large/medium OurAirports projection that fall
inside the current eligible live-traffic viewport. IDs are uppercase, sorted,
unique, and limited to 50. An over-limit view is not truncated; the UI asks the
user to zoom in. `ident`, IATA, visible aircraft, routes, movement, and nearby
geometry are never used as station inference.

Vite development/preview rewrites the fixed route to the AWC JSON endpoint,
discards unsupported browser query parameters, forces `format=json`, removes
browser credentials and forwarding headers, and sends the public project
User-Agent. Production uses the stricter Worker validation described in
[Hosting and Deployment](hosting-and-deployment.md). Setting
`VITE_WEATHER_ENDPOINT` remains a same-origin path substitution point for an
approved deployment boundary, not an upstream-provider selector. Absolute and
protocol-relative values are rejected, and the client verifies the resolved
origin before sending station IDs.

There is no startup request and no periodic weather poller. First enable,
settled station-set changes, explicit refresh, and retry share a session-lived
minimum 60-second request-start gate and preserve a longer `Retry-After`.
Hidden, disabled, superseded, or unmounted work aborts. A fulfilled same-view
result survives hide/show and theme/style changes without persistence or
refetch. Reports are marked stale after 75 minutes and removed after 120
minutes.

Enabling METAR sends the visible qualifying ICAO station IDs through the
application host to AWC. The UI shows source and retrieval time. Coverage is
limited by both AWC reporting and the pinned airport projection; an empty
result is not proof of no weather or global coverage.

## Selected-aircraft metadata

Static metadata configuration is intentionally not exposed through `VITE_*`
variables. `src/config/aircraftMetadataSource.json` pins the source archive,
license, checksums, schema, immutable output version, age policy, and expected
projection measurements. `src/config/appConfig.ts` derives the same-origin
asset base and runtime limits from that checked manifest.

No request occurs before an aircraft is selected. One five-second deadline
covers loading the index/type dictionary and the selected ICAO24 prefix shard.
Both response streams have 512 KiB caps. Only a fulfilled validated index and
up to eight fulfilled validated shards are cached in session memory.

The source publication time is valid through the exact 45-day boundary and is
rejected only after that instant. A date more than 24 hours ahead of the browser
clock is invalid. This policy is reevaluated while a detail panel remains open
without refetching.

Changing the source, schema, generator, or generated bytes requires a new
`outputVersion` and immutable URL. Do not point an existing version at
different bytes.

## Optional port context

Port data configuration is intentionally not exposed through `VITE_*`
variables. `src/config/portsSource.json` pins Natural Earth tag `v5.1.2`,
commit `f1890d9f152c896d250a77557a5751a93d494776`, the source and output
SHA-256 values, source publication instant, public-domain terms, schema,
record/rank counts, measured sizes, and immutable output version.
`src/config/appConfig.ts` derives the same-origin asset URL and runtime bounds
from that manifest.

The provider makes no request while PORTS is disabled. First enable loads one
GeoJSON asset under one five-second deadline and 512 KiB cap. Only a complete
validated response enters the fulfilled-only session cache. Hiding and
re-enabling the layer reuses that cache; Retry discards only failed/aborted work
and starts a new bounded attempt.

Major ranks 3-4 render from zoom 5 with labels from zoom 6; medium ranks 5-6
render from zoom 7/8; minor ranks 7-8 render from zoom 9/10. All port layers
stop at zoom 13 because the source points are generalized. Changing the source,
projection, generator, or generated bytes requires a new `outputVersion`; an
existing immutable path must regenerate byte-identically.

## Optional airport context

Airport data configuration is intentionally not exposed through `VITE_*`
variables. `src/config/airportsSource.json` pins OurAirports commit
`5ed85eed28722bea80ebdde9e255e09b1e7317a8`, the source and output
SHA-256 values, publication instant, public-domain terms, schema, record/kind
counts, measured sizes, and immutable output version.
`src/config/appConfig.ts` derives the same-origin asset URL and runtime bounds
from that manifest.

The provider makes no request while AIRPORTS is disabled. First enable loads
one GeoJSON asset under one five-second deadline and 1.5 MiB cap, then enforces
the exact pinned byte count and SHA-256 before validating all 5,280 records.
Only a complete validated response enters the fulfilled-only session cache.
Hiding and re-enabling reuses that cache; Retry discards failed or aborted
work and starts a new bounded attempt.

Large airport points render from zoom 4 and labels from zoom 5. Medium points
render from zoom 7 and labels from zoom 8. There is no upper zoom cutoff.
`ident` is retained as an OurAirports interoperability identifier and is never
silently presented as an ICAO code; explicit optional `icaoCode` and
`iataCode` fields remain distinct. Changing the source, projection, generator,
or generated bytes requires a new `outputVersion`; an existing immutable path
must regenerate byte-identically.

## On-demand airport boards

`VITE_AIRPORT_BOARDS_ENABLED` exposes the explicit action, not an airport
poller. It does not change static OurAirports configuration. The protected
`airport_boards_enabled` deployment input sets the browser flag, Worker
`AIRPORT_BOARDS_ENABLED`, `AIRPORT_BOARD_COORDINATOR` binding and atomic
`AERODATABOX_RAPIDAPI_KEY` secret preparation together.

`AIRPORT_BOARD_CONFIG`, re-exported by `appConfig.ts`, owns the fixed route
and bounds: prior hour/following five hours, two units per combined lookup,
400 monthly units, actual provider request/reset headers, 1.1-second
upstream spacing, ten-second total server and twelve-second client
deadlines, 1 MiB raw/512 KiB normalized responses, 500 combined rows,
16 coalesced consumers and eight memory-cache entries. Populated responses
serve for five minutes; empty/unknown responses for one minute. Active
display expires at 30 minutes. These are not per-viewer budget allowances.

**Search loaded flights** is a local, case/whitespace-insensitive substring
filter over reported flight numbers and the other airport's name/IATA/ICAO.
For arrivals this is the origin; for departures it is the destination.
`maximumFilterLength` bounds the input to 100 characters. The filter retains
provider order, separate codeshares, reported statuses and original direction
totals; a matching count describes only loaded rows. **No matching loaded
flights** does not mean cancellation or nonexistence. Unknown coverage and a
genuinely empty response keep their original messages.

The query survives direction changes and a Reload/error retaining the same
valid snapshot. Another airport, expiry, offline, hidden or HISTORY removes
the displayed board and clears the query. Clear returns focus to the input;
Escape clears a nonempty query without closing details, except that native
fullscreen keeps first-Escape precedence. No query is sent, persisted, put in
a URL/share link or copied into traffic/history. Filtering makes no requests,
uses no quota, does not refresh data and does not reset any cache/retry deadline.
Only the existing explicit Load/Reload can acquire a board.

There is no browser endpoint override or secret. Invalid parameters cannot
reach the coordinator. The global SQL record stores only operational
reservations/reset/retry state; disabling or recreating the object does not
refill quota. Initial or expired quota is rechecked with one free health
operation only on explicit demand. See
[airport-board evaluation](airport-board-evaluation.md) for precise semantics
and [deployment](hosting-and-deployment.md#airport-board-activation-and-rollback)
for the compatible first-activation sequence.

## Live trains

Train timing and source settings live in `TRAIN_CONFIG`
(`src/config/trainConfig.ts`, re-exported from `appConfig.ts`). Source names,
coverage rectangles, terms and attribution live in
`src/providers/rail/trainSources.ts`. There are no environment overrides,
keys or endpoint settings: the three direct endpoints and the same-origin
LIRR and Elron routes are fixed.

| Setting | Value |
| --- | --- |
| Default layer state | TRAINS on; preference and share key `trains` |
| Poll cadence per source | 15 s; Elron 60 s; from the previous request start, one request in flight |
| `429` back-off | `Retry-After` when present, otherwise doubling to 5 min |
| Request deadline | 8 s; Fintraffic 14 s (measured 4-14 s responses) |
| Response limits | 512 KiB body, 1,000 trains, 60 s future tolerance |
| Stale / expired | 2 min / 10 min after the observation time |
| Derived course | two observed positions 30 m to 3 min apart |
| 3D model zoom | 9 and closer, for trains with a course |
| In view list | first 20 trains |
| Application identifier | `livetrafficstan-trackstan` |
| LIRR Worker | 8 s deadline, 512 KiB cap, 15 s edge reuse |
| Elron Worker | fixed `/api/trains/elron`, 8 s deadline, 512 KiB cap, 60 s edge reuse; service-date/trip identity |
| Train overview readability | 48 px pre-aspect screen floor, 3:1 maximum overview ratio; labels from zoom 9 |

Changing a coverage rectangle changes when a source is polled, not what it
returns. Keep rectangles on the rail network so neighbouring countries do
not poll an unrelated feed.

## Map style

The style must be readable by MapLibre and all referenced tiles, glyphs, and
sprites must allow browser access. Provider attribution from the source
metadata must remain visible.

MapLibre's module worker is explicitly bundled through Vite in
`TrafficMap.tsx`. If the bundler or MapLibre integration changes, verify both
`npm run dev` and `npm run preview`; loading the style JSON alone is not proof
that vector tiles are being parsed.

`VITE_MAP_STYLE_URL` configures the Light style and
`VITE_MAP_DARK_STYLE_URL` configures the Dark style. The stored
`livetrafficstan.preferences.v1` theme field may be `auto`, `light`, or `dark`.
The legacy `livetrafficstan.theme` value is imported only when the unified key
is absent and remains a rollback mirror. A missing preference, invalid value,
or unavailable storage selects Light to preserve the previous default. Auto
resolves the browser system color scheme and follows later changes; explicit
Light/Dark choices remain overrides. Map center coordinates are never stored.

Projection is a separate `auto | flat` field in the same v1 preference schema.
Missing or invalid values select `auto`; existing saved v1 values remain valid.
**AUTO GLOBE** uses MapLibre's native `{ type: 'globe' }`: spherical through
zoom 11, continuously interpolated to Mercator between 11 and 12, and flat
at zoom 12 or above. **FLAT** uses Mercator throughout. This does not add an
environment variable, zoom handler, animation loop, or provider setting.

`MAP_PROJECTION_CONFIG` in `src/config/appConfig.ts` owns the native selection
and surface guards: a one-CSS-pixel outward safety perimeter and 0.01 px
project/unproject tolerance. The guard does not enlarge the actual full-canvas
display polygon. Pole bounds and failed surface round trips make the footprint
unsafe; neither the configured traffic bounds nor ADSB.fi transport rounding changes.

The default URLs are centralized in `DEFAULT_MAP_STYLE_URLS`. Their existing
OpenFreeMap layers receive the application's atlas paint treatment: blue water,
green vegetation, warm roads/buildings, and theme-specific label contrast.
The wood layer is shown from zoom 5 using the same vector data. A custom URL,
including intentionally using the opposite theme's default URL, bypasses this
treatment. When both themes share a stock URL, switching out of its atlas theme
resets that style through the existing loader rather than retaining its paint.
The bundled offline style retains its original background paint. This palette
treatment adds no tile/imagery provider, terrain source, API key, preference,
or camera behavior; projection is configured independently above.
`LIGHT_MAP_SKY` supplies the default Light map's pale-blue sky, subtle horizon
and fog. The container shares the sky color beyond the transparent globe
atmosphere. It is installed before captured-view style listeners and restored
through normal theme/Return ownership; Dark, custom and offline styles retain
their own treatment.

### Map detail and optional relief

The default atlas also displays the existing vector land-cover classes for
grass, farmland, rock, sand and wetland. This is real tile geometry, not
invented detail or photographic imagery. Close zoom adds native building
extrusions from the same `openmaptiles` source, below labels and traffic.
Heights can be source/level-derived estimates, not surveyed truth. Hidden
outline parts, missing/non-numeric heights, the ambiguous 5 m default, and
unsafe bases/heights are omitted; the existing flat footprints remain.
Buildings rise between zoom 14.5 and 15.5. They do not add useful detail from
orbital altitude.

Ordinary top-down maps also show real industrial/commercial/civic/cemetery
land-use areas from zoom 9 and main rail corridors from zoom 10. Urban
shading remains visible at city zooms in both themes. Light major street
names start at 11, minor names at 13 and path names at 14.5; Dark keeps its
existing early street labels. Named transport/civic landmarks start at 12,
limited to native rank 3 or better with normal label collision handling.
The tiles still decide which features exist: the tested Tallinn zoom-13
labels include stations and ferry terminals, not every hospital or landmark.
These are static base-map names, not a live discovery layer or selectable
traffic. They need neither RELIEF nor a tilted camera and add no control,
preference, source, provider or lookup. Existing fonts may load an additional
glyph range. See [normal-view evidence and costs](development-and-testing.md#ordinary-top-down-map-detail-522).

**Layers -> RELIEF** (desktop **More -> Layers**) is a separate, session-only
choice, **on by default** through `BASEMAP_DETAIL_CONFIG.reliefVisibleByDefault`.
Turning it off applies to the current session; reload and Reset preferences
restore on. Enabled relief adds native `hillshade` from the public Mapzen
Terrarium dataset on AWS.
`BASEMAP_DETAIL_CONFIG` caps the 256 px elevation source at zoom 7, displaying
coarse shading from zoom 4 to below 14. It is not geometric terrain:
`setTerrain` is never used, the camera/virtual eye is unchanged, and there is
no elevation lookup, extra renderer, dependency, scheduler or backend.

Relief makes zero source requests while off. Default-on can request tiles at
startup in supported styles and zooms. When on, native tile URLs reveal
the viewed map area to AWS; existing HTTP caching may reuse tiles. The app
does not store relief choice or coordinates, add a shell cache, or promise
offline coverage. The source contains older merged elevation data and has no
application uptime/update guarantee. Relief errors remove only that optional
layer/source and report unavailable in Layers. Toggle off/on to retry;
theme/style work does not repeatedly retry a failed activation. Custom,
mismatched and bundled fallback styles remain untouched and report relief
unsupported rather than claiming shading is present.

See [source rights and attribution](data-sources-and-licensing.md#optional-land-relief-mapzen-terrain-tiles)
and [bounded acceptance](development-and-testing.md#lightweight-map-detail-518).

The current behavioral configuration keeps:

| Setting | Decision |
| --- | --- |
| Light map style | OpenFreeMap Positron with the application's warm atlas palette |
| Dark map style | OpenFreeMap Dark with the application's deep-blue/forest/bronze atlas palette |
| Theme default | Light; Auto is explicit opt-in |
| Projection default | Auto globe; persistent Flat alternative |
| Aircraft query cadence during camera movement | No faster than 20 seconds |
| Marine query-triggered REST refresh | No more than once per 5 minutes |
| Ineligible viewport behavior | Hide traffic/trails and pause providers |
| Geolocation precision | Rounded to approximately 3 decimal places |
| Geolocation mode | One-shot, permission-aware, session-only |

Navigation timing and privacy values are centralized in
`src/config/appConfig.ts`.

Layer preferences use one plain serializable boolean shape for aircraft,
vessels, ports, airports, clustering, METAR, default-on depths, and the default-off orbital
layer. It deliberately excludes provider state, loading/error state,
observations, orbital catalog/clock/prediction state, cluster IDs, MapLibre
objects, and selections. The shape is stored inside
`livetrafficstan.preferences.v1`.

The complete preference schema also stores:

- `auto | flat` map projection, independently of Auto/Light/Dark theme;
- `metric | aviation-nautical` presentation units;
- structured vessel category/navigation/reported-speed/length/unknown-length
  filters, excluding the free-text query;
- selected-trail visibility and 5/15/30/60-minute duration.

It never stores camera, Home/browser location, place/aircraft/vessel search
text, selection, provider state, observations, history consent/retention/data,
or playback. **RESET PREFERENCES** removes the unified key and legacy theme
mirror but leaves private-history storage untouched.

**Share view** uses a validated fragment with maximum length 2,048:

```text
#v=1&lat=59.437&lon=24.754&zoom=8.25&bearing=0.0&pitch=0.0&projection=auto&...
```

The camera is all-or-nothing, coordinates use the configured three-decimal
privacy precision, and duplicate/unknown/out-of-range fields reject the share.
Valid fragment fields override saved preferences for that page without being
saved automatically. Browser Home/location, queries, selection, history, and
provider state are never serialized. The orbital field is only `orbits=0|1`;
it never serializes catalog identity, modeled time, selected NORAD ID, or
track.
New links record the resolved visible `theme=light|dark`, even when the sender
uses Auto. A shared theme is visit-only and cannot leak into storage when an
unrelated preference changes. Explicit theme selection or Reset preferences
supersedes it; existing `theme=auto` fragments remain compatible.

`projection=auto|flat` is allowlisted; older fragments without it inherit the
saved/default projection. Camera validation accepts zoom -6 through 22 because
native globe minimum zoom includes a latitude adjustment (about -5.52 at
latitude 85). This is a serialization bound, not a new MapLibre minimum-zoom
setting. Choosing Flat can apply Mercator's own camera constraints. A shared
negative globe camera is restored only after projection initialization and
only if newer navigation or trusted manual input has not superseded it.

## Share this exact object

When enabled by the deployment, **Share object** in ordinary aircraft, vessel
or orbital details creates a URL such as `https://trackstan.xyz/9kP4sV7xQ2mN`.
The example is not a working link. A link is public to anyone who receives
it, not a private message or authentication token. There is no individual
revocation or permanent-link promise.

The accessible Share arrow is immediately left of X in the details header,
including compact phone details. Creation is explicit. Copy reuses the current successful link until its
expiry; changing the selected identity or visible theme discards its UI state
and cancels obsolete work. Theme changes preserve the creation cooldown.
If the browser cannot write the clipboard after the request,
select and copy the read-only URL in the existing inspector body. The header
action brings that feedback into view without another scroll region.
A committed server creation may still
count even if a later cancellation or lost response prevents copying it.

A recipient first sees the intended identity, source and actual observation
or modeled time. With a qualified saved position, the map navigates once to
that dated point. The object may have moved. Without a position, retain
identity-only context and the ordinary map. The snapshot is sender-supplied,
not a current or provider-verified report.

For up to 30 seconds, matching current application-owned data in the accepted
view may replace dated context with normal exact-object details. Aircraft use
ICAO24, vessels MMSI, and orbital objects the exact owner/NORAD identity;
contradictory registration, IMO or international designator cannot match.
No name/callsign-only matching, extra identifier lookup, following or later
corrective camera movement is performed.

New records also contain the sender's visible Light/Dark theme, applied only
after the existing resolution succeeds and only for this visit. A newer
explicit recipient theme/reset choice wins over late resolution. Older records
have no recoverable sender theme and use the recipient's normal preference.
Saved theme, filters, projection and session Home remain the recipient's.
A validated incoming satellite link is explicit session intent to enable
ORBITS, including its existing bounded Starlink sample. It does not change
ordinary no-token startup or save the override. An explicit orbital layer
choice while resolution is pending wins; manual off remains off.
Ordinary object links do not enable other hidden layers or force a target
through map filters.
Layer/filter changes cancel the old automatic-selection intent. For this
shared satellite only, explicitly enabling ORBITS creates one new opportunity
of at most 30 seconds, bounded by the original link expiry, without resolving
again or navigating again. Passive updates never renew it.
Manual navigation, another selection, HISTORY or capture also wins over an
older link. Late geolocation can still update Home silently; Center remains
the explicit way to visit Home. **Share view** remains a different action.

The ready **View from here** inspector also has a Share arrow. Its link
requests the same exact satellite's **current** qualified modeled view,
including a newer matching snapshot from the same owner. It does not replay
the sender's paused time, height, look offsets or camera. Opening it uses the
existing one-shot resolution and at-most-30-second match window, then enters
the existing viewer automatically. Reduced-motion users still start paused.
An initial saved map filter or the satellite moving outside the dated point's
footprint does not veto this explicit one-object viewpoint; saved filters are
not changed. Newer user navigation, layer/filter choices or selection still
cancel pending entry. Auto remains required: Flat, unavailable models and
unsupported poses keep a brief explanation and usable shared context instead
of changing projection or inventing a current eye. Return uses the ordinary
viewer restoration and valid-origin-selection rules.

`APP_CONFIG.objectSharing` reuses the browser/Worker constants in
`src/config/objectShareConfig.ts`:

| Bound | Value |
| --- | --- |
| Token | 12 base64url characters / 72 random bits; at most 3 collision attempts |
| Server link lifetime | 24 hours from creation, not observation freshness |
| Global UTC-day admission | 100 creations / 1,000 valid resolutions |
| Context / response | At most 1,024 / 2,048 UTF-8 bytes |
| Label | At most 80 JavaScript string units; validated public text |
| Rounded coordinates | 3 decimal places |
| Request deadline / creation cooldown | 5 seconds / 5 seconds; cached Copy needs no new creation |
| Pending exact selection | At most 30 seconds and never past link expiry |
| Framing radius | Aircraft 12 km; vessels 3 km; orbital subpoint context 1,500 km |
| Aggregate statistics retention | 30 UTC days; private D1 console daily/top-10 queries |
| Scheduled deletion batch | At most 200 expired links and 200 old aggregate rows per event |

Framing uses unobstructed map space without shrinking the actual canvas or
its 100 km traffic contract. An ordinary orbital link uses subpoint/world
context; a marked viewer link subsequently enters the qualified current eye.
If controls leave no fitting space, the app
reports that limitation and keeps the map/context usable.

Unknown/expired links, daily admission limits, transport failure and storage
failure have distinct feedback. A valid link does not extend live freshness,
orbital clock validity or element lifetime. Resolution needs network access;
tokens/context are not installed-shell or offline caches.

See [storage/publication and backups](data-sources-and-licensing.md#public-object-links),
[protected operations](hosting-and-deployment.md#exact-object-sharing-operations)
and [follow-up acceptance](development-and-testing.md#shared-orbital-entry-inspector-actions-and-earth-context-563).

## Installable application shell

`npm run build` is the canonical PWA build:

```text
tsc -b && vite build && node scripts/generate-service-worker.mjs
```

The generator fails above 4 MiB of uncompressed allowlisted shell responses.
It emits stable `/sw.js` with a content-versioned cache containing only `/`,
built `/assets/*`, the manifest, favicon, and versioned icons. Production
redirects `/index.html` to `/`, so only the canonical root document is cached.
Do not add provider responses, map resources, Photon, weather, aircraft
metadata, airport/port datasets, or history rows to that allowlist.

All hashed build assets include dynamically referenced worker chunks. The
approximately 26 KiB orbital worker can therefore be downloaded during an
installed-shell update, like the existing dynamic MQTT chunk, but it is not
constructed or executed until ORBITS is active and a catalog is accepted.
This is execution-lazy rather than PWA-network-lazy. Excluding one worker would
add a second shell policy and remove installed offline reuse without reducing
provider traffic; the existing bounded shell contract is retained.

Deployment headers must keep `/sw.js`, `/index.html`, and
`/manifest.webmanifest` revalidated. Hashed assets and versioned icons are
immutable. `/sw.js` must be JavaScript and expose `Service-Worker-Allowed: /`.

Normal production registration requires a secure context and uses
`updateViaCache: none`. Vite development does not register a worker.
`npm run build:pwa-retire` builds the no-registration rollback shell and emits
the stable retirement worker. In the protected production workflow choose the
`pwa-retirement` artifact for the exact current-main SHA. Do not roll directly
to a release that removes `/sw.js`; dormant browser registrations still need
to receive retirement.

The service worker has no generic navigation fallback. Only `/` and
`/index.html` navigations use the cached canonical `/` response when network
fetch fails. Routes such as `/elsewhere` and every non-shell request preserve
ordinary network/404 behavior.

## Marine endpoints

The REST endpoint must expose Digitraffic-compatible AIS location and vessel
metadata responses. The MQTT endpoint must expose the `vessels-v2` topics over
secure WebSockets:

```text
vessels-v2/+/location
vessels-v2/+/metadata
vessels-v2/status
```

The app sends `Digitraffic-User: LiveTrafficStan/1.0` on REST requests and uses
an ephemeral random MQTT client identifier. Neither value contains user data.

Map movement must not place browser location or other personal information in
that header. Eligible viewport updates reuse the MQTT connection and should
rely on the provider-wide message cache before considering another bounded REST
request. Hidden and ineligible-view pauses retain MQTT, REST, and metadata
deadlines rather than reconstructing the provider.

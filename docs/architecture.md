# Architecture

## System shape

LiveTrafficStan V1 is a browser application with no authentication, account
database, or general backend. Production adds one fixed-purpose Cloudflare
Worker for browser-incompatible aircraft/weather access, the protected
scheduled CelesTrak snapshot, an optional isolated marine-stream relay and
the fixed Open Waters vessel-photo metadata route. Optional exact-object
sharing adds one bounded D1 store behind that same Worker, not an account
database or general link platform.
Saved objects add one bounded versioned origin-local identity document in
browser storage. That document is not an account, provider cache, observation
archive, or scheduler.
Plausible route lookup, Digitraffic marine traffic, place search, map data,
and aircraft photos use reviewed direct browser paths.
Vessel photos prefer reviewed versioned same-origin assets, then use a bounded
reported-IMO/MMSI lookup and credited Commons image. React owns controls and selected-object UI state.
Provider adapters own external protocols and normalization. MapLibre owns
high-frequency geographic rendering.

The recovery architecture for Cloudflare-shared-egress throttling preserves
that public boundary and inserts a private Workers VPC Service, Cloudflare
Tunnel, and fixed-purpose OCI relay only behind the aircraft route. The relay,
remote-managed Tunnel, VPC Service, and QUIC connector are deployed. The
Worker selects that path only through the protected `oci-private-relay`
deployment mode and fails closed rather than reverting to shared egress.
Production source `1f9a2fd322f141fe761d3bf00113e1ab60526e6c` and the relay
originally activated the private path together. The relay-memory recovery
receipt records application `1afa175d8bb6b3f0636c2a02576cc82a35ced373`.
Canonical run `37214110439` deployed Cloudflare version
`cb5b199b-5fc9-46f4-b7d8-f816928eae5f` and passed full production smoke.
Application code is unchanged from the #316 ship release; its earlier failed
aircraft smoke remains historical evidence. The #174 guest-memory diagnosis
removed only automatic DNF metadata prefetch by disabling
`dnf-makecache.timer`. It does not change this topology, provider contracts,
security agents, kdump, package upgrades or admission. Observation crossed the
former timer boundary without a telemetry gap; final same-boot guest and
private-route checks passed in the [relay record](oci-aircraft-relay.md).
The application continues to use
relay source `18082a1e78d5bb9b0c2565f1fe82ae675e1cc9a8`; relay source
`1f9a2fd322f141fe761d3bf00113e1ab60526e6c` is retained as the relay rollback
release.

The #300 layout remains: no full-width bar, with a 280x88 px
floating status card. Search, results and privacy text share the existing
Settings body and retain one mounted input/model. Center is outside menus in
the main rail/dock. The right desktop
rail, inward panels, opposite inspector and mobile bottom dock remain.
Impeccable's installed guidance and detector informed this CSS-led refinement
without adding state or a design framework. It changes no provider, worker,
or sampling boundary. The earlier #307 adds the retained atlas basemap treatment
through the existing MapLibre installer, preserving that layout and those
provider boundaries; the exact/shared-style rules are described below.
Release #316 adds display-only MMSI-country flags and restores normal yacht
speed/freshness filtering without changing those infrastructure boundaries.
The earlier #275 Starlink release remains intact: the same
route negotiates a 512-record shell-balanced schema 2 while retaining
the fresh 150-record schema 1 for predecessor clients. The two public members
come from one complete GP/SATCAT normalization and one final KV bundle write.
The map still uses one MapLibre instance and one shared physical orbital
worker; exact 192/384/512 display tiers, selected exceptions, separate
curated/Starlink channels, and independent aircraft/marine lifecycles remain.
Pre-release Chrome acceptance retained one MapLibre canvas,
all 26 Starlink pages, one active
physical orbital worker, responsive touch movement, exact theme restoration,
and zero browser CelesTrak or external vessel-photo request.

The first exact-source orbital-enrichment run `36627068064` deployed healthy
application/orbital/enrichment assets as Cloudflare version
`7b1233c9-3461-440b-ac5f-1d30b02c0525` but exposed recurrent OCI
guest/network unavailability behind the unchanged VPC/Tunnel path as aircraft
HTTP `502`. Diagnostic reboot restored real aircraft JSON and the canonical
exact-source rerun passed without application rollback. Marine, orbital,
weather, and static-asset partial operation remained truthful throughout.

```text
                       visibility lifecycle
                               |
ADSB.fi <- private OCI relay <- Tunnel/VPC <- same-origin aircraft proxy
                                                    |
                                     aircraft adapter -> normalized Aircraft[]
                                                        |
Digitraffic REST + MQTT -> marine adapter -> normalized Vessel[]
AISStream + Open Waters -> shared marine relay -> same-origin WebSocket
                                              -> normalized Vessel[] fusion
                                                        |
                           freshness + local vessel filters + bounded history
                                                        |
                           React overlays <-> persistent MapLibre map

selected Aircraft -> static metadata index + prefix shard -> details panel only
committed selected live Aircraft
             -> direct ADSB.lol standing-route JSON
             -> exact callsign + local route-position plausibility check
             -> bounded six-hour tab cache + failure cooldown
             -> successful departure/destination only; no empty/status card
selected live Aircraft or 500 ms fine-pointer hover
             -> direct Planespotters hex API -> validated unchanged thumbnail
             -> shared bounded one-hour tab cache
             -> successful credited source-page image only; no empty/status card
selected live Vessel or 500 ms fine-pointer hover -> reported IMO, else MMSI
             -> reviewed bundled IMO match, otherwise fixed Open Waters lookup
             -> licensed historical image with matching/identity caveat
selected ICAO24/MMSI -> bundled validated allocation tables -> country text
visible Vessel MMSI -> same allocation lookup + bundled pixels -> flag badge
PORTS toggle -> validated static Natural Earth projection -> port map/details
AIRPORTS toggle -> validated static OurAirports projection -> airport map/details
METAR toggle -> explicit airport ICAO codes -> same-origin AWC route
             -> normalized observations -> weather map/details
ORBITS toggle -> same-origin complete CelesTrak snapshot
              -> dedicated SGP4 worker -> modeled point/crossing/track state
STARLINK child -> same-origin bounded systematic sample
               -> isolated logical channel on the same physical worker
current Aircraft[] -> local literal search -> existing traffic selection
explicit selected object -> identity-only Saved document
Saved + current accepted app state -> passive Find/In view resolution

coordinate text -> local parser ------------------------+
named text -> Photon adapter -> PlaceSearchResult[] ----+-> view navigation
session Home / one-shot location -----------------------+
```

Local development and preview use fixed Vite same-origin proxies for aircraft
and weather. Production uses a strict Cloudflare Worker that accepts only the
validated aircraft point route and canonical AWC METAR route. Plausible route
lookup is a credential-free direct GET with no Worker state. Ordinary Vite
development leaves the orbital route disabled; local enabled acceptance runs
the built client through `wrangler dev --local` so it exercises the actual
storage/bootstrap-only Worker route.

The deployment configuration retains a deleted-state `FlightRouteQuota`
tombstone solely to retire the namespace provisioned by the removed
aviationstack design. No route class or binding exists at runtime, and the
tombstone can be removed after Cloudflare confirms that deletion has applied.

## Captured journey overviews

An explicit Show path action captures an immutable `JourneySnapshot`, separate
from live aircraft/vessels, counts, search, normal trails, metadata/photos,
orbital state and optional device history. The shared `JourneyDetails` inspector
uses the shared fixed identity header, corner X and one body scroll owner. `journeyStyle` maintains
one persistent GeoJSON source and idempotent layers; style reload restores the
same snapshot without fetching or moving the camera.

Aircraft retain validated ordered airport coordinates from the incumbent
standing-route result. Exact selected identity and one plausible current leg
are required for estimates; ambiguous or incompatible legs keep useful observed
portions only. Bounded geodesic estimates have no invented observation clocks.
Ship acquisition lives in `MarineJourneyCapture`, not JSX: one bounded anonymous
history GET and isolated exact-MMSI Portnet context, followed by at most two
sections from a single fulfilled bundled-network load. A failure of that asset
does not automatically retry for the second phase. Provider reception breaks
and independent sparse time gaps remain distinct, unconnected segments.

Show path claims explicit navigation intent before asynchronous work, fences
old identity/revision callbacks and issues one existing view request. Public
MapLibre `cameraForBounds` makes one validated **north-up (bearing 0)** attempt;
`easeTo` applies the chosen center/zoom once, with no retained padding or second
camera scheduler. The fit accounts for the
visual viewport, inspector, controls and credits. Surface round trips reject
globe back-side framing, and polar/over-wide geometry reports an explicit
limitation. An unavailable fit still makes the explicit view north-up without
changing its center, zoom or projection. The traffic footprint remains the
entire canvas with the original 100 km bound.

Manual movement cancels pending framing/preparation, not an already captured
snapshot. Hide/X stop an owned pending fit and remove context without starting
another movement. Return local restores the rounded pre-fit camera, original
bearing and label, not session Home. New selection, committed navigation, HISTORY and unmount fence
obsolete work; hidden/offline transitions cancel pending acquisition. Ordinary
aircraft cadence/backoff, marine connections and orbital deadlines stay owned
by their existing independent controllers.

## Modeled water-depth context

`BathymetryRuntime` owns only depth imagery/values on the existing MapLibre
instance. It consumes the already-settled full-canvas orbital viewport
geometry and zoom, independently of the 100 km marine/local and 463 km aircraft
traffic contracts. Stable
source-cell candidates are generated in the domain layer; rendered ocean
polygons and projected screen spacing gate up to twelve candidates. Values
never enter traffic entities, freshness, counts, selection, trails, captured
journeys, orbital workers or device history.

`DepthValuesController` allows at most two physical requests, including
superseded promises still settling, with revision/abort fencing and one
eight-second batch deadline. Only complete validated values and explicit
no-data enter its bounded TTL/LRU cache. Pan, disable, hidden/offline and
unmount fence late results; source-specific Retry-After survives toggles.
It has no polling or automatic retry timer.

The native `modeled-depths` raster protocol reads a fixed matching `2020`
world-image/land-mask pair, checks bounded PNG bytes and dimensions, subtracts
land alpha in an OffscreenCanvas, and closes decoded images. It does not
infer depth from color. The existing MapLibre image queue owns raster
scheduling; fulfilled composed PNG buffers are copied from a bounded tab
cache so consumer transfers cannot detach cached data. The default fetch
adapter preserves the native Window receiver rather than invoking `fetch`
as a tile-loader method.

Persistent raster and GeoJSON sources install below operational overlays.
Style reloads reinstall them idempotently and restore current data/visibility.
Optional depth errors are consumed before the generic basemap fallback;
unsupported image composition can leave numeric context usable. Static model
context remains available in HISTORY but pauses network work while hidden,
offline or disabled. No new renderer, worker, backend, camera loop or traffic
acquisition path is introduced.

The UI explicitly separates older shading (EMODnet 2018 / GEBCO 2019) from
current service-grid numbers and their LAT/nominal-MSL datums. Default-on
requested-area disclosure and [product rights](data-sources-and-licensing.md#modeled-water-depths-emodnet-and-gebco)
are part of the feature contract.

## Source responsibilities

| Area | Responsibility |
| --- | --- |
| `src/config/` | Typed defaults and validation of browser-safe environment overrides |
| `src/domain/` | Application-owned traffic/port/airport/weather/flight-route/orbital types, independent traffic and orbital viewport geometry, local discovery and filters, pure country-allocation, exact-IMO vessel-photo, exact-NORAD orbital-enrichment lookup, canonical Saved identities/passive resolution, location-input parsing, versioned preferences/share state, unit conversion, and formatting |
| `src/providers/aircraft/` | ADSB.fi request, runtime payload checks, normalization, and unit conversion |
| `src/providers/aircraftMetadata/` | Bounded same-origin static metadata loading, provenance/schema/hash validation, exact identity matching, and shard LRU |
| `src/providers/aircraftPhoto/` | Disabled-by-default direct Planespotters hex lookup, bounded response validation, exact returned-origin enforcement, and typed local failures |
| `src/providers/flightRoute/` | Direct ADSB.lol standing-route requests, bounded response validation, geographic plausibility checks, typed unavailable/error results, and attribution |
| `src/providers/marine/` | Digitraffic REST/MQTT, optional same-origin marine stream, source normalization, exact-MMSI fusion, capabilities and opt-in development diagnostics |
| `src/providers/ports/` | Bounded lazy same-origin port loading plus checksum, schema, and source-provenance validation |
| `src/providers/airports/` | Bounded lazy same-origin airport loading plus checksum, schema, and source-provenance validation |
| `src/providers/weather/` | Canonical same-origin AWC requests, bounded JSON validation, METAR/SPECI normalization, newest-report selection, and source provenance |
| `src/providers/bathymetry/` | Fixed matched image/mask acquisition, bounded composition/cache and strict actual WMS grid-value normalization |
| `src/providers/orbital/` | Strict same-origin snapshot reads, streamed byte bounds, exact schema/header/digest validation, ETag revalidation, and fulfilled current-tab caching |
| `src/providers/geocoding/` | Photon request construction, response bounds, runtime GeoJSON validation, result normalization, and attribution identity |
| `src/app/` | React hooks/controllers for provider and orbital lifecycle, unified preference persistence, revision/clear-epoch fenced Saved persistence, place-search cancellation/cache, bounded selected-photo, selected-route, and exact-NORAD image tab caches, navigation intent, time ticks, offline state, and traffic-history orchestration |
| `src/history/` | Provider-qualified observation projection, bounded session history, IndexedDB transactions, settings, indexes, playback, and gap-aware historical trails |
| `src/traffic/` | Filtering, freshness/expiry, interpolation, and selected-trail history |
| `src/map/` | MapLibre lifecycle, external/local-fallback styles, persistent traffic/context/orbital GeoJSON sources and layers, feature selection, and marker images |
| `src/workers/` | Dedicated orbital protocol, validated pure SGP4 propagation, local crossing prediction, selected-track splitting, and revision fencing |
| `src/components/` | Status, controls, selected-object details, accessible Save/Remove actions, and Find-integrated Saved presentation |
| `worker/` | Fixed aircraft and weather proxies plus the feature-gated CelesTrak orbital snapshot scheduler/reader, with sanitized route matching, explicit protected aircraft delivery mode, VPC/KV/Durable Object binding injection, atomic orbital cadence admission, and fail-closed relay authentication |
| `infra/oci/aircraft-relay/` | Dependency-free fixed ADSB.fi relay, persistent global admission, loopback HTTP adapter, hardened systemd units, exact-SHA deployment, and Tunnel installation |
| `scripts/pwa-shell.mjs` | Deterministic shell allowlist/versioning, request classification, two-generation cleanup, and normal/retirement worker source |
| `public/manifest.webmanifest` | Root-scoped standalone install metadata and versioned maskable icons |
| `public/vessel-photos/` | Immutable reviewed vessel-photo derivatives plus co-located file-specific license records; excluded from the application-shell cache |
| `public/orbital-data/` | Immutable normalized CelesTrak bootstraps. Schema-1 `v1`/`v2` paths remain byte-for-byte rollback assets; the curated schema-2 catalog uses `curated-2026-09-30-v1`; Starlink retains `starlink-2026-10-02-v1` and adds the never-reused schema-2 `starlink-shell-balanced-2026-10-02-v1`. All are excluded from the application-shell cache |
| `public/orbital-enrichment/` | Immutable exact-NORAD NASA photographs plus co-located rights/provenance notices; selected on demand and excluded from the application-shell cache |

## Control composition

Presentation uses a shared opaque surface/token system: white Light panels
and slate Dark panels, restrained borders and shadows, system typography,
and a solid three-pixel keyboard focus ring. A compact floating card groups
the brand and traffic status without an edge-to-edge top bar. It keeps
mode, shown counts, marine source scope, and update age visible. Its
native **Provider details** disclosure exposes independent transport/error
messages and coverage limitations on every screen size; Escape closes it and
restores summary focus. Presentation does not change provider state or polling.

`TrafficControls` composes App's brand/status slot with navigation, one
location-search model, and three stable native disclosures with the same `name`.
**Center**, Aircraft, Ships, ORBITS, **More**, and **Settings** retain their
desktop rail. Mobile uses **Center, Layers, Find, In view, Settings**, with
the existing layer switches inside Layers. Center always uses the existing
session-Home callback, not another location request.
The contextual N/needle is a separate bearing-only **Reset north** companion
to Center: adjacent on desktop, above its mobile slot, and in the otherwise
hidden Center slot beside a historical inspector. When present it reserves
only its row above desktop flyouts; a historical mobile inspector temporarily
reserves the current responsive hidden dock row, recovering that space on reset.
The existing mobile map strip keeps panels clear without adding a dock slot.
It uses existing settled camera
reports, a wrapped 1-degree tolerance and a 44x44 target.
Native workspace fullscreen has its entry in **Settings → View** and a 44x44
exit companion beside North while the app-shell owns it. North OR Exit
reserves one companion row beside historical
details, not a row per button; error feedback receives only its extra space.
Presence-scoped mobile flyout clearance keeps both companions reachable.
In fullscreen-only short desktop/landscape views, existing rail targets
compact to at least 44px rather than scrolling the exit offscreen.
The single location model/input remains mounted in Find on both layouts.
Settings and all Find entry points open that same draft, not a cloned form.
The desktop floating card remains 280x88 px, inset 16 px; mobile compacts its
status presentation. Its redundant brand subtitle is hidden;
counts, freshness, and provider disclosure stay visible, with unchanged 44 px
search/status targets. **More** opens the Explore
map panel inward to the left of the rail
or above the dock and separates secondary tools
into session-only Find, Layers, Context, Orbits, and Sources views. A closed
desktop More always opens Find first through the existing focus owner; mobile
keeps its separate Find and Layers controls. **VIEW**
opens Orbits and focuses the first result without moving the map or fetching
again. The task strip uses the same application button, focus, and active-state
system as the primary controls rather than browser-default buttons. The
Starlink sample presents modeled, in-map, and next-pass counts before compact
source/model caveats. The duplicate traffic legend is intentionally absent;
textual state and limitations remain in controls and selected details. The
collapsed orbital summary is omitted while the detailed Orbits view is open,
avoiding repeated information and preserving result space. The single mounted
location input remains mounted inside Settings when any peer panel is closed.
Desktop **Settings** opens View & settings with location input and search feedback,
and the existing privacy/attribution copy together, followed by Appearance
(Auto/Light/Dark and Trails), browser location, history setup, preferences,
sharing, reset, and application state. No controls or disclosure identities
are duplicated or remounted.

`mobileWorkspace.ts` separates selected identity from inspector presentation.
Only one expanded task or inspector uses the nonmodal mobile reading surface.
Ordinary live map selection starts expanded on phones, while captured views
start compact; desktop and result-origin selection also keep expanded details.
An open phone task suspends the entire retained
`DetailsPanel` with native hidden/inert, without unmounting its
metadata/photo/route hooks. Details suspends the actual native task; Back
restores that task's draft, scroll and valid focus. X invokes the existing
deselection callback. Selection revisions reset presentation, not provider
timing; rotation does not reset the user's expansion choice.
Native disclosures remain uncontrolled. Task-opening intent synchronously
closes provider/credits peers; delayed toggle notifications cannot dismiss
a newer disclosure. Actual provider/credits opening suspends the task and
inspector. Native credits Escape preserves workspace-fullscreen ownership.

The workspace uses the existing visual-viewport subscription and a deferred,
cleanup-cancelled focus-scroll frame after responsive layout commits.
Class-picker changes retain picker focus instead of forcing it into search.
Compact layout means width at most 760px, or coarse-pointer landscape at most
1024x480. The normal dock is 58px; very narrow magnified views wrap its five
actions in order rather than shrinking targets/text. One body scroller,
bounded surface width/height, 44px primary targets and a 4px surface gap leave
the measured useful body and native map-drag region. Keyboard-reduced portrait layout prioritizes reachable input, submit and
dismissal, temporarily hiding the dock when necessary. Ordinary portrait
panels retain a map band; landscape panels share one right-side reading
surface with the dock below. The full-canvas map and provider footprint never
shrink to accommodate these overlays.

`TrafficPauseNotice` preserves the complete pause/retained-sample explanation
and existing safe-view Resume action. Exactly one visible host owns it: the
active task, expanded inspector, provider body, or standalone fallback. It
comes after primary task/detail content in the existing sole scroller.
App owns a stable status announcement so relocation is not a new announcement;
the compact status card keeps VIEW PAUSED, with OFFLINE/HISTORY precedence.
Resume uses existing navigation and returns focus to the retained map canvas.

`InitiallyCompactAttributionControl` starts collapsed at every viewport size,
including when native basemap credits arrive after the control is mounted.
It preserves an explicit open/closed choice through source and theme updates.
Opening it reveals one text line, with natural height so the text is not cropped.
Provider, terrain, depth, train, weather and orbital credits remain in Sources
and the existing provider/detail surfaces rather than duplicating a multi-line
banner on the map. Sources also includes the basemap links.

`fullscreen.ts` owns one standard native operation at a time on the existing
`main.app-shell`; `useFullscreen` is its React lifetime bridge. Availability
requires a true capability flag and callable standard request/exit methods.
Request is called synchronously from trusted activation, preserving transient
user activation. Active state is only the live exact
`document.fullscreenElement === appShell` comparison, never a resolved promise,
window size, CSS class, installed mode or F11. Foreign fullscreen owners are
neither replaced nor exited.

`fullscreenchange` reconciles actual ownership. A native error event has no
attempt identity: its matching revision-fenced promise owns error feedback,
so a late unstructured event cannot fail a newer attempt. Synchronous throws,
rejections, failed exit and unavailable support remain explicit. Disposal
removes listeners and fences old work without exiting a newer owner.
Entry focus is captured before native blur and restored to Exit after the
React commit. A disappearing focused exit returns to a visible Settings
summary or the map with `preventScroll`; another usable focus is left alone.
Workspace-local inspector, disclosure, search and hover Escape handlers defer
while this exact shell owns fullscreen; there is no global key interception.

Fullscreen is not navigation. It does not commit a view, restore a camera,
reset north, return Home, recreate the map/style or reset any provider.
MapLibre's existing container ResizeObserver and settled viewport reporting
handle actual size changes; App refreshes its existing visual-viewport
variables on `fullscreenchange`. The resized full canvas may legitimately
change counts, selection validity or 100km eligibility. Ordinary cadence,
backoff, MQTT connections and orbital deadlines remain authoritative.
There is no CSS fallback, prefix layer, persistence, new shortcut,
orientation/keyboard lock or automatic reentry.

**In view** is the third peer, below Settings on desktop and directly in the
mobile dock. Explicit Close/Escape returns to its actual visible summary;
opening another peer does not reopen Settings. `InViewPanel` is presentational, with
no provider or map lifecycle. It reuses the shared aircraft query/row text
and orbital ranking/pagination helpers. Aircraft and Orbits mount at most 20
rows per page. Ships also pages the complete filtered population:
Longest by default, or Deepest draught. The other
reported measurement breaks ties, then exact MMSI; sorting never mutates the
input array or splices source objects. Unknown/nonpositive/nonfinite values
remain unavailable measurements, but their ships appear last in exact MMSI
order rather than being excluded from the list.

Ship candidates are the same filtered, unexpired `vessels` used by the map,
not its cluster symbols. The complete filtered count remains separate from
reported and missing measurement counts. Existing More / Find search and filters
still refine that pool; ranking occupies the search-row space rather than
adding another mobile control row. Focus follows retained row identity;
removal returns to the visible search field or active ship-ranking control.
Selected ships on other pages remain ordinary members of the complete list;
selection alone does not force a page change.

`domain/inView.ts` consumes current unexpired aircraft/ships and independently
validated modeled positions, not raw payloads. Traffic availability gates
HISTORY, unsettled/ineligible views, failures, and offline retained data;
last-local fading context never enters the list. A live marine aggregate may
still report a constituent-source error; the list labels that partial
operation without discarding useful observations. Orbital rows use the current
safe footprint and exact NORAD deduplication. Curated ownership wins a tie
unless an eligible selected owner is present. Each row retains one complete
original position, element set and source clock; it never splices snapshots.
Display visibility is the union of matching shown identities. Selected
objects outside the view or filters are qualified separately, not added to
matching totals. Unsafe geometry is unavailable, and independent source
failure remains partial. The compact summary uses the same unique shown
count; bounded future crossing counts remain source-split, not falsely
deduplicated or summed. Existing curated filters and Starlink sample semantics
are unchanged. Selection reuses the ordinary owner-correct details and
enrichment paths without moving the camera.

Opening any peer disclosure closes the others without remounting the search model.
Operational recovery and app/storage/history recovery keep their separate
promotion slots. On phones their presentation nodes are portaled into the
active task, provider body or expanded inspector's existing scroller; owners,
callbacks and controllers are not moved or duplicated. Without an active
React-owned reading surface they retain the bounded floating fallback. Native
MapLibre credits are not a portal target because MapLibre owns that DOM.
Active HISTORY playback remains outside the disclosures, with separate
44px playback/speed rows and selection/orientation clearance on phones. The existing visual-viewport
effect publishes width, height and left/top offsets as CSS variables. Both
the interface and native MapLibre control container use that rectangle;
named size-container queries apply responsive layout to its visible size,
not the unchanged layout viewport. No inverse scaling, camera adjustment or
map resize is introduced for page magnification. Without `visualViewport`,
the effect uses the layout dimensions and zero offsets, with CSS viewport-unit
defaults before measurement. Desktop retains the incumbent control budget; mobile uses the shared bounded
reading surface described above. Each
disclosure body is its only vertical scroll owner; the task selector scrolls
away rather than covering short-view results, and orbital results remain fully
expanded inside the outer scroll region, including `.in-view-results`.
The standard mobile acceptance contract is a visible overlay union at most
65%, at least 35% free map, and a hit-tested contiguous 120x120 drag region,
with at least 160px useful body at 315x517 and 390x568. These product thresholds
do not establish WCAG conformance. The collapsed dock needs no scrolling.
Only compact closed header/dock surfaces prevent Ctrl-wheel page zoom and
direct touch pinch. The native wheel listener belongs to the existing shell
effect and is removed with it; ordinary or already-handled wheel events are
untouched. Open panels permit magnification and retain their vertical scroll
owner. Browser keyboard/menu zoom and MapLibre gestures are not intercepted.
Live selected details occupy a left desktop inspector opposite the controls or
the shared mobile surface. `--workspace-header-bottom` retains the desktop
card clearance; the desktop rail is
independently inset 16 px from the upper-right corner. A mobile
ineligible-viewport prompt has its own row,
so neither selection nor More can hide the zoom/tilt instruction. These
separate height budgets keep the last result and its focus ring reachable.
Mobile HISTORY playback also reserves its own bottom control area. Opening a
historical object's detail sheet temporarily hides the tool rail, without
resetting disclosure state or discarding the selected object; closing the sheet restores the rail,
while the playback controls stay reachable throughout. Mobile attribution opens
above the command dock rather than beneath its buttons. None of these DOM/CSS
positions changes the full-canvas viewport used by MapLibre or provider queries.

All detail components and captured journeys share `DetailsPanel`, including
aircraft, ships and historical traffic. Settings retains its independent
reading surface. Above the mobile cutoff, detail inspectors share bounded
340-380 px by 320-420 px geometry. Detail-specific actions such as Show path,
View from here, Hide path, Pause/Play and Return join Save, Share and the
44 by 44 px accessible X in the top-right header row instead of consuming a
second row. Expanded mobile live details use the same header ownership;
captured-view Pause/Play and Return remain reachable even while the body is
compact. Disabled icon actions carry their truthful reason in the native
title, which is both the hover tooltip and the computed accessible
description; no separate reason paragraph is rendered.

Aircraft and ship details share one order: photo, then route, then facts.
`TrafficPhoto` renders only a successful linked unchanged image with its
mandatory one-line credit; match basis and reference caveats live in the link
title. `TrafficRoute` renders only rows that have values: aircraft Departure
and Destination from a successful plausible route, or the ship's AIS-reported
Destination and ETA. Loading, empty, unavailable, failed and image-error
states create no visible photo/route card or explanatory prose. The static
aircraft-metadata section likewise renders only an available record with its
Mictronics/ODC-By snapshot credit; loading, unavailable and failed lookups
render nothing. The full-width body remains the sole scroll owner.

Shared overlay geometry uses bounded workspace/visual-viewport dimensions for
width, padding, gaps, and reading height. Above the 760 px mobile cutoff, live
traffic details clamp to a 340-380 px width and 320-420 px height derived from
the workspace regardless of pointer-capability reporting. Their utility action
row is positioned in the heading's top-right space instead of consuming a
second row; controls remain at least 44 px and required content remains
scrollable.

Mobile inspectors share the task reading budget rather than stacking a full
inspector above a full task. Desktop photo/airport-board behavior and the
identity-based scroll reset remain.
Unhandled Escape bubbles only within the focused inspector; existing
App close callbacks still own selection clearing and visible focus return.
The shell introduces no map, provider, persistence or document-wide keyboard
lifecycle.

Default menu/inspector explanatory text has a purpose and fits at most two
rendered lines at supported widths. Expanded disclosures must also stay brief:
retain full source names, licenses, necessary privacy and model limitations,
but remove repeated explanations rather than relocating essays. Extended
protocol, storage and modeling detail belongs in canonical docs. Never use
silent line-clamping. Current failures and incomplete/paused states remain visible;
facts and full identities remain in body fields or explicit name disclosures.
This presentation changes no acquisition, filter, Home or history lifecycle.

### Scoped discovery and explicit remote operations

`ObjectFind` presents one ephemeral query and mixed, 20-row paged results,
without a class/scope/method selector. `useLocationSearchModel` remains the
single parser/input owner; its returned parse result keeps strict coordinates
local before source routing. Typing matches received observations and fulfilled
catalogs only. Existing aircraft/vessel filters remain separate under Layers;
the Find draft never changes map/count/shortlist filters. Cached ship search reads the
existing bounded Digitraffic metadata cache using its original timestamps,
at most 24 hours, without fetching or prolonging cache life.
`catalogDiscovery.ts` searches whole fulfilled airport/port assets and accepted
curated/Starlink snapshots with exact NORAD owner/clock checks.
`unifiedFind.ts` plans at most one compatible request per object class and
stably ranks exact identities/names, then prefixes. Received exact identities
win deduplication; source DTOs/clocks are never spliced. Plain result rows keep
identity, inline View/Go/Locate and a short source/age label, without per-row
disclosures or explanatory paragraphs. Native titles and semantic time
attributes retain exact clocks; the shared Sources disclosure deduplicates
full contributing credits. Success does not add a redundant navigation essay;
busy, errors, missing reports and disabled reasons remain explicit.
Country hints reuse synchronous MMSI/ICAO24 allocations; no locality lookup,
registry-to-position inference, new entity field or acquisition is introduced.

Explicit named Search invokes existing independent place/ship/aircraft paths
and session demand for both static catalogs. It does not load/enable ORBITS;
that remains explicit. A synchronous submission ref blocks duplicate events
before rerender and reconciles on every render, including immediate errors.
The place model checks online/visible/active-query availability before Photon,
without preventing local coordinates. Immediate edits/Clear cancel pending
work; place pause stops its existing controller while preserving fulfilled
presentation. Ordinary committed navigation retains its prior cancellation
semantics. No second parser, input, geocoder controller, scheduler or cache
is added.

Static Find demand is session-only and joins the existing `useAirports`/
`usePorts` consumer demand; there is still one provider, request owner and
fulfilled cache per catalog. Weather demand remains independent. Loading,
errors and explicit retry are visible in Find even with markers off, without
promoting an off-layer failure into Layers. Choosing a result validates its
exact current ID, commits ordinary navigation, then selects the existing
static details with the actual opaque result-button focus origin.
Catalog-origin details may survive a hidden marker layer; map-origin
selection still clears when that layer is disabled. Airport navigation waits
for the current view request's settled report before the incumbent viewport/
grace clearing rule applies. No selected-only marker is added. Compact Find
selection records its entry intent and uses the existing suspended task/Back
path, rather than adding another inspector or replaying intent on resize.

Find activation uses `FIND_VIEW_RADIUS_KM` and the existing one-shot point-frame
command: aircraft 25 km, vessels 20 km, airports/ports 40 km, places 50 km and
orbital objects 1,500 km. Received traffic retains its accepted observed
selection only while that same view request settles, with ordinary freshness
checks; settled ineligibility or hidden/filtered data still clears selection.
The fit uses actual inspector, task, dock and notice rectangles. A requested
radius already beyond the traffic limit displays its pause notice before
fitting, so that notice cannot subsequently cover the target. Longitude frames
remain wrapped around their center and bounded to one world; native Mercator
latitude limits are respected and unrepresentable centers fail explicitly.
Typing, provider updates, theme changes and manual panning never repeat the fit.
Coordinates, Home, In view/map selections and shared links keep their own paths.

Each `ObjectLookupController` owns one explicit cancellable operation, not a poller.
Its application-owned discovery DTO is separate from `TrafficEntity`.
Task changes, input, hidden/offline/HISTORY/captured view and unmount fence
obsolete A-B-A results. Per-source cooldown/Retry-After survives cancellation;
a late valid retry deadline can update operational backoff without publishing
stale UI. Find reuses separate identity and position controller instances so
Locate cannot replace the fulfilled identity list. Starting Locate stops an
unfinished ship identity operation, not the independent aircraft result.
All three controllers share one provider's observed per-class HTTP backoff, while their
ordinary cooldowns remain independent. There is no result cache, persisted
draft, auto-retry or location bias.

Fixed POST `/api/find/aircraft` and `/api/find/ships` send bounded `{by,q}`;
those object requests put no query text in their resource URLs or DOM IDs.
The same explicit unified submission also uses Photon, whose separate URL
contains the submitted text as disclosed beside the input.
The Worker validates method/origin/body and makes only reviewed fixed GETs.
Aircraft exact hex/reg/callsign goes through the same private relay and
persistent shared admission as point requests. Ships use anonymous Open Waters
identity lookup with original source credits; all metadata REST geometry is discarded.
Explicit `{by:"position",q:<MMSI>}` reuses that POST for the fixed Open Waters
track route: one whole-second 24-hour window, `interval=0&limit=1`, a 32 KiB
streamed cap, exact echoed identity/window, zero/one valid point, aligned original
time and complete bounded contributing credits. HTTP errors, malformed or
incomplete bodies never become a successful empty report.

The accepted-response return from the existing controller supports one awaited
Locate action, not a response-watching navigation effect. An exact owner object,
synchronous pending guard and current UI/visibility/online checks fence obsolete
work; published timeout/error state releases the guard before the next usable
button paint even if transport ignores abort. App reserves the monotonic camera
intent before lookup, so newer navigation/selection/HISTORY wins and older
geolocation may update Home silently without taking the camera.
Before destructive commit, a stable map ref preflights the existing unobstructed
point-framing calculation. Unsupported latitude or insufficient visual-viewport
space preserves selection, shared/journey context, trail and view label.
Successful Locate uses the same persistent map's point framing with the 20 km ship category radius.
No live entity, metadata/photo request or history record is fabricated.
Ship and aircraft Locate then hold one pending live-selection intent
(`PendingLocatedReport`) tagged with the committed camera-intent revision and a
`locateLiveSelectionWaitMs` deadline. `evaluateLocatedReport` selects the exact
`vessel:<mmsi>`/`aircraft:<icao24>` through `selectTraffic` with the Locate button as
the Find result origin, exactly like a Find live-result **View**: phone details
suspend Find behind **Back**, and closing details returns focus to Locate. It
selects only when the current viewport assessment is eligible and
the object is in received, displayed traffic. Hidden layers/filters report
immediately; HISTORY, captured views, manual camera intent, framing failure or
a newer navigation cancel silently; hidden/offline pages report an interrupted
check rather than absence. Until then `installLocatedReportStyle` draws one
non-interactive dated `located-last-report` circle/label overlay. It is not
traffic: no counts, picking, trails, clustering, enrichment or history. It is
restored after `style.load` and cleared by navigation, HISTORY/captured views
or selecting that object.
Original aircraft clocks (`now - seen_pos * 1000`) continue to qualify their
separate last-report path. Static/modeled/last-reported navigation reuses
`commitNavigation`, clears old selection/trails and preserves Home, map,
controllers and cadence; it never fabricates observations/history.

## Provider boundaries

UI and map code never consume raw provider payloads. Each adapter:

1. checks the top-level response shape;
2. validates coordinates and stable identifiers;
3. normalizes timestamps and movement direction;
4. converts provider units to metric values;
5. preserves unavailable data as unavailable rather than guessing it;
6. emits application-owned `Aircraft` or `Vessel` records.

One settled full-canvas sample produces a center rounded to three decimal
places, an unwrapped polygon, and a conservative enclosing radius. Aircraft
eligibility extends through 463 km; marine and local airport/weather context
retain 100 km. Aircraft requests convert their eligible radius to an
outward-rounded integer nautical-mile query for ADSB.fi. Eligibility is
decided first, so a 250 km viewport uses 135 NM (250.02 km) and the exact
463 km maximum uses ADSB.fi's documented 250 NM maximum (463.0 km) for
transport without widening the exact display polygon. Between 100 and 463 km
the aircraft
controller continues on its existing cadence while marine receives no query
and retains its connection and deadlines.

The adapter uses the root-relative checked Worker route, with the private OCI
relay translating to ADSB.fi's fixed v3 point endpoint. Browser reads retain a
12-second timeout and the Worker's 4 MiB ceiling. There is no direct Worker
egress, browser fallback, aggregation or client-selected destination. Current
Find results use ADSB.fi provenance; retained history/share context preserves
the original provider instead of relabeling historical ADSB.lol data.

Digitraffic REST supplies an initial location snapshot for the same enclosing
circle and the current vessel metadata set. MQTT then updates location and
metadata records. The adapter retains only the latest record per MMSI, removes
expired locations, and filters its cache to the enclosing circle before
emitting a snapshot.

With the default-off supplement enabled, `MultiSourceMarineProvider` composes
that unchanged controller with `MarineStreamProvider`. Newer observed
positions win exact-MMSI deduplication; equal times prefer Digitraffic, Open
Waters, then AISStream. Compatible missing static metadata can be filled
without replacing position provenance or borrowing unknown motion fields.
Incompatible identity changes stop interpolation and clear only that vessel's
live trail. Provider loss cannot clear another source's observations.

`MarineTrafficRelay` is a separate SQLite Durable Object with fixed identity
`marine-live-viewers-v1`, not the aircraft host or orbital coordinator. It
owns one fixed-origin connection per supplemental provider, conservatively
encloses the union of eligible viewers, splits wrapped boxes and preserves
already-admitted interests when a new viewer would exceed capacity. No
viewer means no upstream work. The same-origin upgrade rejects foreign
Origin, query parameters and invalid/unrounded views; browsers receive no key
or raw provider payload.

Native Open Waters snapshot events retain the position clock. Its REST
snapshot is metadata-only because `seen` can advance on static reports.
Locations expire at ten minutes, metadata is bounded to an hour, and caches,
frames, HTTP bodies and aggregate pending client bytes have explicit limits.
Each client acknowledges a revision/sequence-fenced snapshot before another
is sent; a ten-second slow reader is closed. Operational daily quota
reservations and provider/metadata retry deadlines survive restarts in
SQLite; vessel records and view coordinates do not. Limits live in the
dependency-free `marineStreamConfig.ts` leaf re-exported by `appConfig.ts`.

The browser preserves unexpired raw observations across a cold relay
reconnect, rather than interpreting an empty initializing cache as vessel
deletion. Compatible cached static context may bridge that reconnect; its
original observation expiry is not extended by newer positions or repeated
disconnects. Normal continuous same-source reports still replace unavailable
fields. A source-timed static report also ends same-source reconnect borrowing,
including when it reports unavailable values; superseded retained context
cannot reappear on a later cold reconnect. Position-only recovery may still
borrow compatible context until the original expiry. This keeps selection and
yacht eligibility stable through recovery without turning temporary metadata
into an unbounded cache.

The marine boundary exposes either the original regional descriptor or a
global-best-effort multi-source descriptor. They describe capability and
attribution, not a provider registry or a coverage polygon. Partial source
failure stays visible even while the composite is live. A connected empty
view does not establish that the area has no vessels.

After provider normalization, the application filters both traffic kinds to the
actual unwrapped viewport polygon. An object inside the enclosing circle but
outside the visible rotated or pitched footprint is not displayed.

Place search is a separate non-traffic boundary. Strict decimal coordinate
pairs are parsed, range-checked, and rounded locally. Numeric-looking
comma-separated attempts with broken dots, signs, spacing, or exponent syntax
are rejected locally before query submission; recognizing numeric intent does
not make those forms valid coordinates. Names containing commas or numbers
remain queries. Other non-empty submitted text reaches the Photon adapter only
after explicit form submission. The adapter permits one fixed configured
endpoint, bounded query/result sizes, no credentials, and no browser geolocation
bias. It validates GeoJSON Point
features, preserves provider order, deduplicates stable OpenStreetMap
identities, and emits bounded application-owned `PlaceSearchResult` records.
Raw Photon payloads never enter React or MapLibre.

Selected-aircraft metadata is another independent boundary. It accepts only the
normalized live ICAO24, registration, and type identity. The provider loads no
asset until selection, then reads one validated index/type dictionary and at
most one two-hex-prefix TSV shard under one deadline. Exact ICAO24 is primary;
present live registration and type must agree, duplicated registrations are
unavailable, and missing live registration produces an explicit ICAO24-only
confidence label. Metadata remains separate from the live `Aircraft` object and
never changes provider health, freshness, history, or marker artwork.

Aircraft photos form a separate fail-closed direct-browser boundary, explicitly
enabled in the protected production build. They accept only the normalized
live ICAO24. Selected details start one automatic attempt; a fine pointer can
also start one automatic lookup only after remaining on the same live aircraft
for 500 ms.
One cancellable lookup targets only the fixed Planespotters hex endpoint.
Runtime validation accepts an empty photo array or exactly one regular
thumbnail from the exact provider origins
`https://cdn.planespotters.net` or `https://t.plnspttrs.net`, plus a source
page under `https://www.planespotters.net/photo/`; returned URL strings are
not rewritten. The second thumbnail origin was observed in the live browser
API response during the 2026-09-23 production check. The image loads directly
from the returned provider origin and is the plain credited source-page link.

Successful and no-photo JSON results may remain in a 32-entry, one-hour
current-tab LRU shared by hover and selected details. A cache write publishes
to another active controller only when its selected ICAO24 matches, so
select-first/hover-second displays the result in the already-open details panel
without a second provider request. Subscription lifetime, including React
development Strict Mode cleanup/replay, owns that notification. Hover change,
pointer leave, selection change, close, HISTORY entry, and unmount abort and
revision-invalidate obsolete work. Errors are not cached, an automatic hover
does not loop or retry, and `429` blocks another request without scheduling a
retry. Non-success states stay visually absent from selected details; aircraft
and vessel details controllers forget a failed automatic attempt that has no
provider retry time, so closing and reselecting makes one fresh lookup, while
hover controllers keep their one-hour attempt memory. No photo
JSON, URL, credit, or image byte enters traffic
models, history, Web Storage, IndexedDB, Cache API, the service worker, or a
Worker route. The published terms require no prior email or account-side API
setup for this low-volume browser path. Production remains enabled only while
the authorized exact production origin continues to satisfy the live-CORS and
rendering gate in the aircraft-photo evaluation.

Vessel photos first use the synchronous reviewed eight-image manifest for a
valid exact AIS-reported IMO. Other selected or stably hovered vessels use
Open Waters' media lookup, preferring that valid IMO and otherwise using the
exact ordinary MMSI. A provider number/category match is explicitly distinct
from reviewed hull identity, particularly because MMSIs can be reassigned.
Names, locations, sister ships, class and visual similarity are never
fallback keys.

Each bundled result is tagged with entity ID, exact IMO, and manifest version, so A to
B to A selection or hover cannot retain another hull. The full historical
image is the first item in selected-ship details, above the reported
destination and facts, with author, fixed Commons revision, selected license
and a "modified" marker whose title holds the modification notice. After the
existing 500 ms fine-pointer dwell, the compact map tooltip may load the same
asset with fixed source, author, license, exact-IMO, and historical-reference
context. Sub-dwell, search, marker, trail and HISTORY states start no photo
work. Missing usable identity has no fallback image. The bundled match remains entirely
synchronous; dynamic identity includes entity ID, number kind and number and
is revision-fenced through the shared `PhotoController`.

The bundled image is a versioned same-origin file under `/vessel-photos/`, loaded only
when a matching details card renders or the exact rendered hover remains
stable. It is excluded from the service-worker shell and all application
persistence. Dynamic metadata instead uses only
`GET /api/vessel-photos/{IMO-or-MMSI}`. The Worker fixes the Open Waters origin,
rejects arbitrary queries/redirects/foreign Origins, strips browser context,
caps streamed JSON at 128 KiB, applies an eight-second deadline
and returns no-store responses. The browser's ten-second adapter validates
at most eight photo records, hosts, Commons file pages, dimensions, artist and
supported licenses.
Only an unchanged allowed Commons image URL is loaded directly, anonymously
and without referrer. Fulfilled/empty results share a bounded 32-entry,
one-hour tab cache; failure Retry-After and 429 deadlines are shared without
automatic retries. Hidden, offline, HISTORY, changed identity and unmount
cannot revive obsolete work. The complete contracts are in the vessel-photo
evaluation.

The map corner keeps only native basemap credits in a collapsed, single-line
disclosure. Provider details and More -> Sources retain the named traffic,
photo, terrain, depth, orbital and original-source records and the full-credit
link. CelesTrak/Space-Track and SGP4/not-live caveats remain in Sources and orbital
details, not the corner control. Aircraft and vessel photos share a
150 px maximum image height inside the existing inspector and keep native
scrolling for credits/details; the inspector and command-dock layout are
unchanged.

Country allocation is a smaller bundled boundary. Pure synchronous helpers
derive an optional country name and ISO code from an existing ICAO24 or
ordinary ship-station MMSI. The generated tables are
validated at build time and imported with the application bundle, so opening
details creates no request, cache, loading state, persistence, provider work,
or history-schema change. Unknown, special-purpose, conflicting, invalid, and
excluded source rows produce no detail row.

Visible aircraft and vessels reuse the same ICAO24/MMSI lookups for a
render-only `flagIcon`.
Bundled 28x22 RGBA images provide 14x11 CSS-pixel country badges at pixel ratio
two, without emoji, external images, asynchronous loading, or a new source.
All 192 accepted aircraft-country codes already have artwork in the existing
226-country vessel asset; its pixels, image IDs and license paths are reused
without generating another flag set.
The screen-aligned `traffic-aircraft-flags` and `traffic-vessel-flags` layers
use their existing traffic sources, omit clusters and unavailable allocations,
and share their own kind's visibility and stale opacity. Fixed-size flags sit
outside the heading-rotated sprites, with the larger aircraft scale accounted
for separately and vessel placement unchanged. While aircraft are drawn as 3D
models, the model layer draws the same flag artwork beside each lifted model
instead (see [3D traffic models](#3d-traffic-models-682)), and the flat
aircraft flag layer is hidden. Theme rehydration reinstalls
images and layers through the existing installer. Aircraft/hull picking,
stopped badges, selected halos, normalized entities, history, providers and
country text remain unchanged. Flags represent identifier-derived country
allocations, not airline/operator nationality, an independently verified
current registry, or a vessel-specific ensign.

Vessel discovery is an application-owned display boundary after freshness and
exact viewport filtering. Search and typed filters consume only normalized
`Vessel` fields and never alter provider queries, the global MQTT
subscription, REST/metadata gates, cache ownership, or source snapshots.
Unknown category, navigation, speed, and length values remain explicit rather
than being coerced into known values.

Aircraft discovery is another local display boundary after exact viewport and
freshness filtering. Literal case-insensitive matching covers current callsign,
registration, ICAO24, and provider-reported type. Exact, prefix, and substring
ranking preserves display order for ties. Typing never filters map markers,
moves the camera, queries a provider, or loads static metadata; selecting a
result reuses the existing traffic selection path.

Optional port context is not a traffic provider. The runtime provider makes no
request until the PORTS layer is enabled, then loads one immutable same-origin
GeoJSON file under a five-second deadline and 512 KiB cap. It verifies UTF-8,
JSON, complete feature grammar, ordered IDs, coordinates, ranks, record count,
rank distribution, and SHA-256 before a fulfilled-only session cache is
created. Ports have separate IDs and selection and never enter traffic counts,
trails, provider health, destination/ETA logic, or vessel relationships.

Optional airport context is likewise not a traffic provider. AIRPORTS starts
off and lazily loads one immutable same-origin GeoJSON projection under a
five-second deadline and approximately 1.5 MiB cap. The provider verifies the
exact byte count, SHA-256, UTF-8/JSON grammar, ordered persistent IDs,
coordinates, field grammar, record count, and large/medium distribution before
creating a fulfilled-only session cache. Static airport points have separate
IDs and selection and never imply operating status, route, arrival, departure,
or a relationship to visible aircraft. A geometrically valid map footprint
remains available to this static context even when its enclosing radius is too
wide for live traffic; the 100 km provider gate does not disable airport
listing or selection.

On-demand airport boards are another separate context boundary. Selecting
an airport does not fetch its board: the explicit action calls the fixed
same-origin `/api/airports/board?icao=<ICAO>` route. The Worker normalizes
AeroDataBox data into application-owned board models, with independent
loading, error, empty/unavailable, clock and identity state. No board field
enters aircraft/marine health, map entities, trails, metadata matching,
selection inference or history.

One demand-driven `AirportBoardCoordinator`, distinct from marine/orbital
owners, serializes the shared free allowance. Its single SQL admission record
contains only observed billing quotas and conservative retry/in-flight
reservations, never airport identifiers or flight rows. A free health call
initializes/revalidates quota only for explicit demand. One bounded producer
coalesces at most 16 matching consumers; the last cancellation aborts it.
Complete normalized boards alone enter an eight-airport, short-lived memory
LRU. There is no updater Cron or persistent board cache. Browser controllers
fence A-to-B-to-A and pauses, retain provider retry deadlines, and make no
automatic refresh. See the [complete contract](airport-board-evaluation.md).

Optional weather observations are a separate, non-traffic provider boundary.
METAR starts off, reuses only explicit four-letter `icaoCode` values from the
pinned large/medium-airport projection, and sends a sorted unique set of at
most 50 IDs through `/api/weather/metar`. The browser never calls AWC directly,
forwards credentials, derives stations from visible traffic, or treats static
airport `ident`/IATA values as ICAO codes. The adapter accepts only requested
METAR/SPECI records, validates Unix-second observation time and bounded fields,
and keeps the newest valid report per station.

Orbital objects are a separate modeled-data boundary. ORBITS starts off and
loads one complete same-origin schema-2 `celestrak-curated-v1` snapshot only
after explicit enable. The browser performs streamed byte, fatal UTF-8,
exact-field/source/order, header, ETag, and SHA-256 checks before a fulfilled
current-tab cache is created. It sends no camera, Home, geolocation, search,
filter, selection, cookie, or credential data and cannot select another
catalog or provider.

The schema-2 scheduler owns one fixed ordered source set: `visual`, `stations`,
`weather`, `gnss`, and `science`. It performs GP then SATCAT reads serially for
each group, validates unique per-group IDs and complete joins, and only then
builds one union. Cross-group identity and SATCAT type must agree after outer
whitespace normalization. Newer OMM epoch wins; an equal-epoch propagation
conflict rejects the refresh. Published records remain numerically ordered by
NORAD ID, while `displayOrder` is derived only from reviewed group order and
numeric NORAD ID for later clutter control.

A dedicated module worker prepares `satellite.js` SGP4 records and emits only
application-owned modeled positions, filtered local crossing results, and one
selected track. It keeps one prediction in flight plus the latest desired
request, yields in bounded chunks, acknowledges the latest prediction start,
and fences obsolete success and errors by catalog revision/request ID. The
orbital controller anchors time to the response clock plus
`performance.now()`, guards initial skew and later wall-clock jumps, and
revalidates no more often than every two hours. Orbital IDs and timestamps
never enter traffic normalization, freshness, clustering, trails, metadata,
photos, route lookup, session history, or IndexedDB.

Starlink is a subordinate modeled-data channel, not another map or traffic
provider. The bounded sample follows ORBITS and Live mode directly; there is
no separate STARLINK switch. The version-1 preference allowlist drops only
the retired `starlinkVisible` field. The share parser still strictly validates
legacy `starlink=0/1` but ignores it, preserving every unrelated override and
the atomic camera; serializers omit it. ORBITS stays opt-in. Page visibility,
offline, HISTORY, clock, expiry and channel-specific request deadlines retain
their existing controllers. `useOrbitalObjects` owns one physical
`orbital.worker` hub and exposes two logical channels; every worker message has
an explicit `curated` or `starlink` envelope, and catalog revision,
coalescing, cancellation, errors, and disposal remain channel-scoped. The
physical worker terminates only when no logical channel remains.

The same literal Starlink route negotiates two public representations. Missing
or legacy `Accept` receives the released 150-record schema 1; the browser's
fixed preference list requests the 512-record schema 2 and permits schema 1 as
a rollout fallback. Both are derived from one normalized GP/SATCAT population
inside one private publication envelope and one final KV write. The schema-2
sampler assigns 128 records to each of four fixed inclination bands and fills
16 RAAN by 8 common-time-phase targets per band. Independent ETags, `304`
responses, and `Vary: Accept` prevent cross-representation cache confusion.
If schema 2 is older than the 24-hour browser expiry while schema 1 is fresher,
the combined browser request receives schema 1 without a second request.

The map keeps separate persistent Starlink point, highlight, and track
sources/layers beside the curated sources. Both channels participate in one
orbital pick surface after traffic and before static context. Public Starlink
IDs use `orbital:starlink:<NORAD>`, preventing a duplicate NORAD from borrowing
curated selection, enrichment, tooltip, halo, or track state. Theme/style
rehydration reinstalls both channels idempotently and restores current data,
visibility, filters, selection, and track without reconnecting any provider.
Starlink payloads receive the dedicated flat-panel image; exact `R/B`, `DEB`,
and `UNK` records retain the existing type images.

Orbital purpose and imagery are a second, static display-only boundary. The
ten-record schema-2 manifest is compiled into the browser and matches the current
feature only when NORAD ID, object name, international designator, and exact
SATCAT type all equal the reviewed identity. Purpose labels therefore require
no request. A selected image uses one immutable same-origin path through a
session-scoped loader that omits credentials and referrer, rejects redirects,
applies a five-second deadline, streams under the exact expected byte count,
verifies final media type/length/SHA-256, and creates a Blob URL only after
complete validation. Concurrent calls share one promise; fulfilled URLs are
reused by selected details and tooltips. Tooltips receive only already
validated path-to-Blob mappings and cannot fetch. Obsolete work is aborted,
failures remain terminal for the running tab, and Blob URLs are revoked on
invalidation or teardown. Failed, mismatched, or unreviewed entries remain
unavailable and cannot change propagation, crossings, selection, provider
state, or traffic. Seven additional reviewed missions have description-only
records; ISS and Hubble retain their exact historical images. Separately
labeled Starlink service context is not exact-object enrichment or a claim
about current operation. Purpose/context precedes telemetry in selected
details. Nine records retain official `mission-purpose` context; COSMOS 1953
uses `community-metadata` with a pinned Wikidata revision and CC0 license.
The shared summary helper carries the distinction into nearby rows and hover,
not just selected details. The record cap remains 16. Context makes no network
request, adds no normalized orbital field, and never changes catalog freshness.
The N2YO reference is a normal explicit external link, not a fetch or embed.

## Captured orbital camera ownership (#508)

The original captured-only ownership contract was deployed through #510; #514
extends it with selected-only motion and Pause/Play, and #529 adds native
framing/input refinements and retained-local-area reports. The historical
[production receipt](hosting-and-deployment.md#captured-orbital-view-production-receipt-2026-10-19)
records its exact runtime separately from implementation evidence.
`orbitalView.ts` carries a readonly capture revision, ordinary navigation
request identity, copied accepted position and its actual owning snapshot.
The shared `OrbitalController.acceptedPositionForCapture` validates exact
owner/ID, digest, retrieval identity and authoritative time atomically.
App must not combine a controller position with an older React snapshot.
Curated and `orbital:starlink:<NORAD>` identities never borrow each other's
clock or generation.

`useOrbitalObjects` applies the capture pause to both existing channel
controllers. Keyed `capturePauseRevision` acknowledgements and the matching
owning snapshot/`paused-capture` state gate placement. Enter capture before
other pause-input changes; release it after those changes so simultaneous
HISTORY/hidden/layer-off transitions cannot briefly acquire or recreate work.
Late fetch/worker output remains revision-fenced. Ordinary acquisition and
prediction remain paused. Only the owning channel receives the selected
positions input during Play; `viewPosition` is separate from ordinary positions.
The hub canonicalizes public owner-specific Starlink IDs before selected-only
SGP4; an explicit no-match never expands to the whole catalog. Selected output
must match identity, digest, retrieval and requested modeled time exactly.
Pause/hidden release unnecessary selected work; Return restarts ordinary
positions/prediction through existing reconciliation. The original expiry
timer retains clock/age checks and separate 2h/12h acquisition deadlines.

`capturedOrbitalCamera.ts` attaches only while captured to the single native
map/canvas. Public coordinate/FromTo APIs and small spherical geometry compute
an orientation-only eye; production does not use private transform mutations.
Entry, style restoration and real resize use a bounded two-render handoff,
hidden until ready with one five-second deadline. This handles native Auto
transform changes without a continuing correction loop.
Unsupported geometry remains unsupported rather than clamped or projected
silently into Flat.

`orbitalViewFraming` uses the public Mercator height conversion for the native
sphere ratio. Low views keep the original oblique entrance/FOV; a high view
whose Earth diameter fits the original vertical FOV starts at nadir. Its
public vertical FOV fits Earth to 85% of the shorter canvas dimension and
is set before recomputing placement, preserving the actual eye. Invalid
dimensions or out-of-range FOV reject instead of relying on native clamping.
Only high Earth-framed views override atmosphere. Style load captures the
new base sky and reapplies the override idempotently; disposal fences even
the initial style read.

Published positions carry an optional `travelBearingDegrees`: the existing
worker projects its already-computed SGP4 velocity onto local east/north and
subtracts Earth's rotational velocity. This is Earth-relative horizontal
travel, not inertial heading or spacecraft attitude. It adds no propagation;
prediction/track-only samples skip the calculation. Near-stationary motion
has no invented direction. The camera starts at zero user offset from travel
and retains that offset as travel changes. Missing direction holds the last
accepted reference (neutral north at entry) with explicit inspector feedback.
Only successful native placement advances that reference. An unsafe initial
oblique target uses nadir without reversing the azimuth.

An active-only rAF interpolates between two validated selected positions,
with wrapped longitude, shortest-angle travel-bearing interpolation and a
one-second presentation delay. An unknown endpoint never supplies a guessed
intermediate heading. It never runs
SGP4 per frame or extrapolates. Pause freezes/reports the actual painted pose;
resume obtains current output and resets an obsolete bracket. Per-second
pose reporting avoids React updates and live announcements on every frame.
Hidden/readiness loss, disposal and Pause cancel rAF. A five-second selected
update stall Returns explicitly. Reduced-motion observation exists only
inside the attachment. A native geometry limit during motion pauses at the
last actually displayed pose/time, without silently re-aiming or Returning.

The attachment snapshots raw center/zoom/bearing/pitch/roll/elevation/padding,
eight input-handler states, original native maximum pitch/FOV/base sky and
changed canvas attributes. A temporary 80-degree native limit supports the
horizon; the signed +/-79-degree construction retains numerical headroom and
can cross nadir. Mouse-only inversion preserves touch/arrow directions.
Input tries the complete proposal, then independent axes, with at most three
native calculations and no hidden-state advance after rejection. Every exit,
including newer navigation without old-camera restoration, restores pitch,
FOV and the current base-style sky. Canvas-local input owns look-around and
Escape; fullscreen retains priority. Disposal fences
render/timer/input callbacks and restores exact prior states even when native
placement fails. A failed restoration reports through the existing map-error
surface and ends capture truthfully rather than stranding its owner.
New explicit navigation releases ownership without applying the old camera.
Explicit Return, X and canvas-owned Escape have a separate revision-fenced
App callback: the same valid owning generation can restore the originating
satellite selection before controllers resume. The transient capture-paused
handoff does not clear it. Automatic invalidity/error exits and newer
navigation use the non-restoring path; ordinary selection validity resumes
with current output.

`earthDayNight.ts` calculates an approximate solar subpoint and a bounded
512x512 Mercator alpha field locally. Solar depression drives a smooth
12-degree night-side transition, an illustration rather than a physical
twilight model. `earthDayNightStyle.ts` keeps one URL-less `earth-day-night`
native image source and one `earth-night` raster layer below symbols.
Decoded `ImageData` is supplied synchronously through public `updateImage`;
linear raster sampling avoids polygon bands, seams and a drawn terminator.
There is no image request, canvas animation or asynchronous image callback.
Existing displayed time supplies minute buckets, so Pause freezes the shade.
Theme changes recolor the retained alpha field, without recalculating the Sun.
Ordinary zoom fades opacity from 3.5 to 5; a captured orbital view retains it.
The captured aircraft eye follows the ordinary rule and so hides it: one
world-sized image is drawn on the coarse zoom-0 globe mesh, whose flat chords
sag below the sphere, so a low eye saw the night tint drop out in
straight-edged wedges as it moved and the land flickered between dark and
bright. Style replacement
rehydrates the current image/paint idempotently on the same map. No provider,
timer, physical illumination model or new camera owner is added.

App atomically retains the exact pre-capture eligible `TrafficViewport` object.
Its existing query memo therefore retains the rounded request and full display
polygon without a capture-induced update. The mounted traffic controllers
continue only for that area through ordinary cadence, hidden/offline,
Retry-After and marine deadlines; entry without an area stays paused. Viewer
look/style/resize never creates traffic coverage or a second scheduler.

Ground drawing requires the retained area, current native readiness and an
explicit low/non-Earth-framed result; unknown readiness fails closed. It reuses
the existing sources and bounded screen-space sampler, with interpolation,
clustering, trails and picking/hover disabled. High views omit ground glyphs.
`LiveStatus` scopes reports to Previous local area; `InViewPanel` retains its
mounted hook state but renders an unavailable message instead of old-area
membership. Find discovery and optional selected work remain gated. Genuine
observations keep ordinary recorder consent; viewer poses never enter it.
No elevated-peer source or worker extension shipped after that candidate's
native rendering failure.

Ordinary navigation/Home/share state and saved preferences remain unchanged.
Depth move/style callbacks cannot acquire from captured poses.
The immutable view survives hidden-controller output removal,
but invalid owning clock, hard age or generation ends it once. There is no
new scheduler, worker, provider, persistence or generic multi-object mode
framework. [Usage and recovery](orbital-tracking.md#captured-orbital-views-508)
and [measured evidence](development-and-testing.md#captured-orbital-view-508-development-acceptance)
define the supported boundaries.

## Lifecycle and failure isolation

Aircraft and marine providers have separate state, cancellation, and error
paths. A failure in one provider produces `PARTIAL` status while the other
continues to render.

- Aircraft requests never overlap. A revision-aware controller cancels obsolete
  work, rejects late old-area results, and prevents request starts more often
  than every 20 seconds. Polling pauses when the browser is offline, the
  document is hidden, or the viewport is ineligible; restoration resumes at
  the next cadence-safe or `Retry-After` boundary without reconstructing the
  controller.
- Marine REST requests are deduplicated by controller state. MQTT reconnects
  no more often than every 15 seconds after disconnection. Eligible viewport
  changes immediately refilter cached provider-wide MQTT records, reuse the live
  connection, and permit a location REST refresh no more than every five
  minutes. Hidden or ineligible states stop active REST, interval, timeout, and
  MQTT resources while retaining the provider, cache, and all timing gates;
  unmount performs final shutdown. Location and metadata REST share a
  session-lived `Retry-After` gate. A `429` without usable guidance falls back
  to the existing five-minute refresh interval; query changes and pause/resume
  cannot shorten it. Timer waits are platform-bounded and recheck the complete
  deadline before admission. REST and MQTT positions beyond the existing
  one-minute future tolerance are rejected before cache high-water comparison
  or freshness advancement, so a bad source clock cannot poison recovery.
- Provider errors remain visible until a successful request or subscription
  recovers that provider.
- Place search has its own cancellable controller and UI state. It permits one
  active request, rejects stale revisions, enforces local submit and
  rate-limit deadlines, and keeps a bounded session-only success/empty cache.
  Search failure does not change the current camera or either traffic provider.
- Aircraft metadata has its own selected-identity controller. It aborts on
  aircraft changes, vessel/empty selection, or unmount. State carries the full
  identity key plus a monotonic revision, so late A callbacks cannot render
  after A to B to A selection changes. Only complete valid assets enter one
  index cache and an eight-shard LRU; failure remains local to the detail card.
- Aircraft photos have an independent selected-identity controller. Selection
  starts one automatic attempt. Work is aborted and revision-guarded across
  A to B to A changes, close, HISTORY, and unmount. Provider, timeout,
  throttling, forbidden, invalid-response, and network failures remain local
  and never alter ADS-B selection, polling, map state, or route lookup.
- Plausible routes have an independent selected-identity controller. A new
  eligible committed aircraft identity starts one lookup; same-key position
  updates only refresh the coordinates retained for that selection.
  Cached routes render without a request. A to B changes abort obsolete work,
  and unavailable/error results never schedule a retry after cooldown.
- Bundled vessel photos derive an exact synchronous manifest result from
  entity ID, valid IMO and manifest version. Other valid IMO/MMSI identities
  reuse the shared photo-controller lifecycle, with independent provider state,
  bounded fulfilled-result cache and shared Retry-After deadline. Selection
  replacement or HISTORY entry removes obsolete imagery; failure cannot
  substitute another hull or affect any AIS provider.
- Port loading has its own lazy state and retry. Failure remains inside the
  layer control, leaves MapLibre and both traffic providers usable, and never
  creates a success-shaped empty port dataset.
- Airport loading has its own lazy state and retry with the same isolation.
  Disable or unmount aborts unfinished work; an obsolete success or failure
  cannot publish into current UI state.
- Weather loading has a separate generation, abort controller, and
  session-lived start gate. There is no startup request or recurring poller.
  Starts remain at least 60 seconds apart across station changes, refreshes,
  retries, hide/show, and `Retry-After`. Hidden, disabled, superseded, and
  unmounted work aborts; a fulfilled same-view result survives hide/show and
  theme/style changes. Weather failure does not alter map health, traffic,
  airport/port context, camera, or provider schedules.
- Orbital loading, propagation, and prediction have independent revisions.
  Layer-off, hidden, HISTORY, and unmount states terminate the worker and
  cancel unfinished reads without discarding a complete accepted snapshot or
  resetting its two-hour revalidation boundary. Resume before that boundary
  recreates only the worker. Camera, selection, style, and theme changes never
  fetch a catalog. Stale, offline, clock-invalid, expired, unavailable, and
  successful-empty states remain distinct, and no orbital failure changes
  another provider or map lifecycle.

## Freshness, motion, and history

Freshness is derived from a provider observation timestamp where available and
the receipt timestamp otherwise.

- Aircraft becomes stale after 45 seconds and expires after 120 seconds.
- Marine traffic becomes stale after 2 minutes and expires after 10 minutes.
- Weather observations become stale after 75 minutes and expire after 120
  minutes.
- Expired objects are removed from display.

The map interpolates for at most 1.5 seconds between two provider-observed
positions. It never extrapolates beyond the newest observation. Trails contain
only observed positions and render only for the selected object. Users can hide
the line or choose 5, 15, 30, or 60 minutes; the default remains 15 minutes.
The selected duration permits at most 12 points per minute for each object, and
the whole in-memory trail map is capped at 50,000 points with deterministic
oldest-first eviction. A committed coordinate, place-result, Center, or
successful Use Location navigation clears selection and resets retained trail
points so observations from the previous area are not connected to the new
view. Invalid input and failed search do not alter the existing selection or
history.

The history boundary has two stores:

- an always-on volatile session store bounded to 60 minutes, 50,000 records,
  16 MiB logical payload, and one provider/entity sample per 10 seconds;
- an explicit opt-in IndexedDB store bounded to 1, 6, or 24 hours, 100,000
  records, and 32 MiB logical payload.

Both store only versioned normalized ADSB.fi, legacy ADSB.lol, Fintraffic Digitraffic or
attributed AISStream/Open Waters observations with provider, license-decision, source-time, receipt-time,
session, and navigation-segment identity. Interpolation frames, route data,
destination/ETA, browser location, current METAR, and third-party aircraft
metadata or photos are not persisted. Bundled vessel reference photos and
their manifest are static application assets, not history records, and are
never rendered in HISTORY. Vessel metadata is visible in history only after
its own observation time, or no earlier than receipt when mixed-source
metadata has no trustworthy report time. Playback deduplicates vessel IDs
across providers and retains separate source trail segments.

IndexedDB database version 3 retains the existing record schema, stores,
consent, recording epoch and rows. It fences old version-1/2 readers whose
unknown-provider repair would delete new records. Use updated code with the
supplement disabled for rollback; older code may report a database version
error but must not be used to erase the store.

IndexedDB writes recheck opt-in authorization and a monotonic recording epoch
inside the transaction. Clear and Disable increment that epoch atomically with
deletion, so queued work cannot repopulate old observations. Every pending
batch retains the epoch under which it was enqueued. Typed cross-tab Clear
invalidations clear volatile session history and pending writes before reload;
Disable clears pending writes. Failed batches remain queued, while quota or
transaction suspension remains visible until explicit recovery.
Recording ownership is separate from asynchronous UI-status intent. Changing
retention cannot invalidate a committed Enable or Clear operation's write
admission, hide a failed operation, or clear a quota suspension. A newer
Disable, Clear, cross-tab invalidation or teardown still fences obsolete work.

Startup validation, malformed-row deletion, canonical-row repair, metadata
recount, and optional pruning share one readwrite transaction. The repair
preserves the transaction-current authorization and epoch, enforces exact
provider/kind/license tuples, strips fields outside the persistence allowlist,
and recomputes logical bytes. It cannot write an earlier metadata snapshot over
a concurrent Clear or Disable.

Playback freezes the available range on entry and has `live`,
`history-paused`, and `history-playing` states. Scrubbing pauses; playback
publishes at no more than 10 Hz and stops at the frozen endpoint. Live
acquisition continues through the existing controllers while eligible, but
offline, hidden, unmounted, and ineligible-view states still pause provider
work without resetting cadence or reconnect gates. Historical snapshots use
separate durable and session indexes so current ingestion does not rebuild a
100,000-record index. Successfully committed rows accumulate as bounded
in-memory deltas and merge into the durable index when volatile rows begin
pruning; ordinary long-running recording does not rescan the complete
IndexedDB store every minute.

## Map rendering

The default atlas's `basemapCartography.ts` adds five existing-source
land-cover classes, one land-use fill, one named/rank-qualified POI symbol
layer and close-zoom native building extrusions. Ordinary top-down views
retain urban shading, show main railways earlier, and lower the known Light
street-name zoom gates. Both new layers reuse `openmaptiles`; POI labels reuse
Noto Sans and native collision handling below the existing place labels.
Static land use and station/ferry/civic names never become traffic entities,
selectable operational objects, counts, lookups or history. Source detail
and native placement determine what is actually visible, not the allowlist
alone. Existing road/label semantics, flat footprints and the exact
default-style/custom/fallback guards remain.
Only bounded numeric source render heights with valid bases are used;
ambiguous default heights and `hide_3d` outlines remain flat. Native zoom
expressions raise buildings between 14.5 and 15.5, without another animation
loop or geometry service.

`basemapRelief.ts` owns one optional native `raster-dem` source and hillshade
layer on the same map. An App-owned session boolean starts from
`BASEMAP_DETAIL_CONFIG.reliefVisibleByDefault` (true), with the existing
RELIEF switch and Reset preferences as its only user controls. Reload/reset
restore on. Supported views may request the existing Mapzen/AWS tiles at
startup. There is no saved preference/share field, numeric lookup, `setTerrain`,
new renderer, camera correction or provider pause reason. Source zoom is capped
at 7, and water remains above shading so ocean relief cannot replace DEPTHS.

The normal style installer rehydrates both additions without touching current
traffic sources or captured-view ownership. Optional relief errors are
consumed before generic map errors, remove only their source/layer, and report
unavailable without ending an orbital view. Activation/source revisions fence
late errors after off/on or style replacement. A failed activation stays
failed through theme/style work; explicit off/on retries. Cleanup removes its
owned resources and prevents late reinstallation. The original aircraft,
marine, orbital, Home/history and raw Return mechanisms remain authoritative.

`TrafficMap` creates one MapLibre instance. Aircraft, vessels, and the selected
trail use persistent GeoJSON sources and layers whose data or visibility is
updated in place. This avoids one React component or DOM marker per traffic
object. Stable feature IDs use incremental `GeoJSONSource.updateData` diffs for
ordinary traffic movement; style replacement and forced recovery still install
complete source snapshots.

The optional port, airport, weather, and orbital sources are separate from
traffic. Port rank groups
appear progressively from zoom 5 through 10, all port rendering stops at zoom
13 because the coordinates are generalized, and neutral theme-aware styling
stays below airport and traffic layers. Large airport points start at zoom 4
and labels at zoom 5; medium points and labels start at zoom 7 and 8, with no
upper zoom cutoff. METAR circles and labels render above ports/airports and
below orbital points and traffic; stale reports include text as well as reduced
opacity. The orbital point source retains every safe current position.
MapLibre layer filters and the matching selectable-ID set apply exact
type/source-group eligibility plus stable schema-v2 `displayOrder` tiers: 192
below zoom 2, 384 from zoom 2 through below zoom 4, and every matching safe
position up to 512 from zoom 4. One safe selected object outside the tier or
exact filters is appended as a labeled selected exception only when map display
is available. Before a settled raw zoom exists, nothing is claimed as shown
and selected details state that map display is unavailable. Orbital symbols
and the selected line/highlight render above static context and below the
selected traffic trail/live traffic. The same point layer uses the exact
reviewed enrichment identity to enlarge and label only Hubble/NORAD `20580`
and ISS/NORAD `25544` when the active style exposes a usable text font.
Unreviewed or identity-mismatched objects retain the ordinary exact-SATCAT
symbol with no inferred featured label.

Picking is deterministic: exact traffic, cluster expansion, validated traffic
touch fallback, exact orbital, validated orbital touch fallback, then exact
weather, airport, and port followed by their touch fallbacks. Selecting
traffic, orbital, weather, airport, or port clears the other selection kinds;
an empty map click clears all. Orbital selection never moves the camera.
Rank-hidden orbital IDs are absent from both exact and touch selection.

App-owned cluster, port, airport, and weather text reuses a font stack already
declared by the active base style instead of MapLibre's unsupported default
stack. A glyph-free local fallback style uses browser system fonts. A
server-glyph style that declares no usable font stack fails closed by omitting
app-owned text while retaining its points, circles, and picking surfaces.

Aircraft and vessel clustering is an optional remembered display preference.
Each traffic kind keeps its own clustered GeoJSON source, count label, and
expansion behavior. Cluster features never become application entity IDs and
are excluded from touch entity fallback. `clusterMinPoints` is fixed at source
creation, while the on/off change uses MapLibre's source cluster options.
Because every `setData()` rebuilds the Supercluster index even above the
display cluster zoom, per-frame interpolation is suspended whenever clustering
is enabled; provider snapshots, filtering, freshness, selection, and request
cadence remain unchanged.

After settled pan, zoom, rotation, pitch, Home, and real resize changes, the map
unprojects a bounded sample of the full-canvas perimeter, including every
corner. Domain code normalizes antimeridian wrapping, rejects invalid or
world-spanning geometry, rounds the query center, and calculates the enclosing
radius. Floating UI panels do not alter this footprint.

If the enclosing radius exceeds 100 km or the geometry is unsafe, live traffic
and trails are removed, selection is cleared, providers pause and the interface
shows a zoom or tilt prompt. The application never clamps the query, divides
the viewport into hidden partial requests, or treats an empty successful
response as proof of coverage.

The #370 zoom-out hand-off adds one explicit display-only exception: a
**last local traffic sample**, not wider live coverage. App retains only the
last eligible footprint/zoom/navigation revision **per source** and reuses the provider's
already-held observations inside that footprint. It creates no second
observation cache or acquisition lifecycle. Context requires a lower zoom in
the same navigation, online live mode, and observations no older than two
minutes or their existing provider expiry, whichever is shorter. Initial wide
views have no sample; committed navigation clears its footprint. HISTORY
hides context without resetting observation age; returning to live may reuse
only still-recent provider observations, never historical playback records.

`map/reportDots.ts` renders a separate, unclustered GeoJSON circle layer.
`map/trafficZoomContext.ts` deterministically selects at most twelve reports
per kind, at least 64 CSS pixels apart, preferring the inspected ID. A report
must be in both its last local polygon and the current representable footprint.
There is no arbitrary zoom fade. A new observation for the last marine area
may move a dot on the existing connection; the display makes no requests,
never extrapolates and never substitutes an old area for a live query.
Style reload reinstalls the latest dots independently of live clustering.

Picking opens timestamped, read-only details in place. Samples are excluded
from live counts/search, metadata/photo requests, trails and all history inputs.
In the 100–463 km band, last-area ships coexist with normal live aircraft.
The masthead labels the sample
instead of claiming that zero ships are shown; the zoom notice retains the
paused/no-wider-coverage warning even on compact layouts. Eligible views
restore normal clustering, interpolation, count and interaction behavior.
Orbital opt-in, modeled positions, display tiers, workers, clocks and catalog
cadence do not change; no nearby orbital point is fabricated to fill a gap.

Marker silhouettes are generated by repository-owned canvas drawing code. A
pure presentation boundary derives render-only icon, movement, altitude-band,
vertical-trend, and rotation properties after live or historical
reconstruction. These values enter only the MapLibre GeoJSON projection;
provider-owned `markerIcon` values and historical observations remain
byte-compatible.

Provider normalization chooses one application-owned icon key; React and
MapLibre never parse raw ADS-B or AIS category codes. The bounded vocabulary is:

| Source field | Application silhouette |
| --- | --- |
| ADS-B A1/A2 | Light/small fixed-wing |
| ADS-B A3/A4/A6, missing, or unsupported | Generic fixed-wing |
| ADS-B A5 | Heavy fixed-wing |
| ADS-B A7 | Helicopter |
| AIS ship type 30 | Fishing |
| AIS ship type 52 | Tug |
| AIS ship types 60-64 or 69 | Passenger |
| AIS ship types 70-74 or 79 | Cargo |
| AIS ship types 80-84 or 89 | Tanker |
| Other, missing, invalid, or unsupported AIS types | Generic vessel |

The presentation boundary may replace the rendered generic vessel silhouette
with an exact type shape for normalized `Sailing vessel`, `Pleasure craft`, or
`High-speed craft`. These additional image IDs are not persisted marker keys.
Cargo, unknown, broad `other`, names, dimensions, and movement never imply a
yacht or unsupported cargo subtype.

Each supported vessel image uses a recognizable top-down boat: pointed bow,
longitudinal hull and deck/superstructure, with cargo containers, tanker tanks,
passenger decks, fishing outriggers, a tug wheelhouse, asymmetric sails,
pleasure-craft cockpit or high-speed twin hulls. The 22-44 CSS-pixel reference
scale, blue palette and physical-length normalization are unchanged.
Deterministic tests protect geometry, longitudinal size, nautical structures
and aircraft colors. Artificial pairwise-outline difference thresholds were
removed because they encouraged slabs, capsules and notches rather than
recognizable ships. Actual-scale browser review in both themes remains
mandatory; image IDs and numerical pixel differences are not visual proof.
These are category symbols, not depictions of the exact vessel. Light/Dark
changes update the same bounded maritime-blue MapLibre image IDs and preserve
the source, selection, heading, stale opacity, stopped badge, and one map
instance.

Valid AIS reference-point length drives one monotonic bounded scale: 20 m and
smaller use the 22 CSS-pixel reference floor, large hulls rise materially
toward the 44 CSS-pixel reference ceiling, and missing/invalid dimensions keep
the explicit 40 m fallback rather than inferring size from class or name. A
render-only
per-silhouette factor normalizes every outer contour to the same longitudinal
map span before applying that physical-length scale, so a tug, passenger ship,
tanker, and cargo vessel with the same reported length occupy the same
nose-to-stern distance.

The local filter taxonomy is slightly broader than the artwork vocabulary:
types 31, 32, 50-55, 58, and 59 are `tug-service`; known non-filter categories
20-24, 29, 33-37, 40-44, 49, 90-94, and 99 are `other`. Reserved subcodes such
as 65-68, 75-78, 85-88, and 95-98 remain `unknown`; they are not silently
folded into passenger, cargo, tanker, or other.

The category is never inferred from speed, altitude, name, callsign, operator,
route, location, or movement. A later provider-reported category can change the
icon key while the stable entity ID preserves selection, trail, freshness,
camera, layer, and provider state.

Vessel movement is a separate render state derived only from finite reported
speed over ground: at least one knot is moving, non-negative speed below one
knot is slow/stopped, and missing, invalid, or negative speed is unknown.
Only slow/stopped traffic receives a compact red screen-upright dot; moving and
unknown traffic add no circular badge over the silhouette. Slow and unknown
vessel silhouettes are north-up rather than implying a stationary course.
Navigation status stays independent, and contradictory speed/status reports
are shown rather than silently reconciled. Aircraft use the same one-knot
render-only motion boundary; a slow/stopped aircraft is north-up and receives
the same red dot, while unknown speed does not claim stopped or on-ground.

Exact normalized sailing and pleasure types use a dedicated visibility branch.
They render only with known length of at least 8 m and finite non-future position
age no greater than the normal marine expiry threshold. The existing
reported-speed filter applies: Any includes stopped and unknown-speed yachts;
explicit below-one-knot, moving and unknown choices remain restrictive. Normal freshness
marks reports stale after two minutes and removes them after ten. Invalid
reported speeds remain rejected. The rule uses the live clock or historical
cursor and never falls through to the ordinary length filter. Query, category,
navigation and maximum length still apply; non-yachts retain the 50 m default.
Digitraffic publishes Class A AIS only. Supplemental Class B reception still
requires actual positions plus transmitted type/dimensions and does not
promise comprehensive yacht coverage.

Aircraft retain their provider-reported silhouette category, but the
silhouette fill itself carries four sequential reported barometric-altitude
bands plus neutral unknown. Each of the four aircraft shapes therefore has
five bounded render-only color variants; there is no ordinary per-aircraft
altitude circle. Reported climb, descent, small vertical rate, or unknown state
remains available in selected details rather than obscuring the marker with a
second badge. Zero and negative finite altitudes remain in the lowest band and
never imply on-ground status.

One reusable mouse-hover popup resolves the rendered entity against the
already-loaded application model. Aircraft show flight/callsign, reported type,
reported altitude in the active unit system, and registration/ICAO24 fallback.
Vessels show name/MMSI fallback, flag state derived locally from the MMSI
allocation table, speed over ground in both km/h and knots, and the reported
AIS destination. Provider strings are inserted through `textContent`. When the photo path is
enabled, a fine pointer that remains on one live aircraft for 500 ms can start
one direct photo lookup and add the validated thumbnail, visible credit, and
exact source-page link. A stable 500 ms vessel hover may instead resolve the
already-committed exact-IMO manifest and load one same-origin image with fixed
Commons revision, author, license, and historical-reference context. Hover
never starts metadata, route, traffic-provider, polling, reconnect, Wikimedia,
Wikidata, or tracker work, and AIS destination is never described as a
complete route. Click/touch selection and the concise details panel remain the
accessible full-information path.

Marker selection always queries the exact rendered point first. A map-local
pointer tracker permits an 8 CSS-pixel box only after an exact miss from one
completed touch tap. Duplicate world copies collapse by application ID, and the
fallback selects only one unique currently eligible entity. Mouse, unknown,
drag, pinch, canceled, ambiguous, hidden, and expired cases remain exact or
empty.

MapLibre 6 ships its tile parser as a separate module worker. Vite's dependency
prebundling changes `import.meta.url`, so MapLibre cannot safely infer the
worker location. `TrafficMap.tsx` imports the worker with Vite's
`?worker&url` suffix and calls `setWorkerUrl` before map construction. Both
development and production builds must preserve this explicit worker asset or
vector tiles will remain in a loading state.

## 3D traffic models (#682)

Aircraft, vessels, curated orbital objects and Starlink are drawn as low-poly
3D models. They use one persistent MapLibre custom layer,
`traffic-models-3d`, on the existing single map. The renderer is raw WebGL2
inside MapLibre's custom-layer API: there is no Three.js, deck.gl or other
dependency, no second canvas, and no second camera. The 20
repository-original models are one validated GLB, described in
[`src/assets/models/README.md`](../src/assets/models/README.md).

**Loading and fallback**

- After map construction, `TrafficMap` dynamically imports
  `models/trafficModelRuntime`. It fetches the hashed same-origin GLB with:
  - credentials and referrer omitted;
  - a 10-second deadline;
  - an exact `200`;
  - a `model/gltf-binary` or `application/octet-stream` body;
  - a streamed 128 KiB cap.

  It then validates the asset with `trafficModelAsset.ts`. Loading adds no
  provider request, scheduler, preference or persisted state.
- The flat symbol layers stay the display until the layer can draw, and
  whenever it cannot. An import, fetch, validation or GPU failure keeps the
  flat path for the rest of the session, with no retry. `onAdd` only stores
  references; GL resources are allocated lazily in `render` and deleted in
  `onRemove`.
- `webglcontextlost` marks the layer unavailable. On restore, MapLibre rebuilds
  the pre-loss style without custom layers. The next `style.load` re-adds the
  model layer, or makes the flat symbols visible if the layer cannot be
  restored.

**Activity** (`modelActivity.ts`) is decided per group:

- Captured views always keep the flat path.
- Aircraft and vessels use models only when visible and unclustered. That
  means clustering is off, or the integer zoom is above the cluster maximum,
  matching GeoJSON clustering. At clustered zooms the whole group stays flat,
  including its cluster bubbles.
- Curated orbital objects and Starlink use models whenever their layer is
  visible.
- While aircraft or vessels are model-drawn, these flat layers are hidden:
  - the symbol;
  - its selection halo;
  - cluster circles and counts. A pitched globe view can still cluster
    distant lower-zoom tiles, so the models draw those objects individually
    instead;
  - for aircraft only, the flat country flag.
- Flat orbital icons stay installed at zero opacity while models draw them.
  Featured labels, highlights and rendered-visibility probes therefore keep
  working.
- Aircraft flags follow the model (`modelFlagAtlas.ts`). The bundled flag
  images, already loaded for the flat layers, are packed once into one
  premultiplied atlas texture. Each aircraft instance carries its flag's atlas
  slot from the same render-only `flagIcon`. After the models, an instanced
  screen-aligned pass draws a 14x11 CSS-px flag at a fixed diagonal offset from
  the projected model position, at altitude when lifted, without depth testing,
  like the flat symbol. The flag therefore stays beside an airborne aircraft
  instead of on the ground under its drop line. It adds no request, image or
  source; a flag-pass GL failure, like any model failure, returns all models
  and their flags to the flat path for the session.
- Vessel flags, stopped badges, orbital labels and highlights, trails and
  tracks stay on their existing ground-anchored layers.

**Placement and theme**

- The layer sits directly before the aircraft flag layer, above the flat
  traffic symbols.
- Every `style.load`, including theme changes, idempotently re-adds it and
  recolours it from current state. That makes no request and reconnects no
  provider.

**Instances** (`modelInstances.ts`) mirror the flat sources one to one:

- **Traffic** reuses the `trafficFeatures` output: the same position,
  heading, selection, stale opacity, zoom-context sample and marker class.
  - An aircraft with a positive reported altitude is drawn at that altitude
    above the sea-level map, with a drop line. A ground or missing altitude
    stays at the surface.
  - A vessel sits on the water and scales to a valid reported length
    (2-500 m).
- **Orbital** reuses the flat `shownIds` filter. Each object sits at its
  modeled altitude and faces the Earth-relative ground-track bearing, not
  spacecraft attitude. Selected and featured objects get drop lines. The
  featured ISS and Hubble use `orbital-iss` and `orbital-hubble`
  (`featuredOrbitalModel` in `trafficModelCatalog.ts`), chosen from the same
  exact reviewed-identity label as their map label, never by name alone.
- Body colours come from the flat-icon palettes, including aircraft altitude
  bands. Selection draws a ring in the existing selection colour.
- A model is drawn at its metric size with a model-specific minimum screen
  extent from `TRAFFIC_MODEL_CONFIG.minimumScreenSizePx`: aircraft 40 CSS px,
  vessels 34, ordinary orbital objects 28, featured orbital objects 40 and
  Starlink 30. Traffic retains its existing marker scale and vessel-class
  normalization. Thin shaded hulls need more space than outlined flat icons;
  the model floor therefore no longer derives from the flat raster size.
  The existing uniform scale and perspective adjustment preserve altitude and
  naturally larger close-up models. Selection adds only the ring, not another
  size increase. Flat fallback symbols and flag/badge sizes are unchanged.
- Long hulls get an overview stretch (`modelOverviewStretch`). For vessel
  meshes longer than `vesselOverviewMaximumLengthToBeam` (3.5) times their
  beam, k = √((L/B)/3.5). While the floor enlarges the hull, length is divided
  and beam multiplied by k, preserving painted area; height is not stretched.
  Each axis is clamped at its true size, so close-up hulls keep true
  proportions. k is a per-model-run uniform, `u_overview_stretch`, because
  reported-length scaling is uniform; aircraft, orbital and short hulls use 1.

**Projection and picking** (`modelProjection.ts`, `modelShaders.ts`)

- The shaders follow MapLibre's globe/Mercator transition. They use
  relative-to-center float32 packing, re-anchored after 100,000 px or 0.25
  world of drift. Globe projection also uses a camera-relative matrix and
  matching sphere origin: multiplying near-surface models by a full-world
  float32 matrix loses depth precision and can clip hulls behind the map.
  The CPU projection stays in double precision. A globe-only polygon offset
  of eight depth-buffer units for vessels and four for other groups, without
  a slope term, compensates for remaining
  map-surface quantization in both model depth and colour passes. It is
  disabled afterward, including failure cleanup. Depth testing, back-face
  culling, actual altitude, screen placement and picking are unchanged.
- A ray-sphere horizon test hides objects on the far side of the globe.
- Readable-size scaling interpolates the homogeneous projection scales before
  dividing by the mixed clip depth. During the zoom-11-to-12 transition, an
  offscreen object's Mercator and globe depths can have opposite signs.
  Interpolating already-divided scales can become negative and expand a
  footprint across the canvas. The shader and CPU picking mirror use the
  same mixed-depth calculation; pure Globe and Flat scaling is unchanged.
- As the camera nears an object's altitude, the lifted model fades into a
  flattened ground footprint instead of passing through the camera.
- Picking uses a CPU mirror of the shaders on the last drawn frame. A hit
  falls inside the screen-space convex hull of the validated, converted mesh
  bounds, scaled by the same per-axis overview stretch, combined with the
  model's minimum screen extent, and passes the same horizon
  test; hits are ordered nearest first, and exactly tied hits, such as the
  ISS and its co-located docked vehicles, prefer the larger projected model.
  This uses actual vertex extents rather
  than nominal dimensions, preserving asymmetric silhouettes such as the
  heeled sailing boat.
- Hover, tooltip re-checks, click, the expanded touch fallback and the
  pointer cursor take model hits first, then the flat features that are
  still visible. Selection, details and trails reuse the existing identity
  paths.

## Live trains

Trains are a fourth live traffic family with their own lifecycle, separate
from aircraft, marine and orbital work. They are on by default under
**Layers → TRAINS**, and the preference and `trains` share key travel with the
other layer preferences.

| Source | Coverage gate | Browser request |
| --- | --- | --- |
| Fintraffic / Digitraffic | Finland: Hanko-Kokkola plus Oulu-Tornio-Kolari rectangles | GraphQL `currentlyRunningTrains` with a 15-minute location lookback and `Digitraffic-User` |
| Entur | Norway: southern network, Nordland line and Ofoten line rectangles | GraphQL `vehicles(mode: RAIL)` with `maxDataAge: PT10M` and `ET-Client-Name` |
| MBTA | Greater Boston commuter rail | keyless `/vehicles?filter[route_type]=2` with sparse fields |
| MTA LIRR | Long Island Rail Road | same-origin `GET /api/trains/lirr` |
| Elron community feed | Estonia passenger network rectangle | same-origin `GET /api/trains/elron` |

`src/providers/rail/trainSources.ts` owns names, coverage rectangles, terms
and attribution. Each source has several rail-network rectangles instead of
one country box: a single Norway box would also poll Entur over Helsinki,
Stockholm and Luleå. `useTrains` polls a source only while TRAINS is on, the
page is visible, HISTORY and captured views are inactive, and the settled
safe traffic viewport intersects one of its rectangles. Requests carry no map
coordinates; each returns the source's whole regional feed and the display
is filtered locally to the viewport.

`TrainController` keeps one scheduler, generation and abort controller per
source. A source has at most one request in flight. The next starts at the
later of `lastStartedAt + source cadence` (15 s; Elron 60 s) and any `Retry-After` or `429` back-off
boundary (doubling to at most five minutes), so camera moves cannot add
requests. Pausing aborts only the in-flight request; resuming keeps the
cadence and back-off boundaries. Late responses from an aborted generation
are discarded. A failing source keeps earlier positions until they expire and
does not affect the other train sources or any other traffic family.

Providers normalize payloads into application-owned `TrainPosition` records
with a stable `source:id`, category (`long-distance`, `commuter`, `passenger`,
`freight` or `other`), bounded text, reported speed and observation time.
Bodies are capped at 512 KiB and 1,000 trains; future timestamps beyond one
minute are rejected. Fintraffic's measured GraphQL responses take 4-14 s, so
it has a 14 s deadline below the 15 s cadence; the other sources use 8 s.
Course is the reported bearing when present, otherwise a course derived from
two observed positions at least 30 m apart within three minutes. Positions
older than two minutes are stale and dimmed; after ten minutes they are
removed. Trains have no trails, interpolation, history, Saved identities,
metadata, photos or share links.

LIRR and Elron share the bounded `worker/gtfsTrainProxy.ts` transport, not a
network lifecycle or cache key. Each fixed route supplies its own decoder:
LIRR keeps the GTFS-Realtime decoder with 15 s reuse, and only complete-feed
headers are accepted, so differential feeds cannot masquerade as complete
snapshots. Elron uses `worker/elronMapFeed.ts` on the JSON behind Elron's
public train map with 60 s reuse and a JSON-only Content-Type allowlist. Its
stable identity is service date plus train number; Tallinn wall-clock
position and schedule times become UTC in the Worker only after a full
calendar round-trip and a unique Tallinn local-time mapping. Invalid
observations drop the train row; unusable optional schedule times are omitted.
Spring-forward gaps and ambiguous fall-back times fail closed because the
feed supplies no disambiguator. TrackStan loads no schedule and collects no
rider GPS.

The map uses one persistent `traffic-trains` GeoJSON source with flat
markers, labels and a selection ring. From zoom 9 a train with a finite
course is drawn by the shared 3D model layer. A fleet trainset is chosen only
from source-reported fields: Elron draws `train-flirt`; Fintraffic train type
`S` draws `train-pendolino` and `IC`/`PYO` draw `train-intercity`; MBTA draws
`train-us-push-pull`; LIRR car numbers 400-423, 500-522 and 5001-5017 draw
`train-us-push-pull` and 7001-7836 and 9001-9202 draw `train-us-emu`.
Trainsets use original, logo-free operator liveries per theme. Freight
draws `train-freight`, and every other train draws the generic `train`
model. A train without a course stays a flat dot. Theme
changes reinstall the source and layers from current data without a new
request. **In view** lists up to 20 trains in the view, and selected details
show reported identity, train number, route, origin and destination,
scheduled departure and arrival formatted in the source's time zone, delay,
last stop, category, speed, course origin, observation and receipt times,
coordinates and the source's attribution. Absent fields are omitted, never
inferred. LIRR details
disclose when the feed lags by more than one minute.

Train overview models have a 48 px pre-aspect screen floor and maximum 3:1
length-to-width ratio while enlarged, yielding at least 27x9 px with the
bundled meshes in a flat overview. At close zoom they converge to the original
geometry. Labels start at zoom 9 with 12 px text and a contrast halo; flat
fallback dots have a 2 px contrasting stroke. Other model classes, train
positions, observation opacity and course eligibility are unchanged.

Train credits are not attached to the `traffic-trains` source: MapLibre would
then show every long credit whenever the layer is visible, including
where no feed applies. `App` derives the credited feeds with
`activeTrainSources` from the same settled viewport that gates polling, and
`TrafficMap` hands one `Trains: ...` item, in canonical source order, to the
native credits control through `InitiallyCompactAttributionControl`. The item
is empty when TRAINS is off, in HISTORY or a captured view, and where no feed
overlaps the view. Selected-train details and **Settings → Data credits**
remain unchanged. In the mobile shell and in a narrow workspace the expanded
credits box is also capped at 40% of the visual viewport and scrolls when it
overflows; the mobile shell sets its text at 0.72rem.

## Performance choices

- MQTT is dynamically imported so it is a separate production chunk.
- Marine messages are merged continuously but React receives snapshots at most
  once per second.
- MapLibre sources update without rebuilding the map.
- The 10 persisted silhouettes, 3 exact render-only vessel shapes, and 20
  aircraft altitude-color variants are generated once per resolved theme and
  reused; style rehydration updates the same bounded 33 image IDs.
- Motion animation samples normalized state rather than adding provider points
  on every frame.
- 3D models are instanced draws from one custom layer. Each traffic source
  render also repacks that group's model instances, so models follow the same
  motion cadence as the flat GeoJSON update. With 405 aircraft and 306 ships
  at DPR 2, `setTraffic` measured 0.4 ms and layer render CPU 0.2 ms at p95
  per frame.
- Session and durable history have independent time, count, and logical-byte
  bounds.
- Network work pauses while offline, hidden, or viewport-ineligible, without
  resetting session timing or cache state.
- Aircraft metadata has zero startup requests and lazy prefix loading. Static
  assets use immutable deployment caching, while application memory retains
  only one index and eight validated shards.
- Port context has zero startup requests, one bounded lazy static load, and a
  fulfilled-only session cache. Local vessel search/filter changes perform no
  network work and do not rebuild the map.
- Airport context has zero startup requests, one bounded lazy static load, and
  a fulfilled-only session cache. Local aircraft search changes perform no
  network work and do not rebuild the map.
- METAR has zero startup requests and no periodic poller. A maximum 50-station
  request is bounded to 256 KiB and starts no more frequently than once per
  minute per session. Theme changes, style rehydration, clustering, and
  hide/show of a fulfilled same-view result do not refetch.
- ORBITS has zero startup requests. The strict catalog is loaded on explicit
  enable, while SGP4 position/crossing work runs in a dedicated module worker.
  Current points update at most once per second; crossing work is bounded to
  256 objects, a 90-minute horizon, 30-second samples, and 20 detailed
  results. Stable feature IDs update persistent sources without rebuilding the
  map. The worker chunk is about 28 kB in the current production build.

## Deployment boundary

Cloudflare Workers with Static Assets is the selected one-unit production
boundary. The selected aircraft recovery path keeps it as the public boundary
and gives only the aircraft proxy one private outbound dependency:

1. `dist/` is served as Static Assets;
2. fingerprinted `/assets/*`, versioned `/aircraft-metadata/*`, versioned
   `/ports/*`, versioned `/airports/*`, versioned `/orbital-data/*`, and
   versioned `/orbital-enrichment/*` responses use immutable browser caching;
3. Worker code runs first only for `/api` and `/api/*`;
4. the only forwarded browser routes are the fixed aircraft point route and
   canonical `GET /api/weather/metar?ids=...`; the fixed
   `GET /api/orbits/catalog` route reads only KV or an exact-release bootstrap,
   defaults to the newest valid schema-1 candidate for predecessor clients,
   returns schema 2 only for the fixed vendor `Accept` media type, varies caches
   by `Accept`, and never performs an upstream request; the literal
   `GET /api/orbits/starlink` route likewise reads only its complete KV or
   immutable exact-release samples, defaults to schema 1, negotiates schema 2,
   and varies by `Accept`;
5. a protected two-hour Cron, independent of browser requests, may fetch only
   after the existing named SQLite Durable Object atomically admits the start;
   it then performs the ten fixed, strictly sequential GP/SATCAT requests for
   `visual`, `stations`, `weather`, `gnss`, and `science`, validates one union
   plus the pre-substitution schema-1 `visual` snapshot, persists the provider
   outcome, and publishes both public representations in one non-public
   versioned bundle to `orbital:catalog:v2:curated-v1` with one final write;
   after curated work, a separate 12-hour SQLite row may admit one complete
   fixed Starlink GP/SATCAT pair; one normalization creates the exact released
   schema-1 systematic member and the schema-2 shell-balanced member, then one
   final write publishes the aligned bundle to
   `orbital:catalog:v2:starlink-shell-balanced-v1`;
6. after private-relay activation, the aircraft route may use only its
   configured fixed transport and never fail over within a request;
7. OpenFreeMap, Photon, and Digitraffic HTTPS/WSS remain direct browser
   connections;
8. map, search, aircraft, marine, optional-port, optional-airport, weather, and
   orbital attribution remains visible when the corresponding data is shown.

The production proxy accepts canonical finite latitude/longitude values and
integer radii from 1 through 250 NM. It rejects query strings, other methods,
other paths, redirects, responses over 4 MiB, and work exceeding the ten-second
total deadline. The private relay constructs a fixed ADSB.fi destination, forwards only a
JSON accept header and stable public project User-Agent, preserves upstream
status/body/content type/`Retry-After`, and sets no-store behavior in both
directions.

In private-relay mode, the Worker keeps that public validation contract but
replaces only the upstream transport. The VPC Service is fixed to HTTP
`127.0.0.1:8788` through one named Tunnel. The relay repeats canonical
validation, authenticates the Worker, enforces one in-flight request and one
upstream start per 2 seconds across all clients, and persists only bounded
backoff state. It has no public hostname, cache, queue, provider fallback, or
coordinate-bearing application log. A browser retries a marked relay
admission `503` once after its `Retry-After` without spending its 20-second
cadence, so concurrent viewers share starts instead of phase-locking (#740).
See [OCI Aircraft Relay](oci-aircraft-relay.md).

The coordinator table, class, binding, namespace, and fixed object name do not
change for catalog schema 2. Its schema-1 cadence state therefore preserves
`lastStartedAt`, in-progress admission, `Retry-After`/`nextAllowedAt`, terminal
block, and the two-hour gate across rollout. The prior
`orbital:catalog:v1` value and both schema-1 bootstrap generations remain for
rollback and as read-only predecessor candidates. The bundle version is
internal and independent from public catalog and coordinator-state schemas; a
failed final KV write exposes neither newly derived representation.

No application database, general backend, shared live traffic cache, preview
deployment, or server-side marine relay is added. The only provider scheduler
is the fixed CelesTrak catalog Cron plus its single named
SQLite coordinator; it accepts no browser input, stores no user data, and
cannot fetch another provider/group/path. Worker
observability is disabled because ordinary request URLs can contain rounded
camera coordinates or visible station IDs. Cloudflare and upstream network
intermediaries still process ordinary request metadata.

Orbital production activation, exact-origin browser acceptance,
namespace-preserving pre-orbital rollback, Cron removal, and exact restoration
are complete. The layer remains a default-off user preference and a protected
deployment flag, not an always-visible map surface. See
[Hosting and Deployment](hosting-and-deployment.md) for release, version, and
workflow evidence.

The #275 Starlink milestone's byte-exact rollback target was source
`bba0bf4f7a69939e3c07fbeb24470fa959f6f20a`, recorded Cloudflare version
`146e74df-c960-4a41-bc0c-6d5b9fa0d660`. Protected run `37129586003` proved
that target and run `37129687283` restored source `d565b562...` / version
`e9e473d1-fac5-4594-b62b-7ba68573efeb`. Both fresh Starlink representations
retained byte-identical bodies and the `2026-10-03T14:17:23.055Z` publication.
Neither operation mutated the retained KV/coordinator namespaces, OCI relay source,
Tunnel, or VPC Service.

The subsequent #282 UI release's real predecessor is `d565b562...` /
`e9e473d1-fac5-4594-b62b-7ba68573efeb`, not a later documentation-only commit.
Its backend/provider contracts and protected rollback mechanism are unchanged.

## Captured aircraft view (#625)

The aircraft view reuses `createCapturedOrbitalCamera`'s fixed-eye lifecycle
through `createCapturedAircraftCamera`, a closed `kind: 'aircraft'` branch with
no policy framework. `src/domain/aircraftView.ts` owns eligibility, mapping an
observation to an eye, and interpolation between two observed positions only.
The App keeps a separate `capturedAircraftView` state beside the orbital one;
the two are mutually exclusive. Shared exits, such as navigation, HISTORY,
projection, layer-off, map error and unmount, end either view. The App resolves
the exact `aircraft:<hex>` from the frozen pre-capture `aircraftResult` and
Returns at the ordinary 120-second expiry measured from `observedAt`.

Before selection is cleared, capture retains an immutable canonical identity-only
Saved seed from `createSavedTrafficObject`. The captured header passes the ordinary
`SavedObjectControl` to `DetailsPanel`; the existing Saved owner handles membership,
limits, persistence and visible feedback. The action uses the current save time,
not capture time. Preparation, pause, interpolation and hold cannot change the
captured identity or disable Save/Remove. No coordinates, camera, playback,
observation snapshot or captured Share are added to Saved.

During the view, TrafficMap sets `projectionOverrideRef` to
`MAP_PROJECTION_CONFIG.capturedAircraftProjection`, or to `capturedLowEyeProjection`
(flat Mercator) once the camera has latched flat. The camera latches flat when the
capped globe solve (`maximumDrawableGlobeZoom`) fails but the uncapped one is drawable:
at entry, when a descent crosses the limit mid-ride (the position is kept and no pause
notice shows), or when a resize or style reload makes the current look undrawable on the
globe. It never switches back before Return. `aircraftEyeNeedsFlat` is the pure
predicate, and the projection `enter(flat)` callback is re-run on resize and style reload.
The ref is read by `installCurrentStyle` and the
style transform, and the projection-preference effect skips while it is set. Ride
buildings stay full-height whenever the ref is set, whichever projection it holds.
Exit order is fixed: clear the override and reapply the preference, restore
native `maxPitch` and the FOV, then jump to the previous camera. All glyphs are
hidden at render time. Aircraft, marine and orbital controllers keep their
queries and connections, so the view adds no new pause reason, query or
request.

## Navigation and viewport boundaries

The application keeps session Home, explicit view targets, and the current
camera distinct while making the settled visible canvas the traffic contract:

```text
configured / allowed auto location -> session Home + initial view
session Home ------------------------------ Center ----------+
explicit Use Location -----------> session Home + view ------+
coordinate / Photon result -------------------------------> view request
                                                              |
                                                     MapLibre framing
                                                              |
settled pan / zoom / rotate / pitch / resize
                                                              |
                         full-canvas footprint
                                   |
                    +--------------+--------------+
                    |                             |
          <= 100 km eligible              invalid / too wide
                    |                             |
       enclosing-circle provider query       providers paused
                    |                       live traffic hidden
          exact-polygon display filter       zoom/tilt prompt
```

During zoom-out only, the separately labelled bounded last-local sample may
remain as described above. It does not change either query branch.

          The same settled map event derives a second, independent orbital footprint.
          A safely unwrapped local polygon drives only 90-minute crossing prediction. A
          raw span of at least 359.5 degrees is whole-world only when the sampled canvas
          also covers both Mercator latitude limits; it then lists all valid current
          subpoints without a crossing rank. Partial spans at least 180 degrees and
          invalid polygons suppress crossing prediction while retaining valid current
          points. This classification cannot authorize or resize an aircraft/marine
          query.

`TrafficMap` mounts before any provider query and reports a viewport only after
MapLibre has usable geometry. `App` owns the latest assessment, session Home,
current target label, and monotonic view request. Provider data never moves or
fits the camera.

Explicit coordinate submission, place-result selection, Center, Use Location,
and trusted manual map interaction advance a navigation-intent revision. An
older asynchronous geolocation callback may still update session Home, but it
cannot steal the camera after a newer explicit intent. A successful explicit
Use Location may move the view only while it remains the latest intent.
Coordinate and place navigation never mutate Home.

Reset north claims the existing explicit camera intent but does not call
`commitNavigation` or advance the navigation/coverage `viewRequest.id`.
Its one consumed orientation revision carries the current view-request ID;
a newer navigation fences it. The existing MapLibre instance calls public
`resetNorth`, with no rounded center/zoom/pitch reconstruction and no
`resetNorthPitch`. Pending cluster expansion and journey framing are fenced,
while selection remains subject only to ordinary viewport validity.
HISTORY, captured snapshots, immutable Return cameras, labels and saved state
are retained. Existing moveend/settle reporting publishes the changed
footprint; style/resize cannot replay the command. No additional camera or
provider scheduler is created.

Programmatic view requests retain their target label. Trusted canvas wheel,
double-click, supported map-keyboard input, or pointer movement beyond the
drag threshold changes the visible label to `Custom view`. Simple marker clicks
do not. Manual movement while the initial style is pending cancels framing for
that view request; a later explicit request may still frame when ready.
Unmodified and Shift-modified map movement keys retain their existing behavior.
Alt/Ctrl/Meta combinations, composition and already-consumed keys do not claim
manual camera intent or cancel pending navigation. Browser zoom remains with
the browser, and a real canvas resize still reports the changed viewport.
All navigation reuses the same MapLibre instance and settled viewport pipeline;
it does not add another traffic scheduler or reconnect marine MQTT.

The aircraft hook creates one revision-aware polling controller after the first
eligible query and retains it for the session. The marine hook does the same
with its provider. Query changes replace the latest desired request or refilter
the cache without creating another scheduler. Page visibility and viewport
eligibility compose as pause reasons. Layer visibility remains display-only.

## Local map tools and temporary input ownership

`localMapGeometry` reuses the existing full-canvas assessment for explicit
Flat/actual Mercator, level and eligible local views. The native passive
scale and two-point ruler share that conservative support predicate without
resizing the traffic footprint or adding provider/camera scheduling.

App owns the ruler's ephemeral zero/one/two endpoints, phase and monotonic
revision. Its synchronous ref advances with the pure reducer before React
effects, so pending callbacks see an exit or new session immediately.
`localRulerInteraction` checks actual public map geometry again at placement,
unprojects pixels rather than assuming `getCenter()`, and checks the real
visual-viewport center clearance. Movement, resize, style and projection reuse
native events; no polling or additional resize observer is introduced.

`localRulerStyle` installs one persistent GeoJSON source and three glyph-free
line/halo/endpoint layers through the incumbent style path. Spherical distance
and bounded arc sampling use existing geodesy, with whole-arc rejection,
Mercator validation, antimeridian splitting and a total 128-coordinate cap.
The 200 km pair limit is derived from the existing local-view diameter.
The source never enters selectable traffic/context layer lists.

Placement runs before every ordinary picking path. Existing pointer tracking
distinguishes a real primary tap from drag/pinch, including final release
displacement and the originating ruler revision. Corresponding click events
remain suppressed across exit; a fresh normal pointer-down restores picking.
Both pending cluster success/error callbacks and photo dwell require their
captured ruler revision and a nonplacing phase, alongside existing identity,
source, style and navigation generations. Double-click zoom is suspended
temporarily and restores its exact prior enabled/disabled state on exit or
disposal; its manual-camera-intent handler also yields while placing.

The temporary strip uses existing task suspension/resumption, not a new
workspace task or permanent dock slot. Inspector compaction keeps its same
mounted hidden/inert body. Resume checks current task/focus ownership and
rejects disconnected, disabled, hidden, inert or clipped old origins. Another
task/full inspector wins over restoration; native fullscreen owns Escape
before ruler cancellation. Navigation/HISTORY/map failure clear the state,
while theme rehydration restores current geometry without refetching.
Unmount removes listeners and fences late commands before removing the map.

## Saved object ownership and storage

Saved is an explicit device-local recall layer, not a tracking subsystem. The
normal selected-details action projects only a canonical application identity,
a bounded save-time label/corroboration hint and the save time into
`livetrafficstan.saved.v1`. The list has a 50-entry total limit and a 20-entry
limit for each moving-object class. Capacity rejects additions visibly; it
never evicts user-authored entries.

The five classes deliberately do not share one availability claim:

- aircraft resolve by exact lowercase ICAO24 against current accepted traffic;
- ships resolve by exact ordinary MMSI before display filters;
- satellites resolve by canonical NORAD ID across accepted curated and
  Starlink catalogs, with modeled/catalog state rather than observation;
- airports resolve by the OurAirports numeric source ID;
- ports resolve by the Natural Earth `ne_id`.

Registration, valid reported IMO, international designator, static ident and
source output version are corroboration only. A changed value produces a
visible identity/catalog conflict and never silently rebinds the Saved entry.
Callsign, vessel name, IATA/ICAO text, port name and coordinates are not
primary keys.

Opening, filtering or rendering Saved is a pure projection over current
application-owned traffic, already loaded static catalogs, already accepted
orbital snapshots and existing opt-in local history. It creates no provider,
fetch, MQTT, worker, timer, camera, layer, catalog-load, enrichment, photo,
route or sharing work. Explicit row actions reuse the existing Find, Locate,
catalog demand and navigation owners. HISTORY may report a matching playback
observation, but Saved does not enable recording or copy an observation.

The storage parser accepts only known version-1 keys, bounded text without
control/bidi formatting, canonical identifiers, finite timestamps and bounded
logical bytes. Unsupported future schemas and malformed documents remain
untouched and blocked. Partially invalid current documents expose only valid
rows read-only until the user explicitly clears Saved.

Every explicit mutation reads the latest document, advances a revision and
verifies the exact synchronous write. BroadcastChannel and `storage` events
are invalidation hints. Clear advances a clear epoch, so an older in-memory
Undo cannot restore an entry after Clear. Reset preferences, Clear history and
Clear Saved remain separate operations.

Saved contains no coordinates, trails, provider payloads, orbital elements,
modeled tracks, Home, camera, photos, search results or private-history rows.
It is visible to anyone using the same browser profile, is not included in
view/object links or analytics, and has no sync, export, import, alerts,
notifications, account or service-worker refresh.

Saved activity is a separate tab-session projection, not another stored
document. A pure reducer observes exact Saved identities against accepted
traffic revisions, existing orbital resolution and compatible prediction
results. It silently baselines startup, Saved additions, viewport generations,
HISTORY transitions and suspended lifecycles. Later exact current-data
reception, identity conflicts and newly qualifying modeled crossings may append
one of at most 20 in-memory records. Read state and deduplication trackers reset
on reload and are not synchronized across tabs.

The activity hook owns no provider, fetch, MQTT subscription, catalog demand,
worker message, timer, camera, filter, selection or history operation.
Aircraft/ship disappearance and freshness/provider failures remain inline
status because viewport-scoped partial acquisition cannot establish physical
absence. Satellite crossings exist only while the ordinary orbital controller
already has a valid compatible prediction; activity cannot preserve or revive
that lifecycle.

## Portable preferences, explicit sharing, and units

`livetrafficstan.preferences.v1` is the one complete allowlisted preference
schema. It stores theme, projection, presentation units, layer flags, structured vessel
filters without free text, and selected-trail visibility/duration. It excludes
camera, browser Home/location, searches, selections, ruler endpoints/results, provider state,
observations, history settings/data, and playback.

Startup resolves each supported field from a valid explicit `#v=1&...`
fragment, then saved preferences, then defaults. A fragment camera is atomic,
rounded to three decimals, initializes MapLibre directly, schedules the same
settled viewport assessment as a normal fit, and synchronously fences off
automatic geolocation. Camera reporting is independent of viewport-assessment
deduplication so even repeated ineligible views can be shared accurately.
Opening a link never writes its overrides automatically.
Shared theme is additionally kept outside saved preferences, so even later
unrelated preference writes cannot persist it. New Share view links serialize
the resolved Light/Dark mode rather than Auto; old Auto fragments remain valid.
Explicit theme selection or Reset dismisses the visit override.

Domain, filter, provider, viewport, and history values remain metric.
`metric | aviation-nautical` changes formatting only: altitude, speed, vertical
speed, METAR wind, and numeric/qualified visibility. Vessel dimensions and
length filters remain metres. AWC wind and visibility are normalized at the
provider boundary; bounded source visibility tokens are retained so aviation
qualifiers round-trip without invention.

Reset removes only unified preferences, the legacy theme compatibility key,
and the current share fragment. It does not move the camera/Home or alter
private-history consent, epochs, settings, or IndexedDB. Existing selection
invalidation still applies when reset defaults hide or filter the selected
object.

## Exact-object link ownership and storage

`objectShare.ts` defines a versioned public context separate from traffic,
orbital positions and history. It validates exact identities, corroboration,
source/type/provenance, bounded text/bytes and rounded coordinates. Observation
and modeled instants may contain fractional milliseconds from the existing
monotonic orbital clock; preserve those real instants rather than inventing
integer times. Server receipt/admission clocks remain independently validated.

The sender control is keyed by complete identity/corroboration and, for an
orbital selection, snapshot. Capture happens on explicit activation, not in
render. One bounded request and a monotonic cached-link deadline own Copy.
Unmount/identity changes abort the consumer; obsolete A-to-B-to-A results
cannot publish feedback or copy a URL into a new selected lifetime.
Capture includes the effective `light | dark` theme. A theme change aborts
pending work and clears cached Copy/feedback without resetting the creation
cooldown; receipts must retain the captured theme. Incoming themes use the
same visit-only owner as Share view, fenced by newer explicit theme/reset
choices. Legacy records without a theme use recipient preferences. Short-link
theme is known only after the existing single asynchronous resolution.
The same control supplies the accessible header arrow beside Close; feedback
is portaled into the existing body scroller. Its identity-keyed request/Copy
owner is not remounted or duplicated. Header activation reveals that body
and resets its scroll to show feedback; focus containment includes the portal.

`main.tsx` detects an object fragment once, before React StrictMode and the
analytics bootstrap, removes it with `replaceState`, and passes one
`ObjectShareStartup` transaction into App. No intent adds no feature-owned
request/timer. Mixed object/legacy-camera fragments are rejected rather than
merging arbitrary sender preferences into the recipient. Both link types
preserve their existing camera startup ownership.

Valid startup reserves camera ownership before asynchronous geolocation.
Receipt consumption makes at most one ordinary `commitNavigation`, with
per-kind radius carried in the existing ref-backed map command. The
object-specific fit reuses `journeyFitPadding` to keep the shared point out
from behind the inspector. It does not change ordinary Home/Share view fits,
map-construction dependencies, canvas size or provider coverage. A missing
fitting area reports a local notice, not a successful framing claim.

Dated context and a finite pending exact-selection ref are separate. Only
qualified current recipient entities, visible in the accepted view, may
consume the latter and establish an ordinary selection. It never creates a
marker/entity/count/trail/history row from a snapshot. A validated incoming
orbital receipt can enable ORBITS through a session-only effective-layer
override. Stored layers remain separate; a manual orbital choice during
resolution wins, and ordinary startup adds no activation or request.
The matching effect waits until its exact receipt is committed to displayed
context: an older render's filter signature cannot consume a newly assigned
ref before the layer/receipt state is applied. It still enforces current owner,
snapshot/clock validity, corroboration, filters and accepted view. A safe
geographic footprint uses the existing containment test; invalid globe
geometry requires exact-ID native rendered-point visibility, not guessed
whole-world counts.

Version 1 optionally accepts `view: "from-here"` for orbital context only.
The ready captured inspector reuses the same keyed Share control and body
feedback; modeled ticks do not create new links. Placement/style/resize
temporarily disables that same owner rather than unmounting it and losing its
created link. No pose, attitude, look
offset, playback or element data is serialized. The parser and creation
receipt identity both preserve this discriminator; other kinds or arbitrary
camera fields cannot use it.

For that explicit viewer intent, the existing pending effect first confirms
exact owner/id/designator and the authoritative current snapshot/clock through
`acceptedPositionForCapture`. It then consumes the intent once and calls the
existing explicit-ID capture operation. Ordinary viewport/display-filter
checks remain on the ordinary-selection branch, not on this current-eye
branch: the satellite can have moved far from the stored dated point.
Existing session-only ORBITS activation, finite deadlines, manual-intent
fences, controller acknowledgements, camera attachment, expiry and Return
remain the owners. An unsupported pose retains truthful shared context.

Layer/filter setters clear pending intent synchronously. Explicit orbital
re-enable for the retained shared receipt alone creates one bounded attempt,
without another resolve/navigation. Its deadline is the earlier of 30 seconds
and the original monotonic link deadline, anchored before transport; passive
updates cannot renew either. Manual movement/navigation/selection, HISTORY,
capture, cancellation and monotonic expiry fence late work. No repeating
selection/camera effect or outside lookup is introduced.

`worker/objectShares.ts` owns literal same-origin POST create/resolve routes.
It validates method, origin/fetch-site, media type, body/schema, byte bounds
and deadlines; replies are no-store/no-referrer/noindex. Nine random bytes
make a 12-character token, with bounded unique-key collision retries. Exact
one-component root token GET/HEAD redirects uncached to `/#object=<token>`
without a database read. Query-bearing token paths fail; unrelated routing
and `assets.run_worker_first` remain unchanged.

One D1 database has `object_shares` (token/expiry-indexed public context),
`object_share_days` (global atomic UTC-day admission) and
`object_share_statistics` (daily kind/identifier counts). Shared production
SQL and transactional batches couple admission, insert/valid resolution and
counters; no read-then-write cap race is allowed. Server expiry determines
validity independently of deletion. D1 work already admitted may commit
after HTTP cancellation; counters describe committed/admitted work.

Scheduled cleanup is independent of orbital acquisition and continues with
a retained D1 binding even when sharing is disabled. The ordinary orbital
Cron is reused; with orbital acquisition off, prepared configuration adds
one hourly cleanup Cron. No per-token actor, new provider, browser poller,
database client dependency or general migration framework is added.
See [operations, measured-budget gate and rollback](hosting-and-deployment.md#exact-object-sharing-operations).

## Smooth globe and safe footprints

`mapProjection.ts` translates the independent `auto | flat` preference to
native globe or Mercator on the existing MapLibre instance. Automatic globe
uses the installed engine's zoom 11-12 interpolation, not a second renderer,
threshold toggle, listener, or animation loop. Settings, preference reset and
explicit share state use the same validated field; no location is persisted.

Both traffic and orbital assessment use the same 32-point full-canvas sample.
On globe, public `getBounds()` rejects an included pole and public
`unproject`/`project` round trips check a one-pixel outward guard. Finite
coordinates alone are insufficient: globe unprojection can snap sky to the
limb. The guard's 0.01 px tolerance never expands the actual display polygon.
An unsafe surface fails closed before radius or whole-world classification.
Flat whole-world orbital behavior and the exact source-specific traffic
contracts remain.

Unsafe geometry pauses aircraft/marine through their existing independent
controllers and cadence. Orbital current positions, valid selection and tracks
remain separate from crossing geometry: the globe may display modeled points
while map/crossing counts are unavailable. Projection, camera and theme do not
refetch the catalog or reset its clock/expiry/worker boundaries. Native globe
clipping handles back-side symbols, highlights and tracks; actual point/touch
queries and rendered pixels, not broad line/circle query lists, establish
rendering and picking behavior.

Initial, external, fallback and replacement styles use one generation-fenced
loader. `transformStyle` installs the chosen projection before native camera
migration. If public `getStyle()` is undefined, the unready previous style is
discarded before replacement: otherwise MapLibre can wait for that abandoned
load before applying `transformStyle`. Rehydration then restores current
sources, images, layers, visibility and selection. A shared initial camera is
replayed after projection installation only while its original view request
and interaction generation still own the camera. This preserves negative
polar globe zoom without letting late initialization steal newer navigation.

## Theme lifecycle

Application colors are CSS custom properties selected by a validated
`auto | light | dark` field in `livetrafficstan.preferences.v1`.
Missing, invalid, or unavailable storage preserves the prior deterministic
Light default. Auto resolves `prefers-color-scheme: dark` before first paint
and subscribes to system changes; explicit Light/Dark overrides do not.
The map receives only the resolved Light or Dark theme and corresponding
configured OpenFreeMap style.

The legacy `livetrafficstan.theme` key is read only when the unified key is
absent and is mirrored for rollback compatibility. Pre-paint and React apply
the same fragment/unified/legacy/default precedence.

Theme changes call `map.setStyle` on the existing instance. An idempotent
installer runs after `style.load` to restore repository-owned images, GeoJSON
sources, layers, current data, clustering options, visibility, selected trail,
and any loaded port, airport, weather, or orbital source/selection/track.
Interaction listeners remain registered once, and a style revision prevents a
late obsolete load from winning. Provider hooks, React selection/history, and
camera state do not restart.

The same installer applies `basemapCartography.ts` to the resolved default
OpenFreeMap style before restoring the traffic overlays. It changes existing
background, water, vegetation, urban/building, road, boundary, and label paint;
the existing wood layer becomes available at zoom 5 rather than 10. Removing
the Dark style's wood sprite pattern lets its forest color render consistently.
The richer land-cover fills and bounded building extrusions reuse that same
vector source; enabled RELIEF, now on by default, adds the DEM source. Existing
provider geometry/filters, label content/font/placement, road widths, boundary
dash patterns and attribution remain intact. The new detail layers use their
own class/height validity guards without changing traffic or camera behavior.
For the default Light URL, `transformStyle` installs `LIGHT_MAP_SKY` before
all `style.load` consumers, including captured-camera atmosphere ownership.
The map container uses the same pale-blue sky color where globe atmosphere
becomes transparent. Style replacement resets this background for Dark,
custom and fallback styles; captured Return restores the current base sky.

The treatment is gated by the exact resolved default URL for each theme.
Custom styles, opposite-theme overrides and the fallback are not recolored;
their separately selected projection still applies. Every external style
replacement reapplies the palette through the
existing generation-fenced installation; it does not create a second style
loader or provider lifecycle. If both themes share one stock URL, leaving that
URL's atlas-owning theme reloads the original style through the same loader.
The same-URL reset uses `diff: false` so `style.load` reliably restores overlays;
otherwise application paint could leak into the deliberately custom override.
It keeps the map, camera, selection, and provider controllers. The palette
itself adds no terrain, building heights, projection change, or automatic tilt.

## Application-shell and offline lifecycle

The service worker is build output, not hand-maintained source. After Vite emits
the exact hashed application, workers, and lazy modules,
`scripts/generate-service-worker.mjs` scans `dist`, computes a content version,
including the worker policy source so worker-only changes receive a new cache
identity, enforces compressed entry/semantic-chunk budgets plus a 4 MiB
uncompressed shell budget, and writes stable `/sw.js`.

Startup boundaries are semantic rather than manual vendor chunks. Vessel flag
identity remains synchronous, while the 226 raster pixels and decode work load
only after visible traffic needs a supported flag. Cached pixels are reinstalled
after `map.setStyle` without recreating the map or provider controllers.
The 3D traffic-model runtime and its GLB load after map construction without
blocking first render; flat symbols stay authoritative until they are ready.
Orbital controls/details and airport details/boards load on first UI demand;
orbital data/controller/worker ownership, airport selection/provider ownership,
history runtime, and the single MapLibre instance remain eager in their existing
owners. A failed optional UI module keeps its task or selection and exposes a
local retry instead of suspending the application.

The precache allowlist contains only:

- `/` (the canonical, non-redirected document);
- built `/assets/*`;
- `manifest.webmanifest`, `favicon.svg`, and the versioned 192/512 icons.

It excludes `/api/*`, Digitraffic REST/MQTT, OpenFreeMap styles/tiles/glyphs/
sprites, Photon, AWC, Planespotters API/CDN requests, aircraft metadata,
airports, ports, and IndexedDB history. Root/index navigations are
network-first and fall back to the cached `/` response. Production redirects
`/index.html` to `/`, so that URL is not precached. Exact shell assets are
cache-first; any other request is not handled by the service worker and receives
no SPA fallback.

Lazy modules are still complete application-shell members. Splitting reduces
first-document transfer, parse/evaluation, and advanced UI mount work; it does
not reduce total installed-shell transfer or weaken cold-offline first use.

Install precaching is fail-closed. A waiting generation is complete before it
can activate. Cached root-response metadata records the generation that was
actually active when the candidate installed, so a superseded waiting worker
cannot displace the real predecessor. Activation retains only its own cache and
that recorded predecessor, deleting no unrelated caches. The active generation
is always searched first, including rollback to an already-existing cache; the
predecessor remains available for an older tab's deferred hashed import.
An incomplete inactive cache left by browser termination is rebuilt on the next
install attempt; an incomplete cache marked active is never replaced in place.

The application registers only in production secure contexts with
`updateViaCache: none`. First install does not call `skipWaiting`, claim the
open page, or show an update action. A later waiting worker appears as
**REFRESH APP**; the user action authorizes `skipWaiting`, conditional
`clients.claim`, and one guarded reload per controlled tab.

When an external style cannot load, `TrafficMap` installs a bundled
source-free, theme-aware background into the same MapLibre instance. It then
installs the normal traffic/history sources and reports a viewport, allowing
retained IndexedDB entities and trails to render without claiming an offline
basemap. Reconnect retries the configured external style in the same map and
preserves camera, selection, history, and provider controllers.

`npm run build:pwa-retire` disables normal registration and emits an
unconditionally activating retirement worker at the same `/sw.js` path. The
protected production workflow selects the `pwa-retirement` artifact for this
exact-SHA deployment. It deletes only `livetrafficstan-shell-*` caches,
unregisters, and navigates controlled windows once. Preferences, history
settings, unrelated caches, and IndexedDB are outside that boundary. A pre-PWA
rollback must continue serving this worker at `/sw.js` for dormant
registrations.

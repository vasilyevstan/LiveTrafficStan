# Troubleshooting

## Current aircraft provider

The 2026-11-19 provider replacement uses ADSB.fi through the existing private
OCI relay only. Current live credits and terms are ADSB.fi (personal,
non-commercial), not ODbL. Historical ADSB.lol failures and prior delivery-mode
diagnostics below remain historical; selected ADSB.lol/VRS route enrichment
is separate. See [the provider decision](aircraft-provider-evaluation.md)
and [relay contract](oci-aircraft-relay.md).

Before activation, verify the fixed ADSB.fi host is reachable from the actual
relay egress. A timeout is not proof of an HTTP 403, quota or terms failure.
Check DNS/address-family and configured routes without revealing addresses or
changing networking. No provider switch is accepted from fixtures alone.
Preserve admission state; do not reset it or loosen smoke limits to recover.

## Visitor statistics are missing or look different from Worker requests

Use the account **Web Analytics** dashboard and select `trackstan.xyz`.
Worker invocation counts are hosting operations, not browser visits; asset,
API and beacon requests are not extra TrackStan page views. Visits are not
unique people. Map/menu/search/fullscreen actions stay in one document because
the official manual beacon uses `spa:false`.

Local development, preview, backup Workers and retirement builds intentionally
have no beacon. On the primary production origin, check for one
`#trackstan-web-analytics` module and official collector POSTs. Browser blockers,
network errors and unsupported browsers can undercount; do not bypass blockers
or add retries/a proxy. Vitals may report on leaving/hiding the document.
Collector GET `405` is expected and is not an ingestion test.

If an extra beacon appears, verify actual root/index `no-transform` headers
and byte-exact deployed HTML. Account manual mode (`autoInstall:false`) is
verified as of 2026-10-13 after authorized Manage site setup. The earlier
protected manual-mode PUT returned 403 and was not retried. Do not broaden
credentials; retain the header even when disabling the manual integration.

The public site token does not authorize private dashboard/GraphQL reads.
The existing protected `web-analytics-statistics` operation reports only
validated 24-hour exact-host page-view/visit totals and sampling interval.
A real Account Analytics Read denial is an access limitation, not a manual
release approval; a complete zero result is not proof of received events.
Preserve the actual receipt and use authorized account dashboard access.
Never log coordinate-bearing URLs or expose privileged tokens for diagnosis.

### Resolved manual collector rejection (#448)

The initial primary integration received **HTTP 404** from the official
`cloudflareinsights.com/cdn-cgi/rum` collector. Chrome exposed it as
`net::ERR_FAILED` / `MissingAllowOriginHeader`; network extra-info confirmed
the underlying status. Normal headed and headless Chrome used the matching
public token, `Origin: https://trackstan.xyz` and
`Referer: https://trackstan.xyz/`. The existing referrer/CSP headers and
service-worker POST/cross-origin bypass are not the demonstrated cause.
The exact internal account-side rejection condition is not established.

After authorized **Manage site -> Enable with JS Snippet installation**
setup on 2026-10-13, the same-token native POST returned **204** with the
correct allow-origin. Read-only 38352457075 confirmed `autoInstall:false`;
an initial complete zero result was followed by **1 page view / 1 visit,
sampling interval 1** in delayed read 38352961950. Collection and received
exact-host data are verified without an app redeployment.

For a recurrence, inspect actual **POST** status, the account's manual/global
configuration and collection/rules state. OPTIONS success or older totals
do not prove a new report was received; allow a bounded aggregation interval
before reading statistics. Use Cloudflare support with sanitized timestamp/
CF-Ray if the verified official setup still rejects reports. Do not repeat
denied writes, broaden/export credentials, patch the beacon or add a proxy/
custom POST. Retain no-transform and one manual script.
Cloudflare's current docs support the existing module installation; changing
to classic script on an inaccurate generated answer is not a fix.
See [the full receipt](hosting-and-deployment.md#visitor-analytics-production-receipt-2026-10-11)
and #448 for the failed and successful receipts.

## The page loads but the map is blank

Check the browser console and Network panel for the style, worker, vector tile,
sprite, and glyph requests.

If the interface shows **Map unavailable**, MapLibre failed before an instance
could be created. The rest of the application remains mounted intentionally.
Reload once and check browser graphics/WebGL support or graphics acceleration.
This state is separate from aircraft and marine provider health, and the
application does not automatically retry an unknown constructor failure.

MapLibre 6 uses a separate module worker to fetch and parse vector tiles. Vite
cannot rely on MapLibre's inferred adjacent worker URL after dependency
prebundling, so `TrafficMap.tsx` explicitly imports
`maplibre-gl-worker.mjs?worker&url` and calls `setWorkerUrl`.

- In development, confirm both `?worker&url` and `?worker_file&type=module`
  requests succeed.
- After `npm run build`, confirm
  `dist/assets/maplibre-gl-worker-*.js` exists.
- On a deployed site, confirm that asset is uploaded and served as JavaScript.

If the worker loads, verify that the configured style and its tiles allow CORS,
and that the browser supports WebGL2. A style JSON response by itself does not
prove that vector tiles rendered.

**Basemap unavailable** with a visible plain background is the deliberate
fallback, not a second map. OpenFreeMap resources are external and are not
service-worker-cached. Retained local traffic/history can still render over the
background. Reconnecting retries the configured style in the same canvas.

When a theme switch leaves the map blank, inspect `style.load` handling.
`map.setStyle` removes repository-owned images, sources, and layers; the
application reinstalls them after every style load. Duplicate-source errors
indicate that the installer is not idempotent. A base map with no
traffic after a theme change indicates that rehydration did not restore current
source data.

If the application theme changes but the base map does not, verify both
`VITE_MAP_STYLE_URL` and `VITE_MAP_DARK_STYLE_URL`, then restart Vite after
editing `.env.local`. Invalid saved values fall back to Light. Auto follows
`prefers-color-scheme`; verify the operating-system/browser scheme and that the
stored value is `auto`, not an explicit Light/Dark override. To reset a valid
choice and the other remembered controls, use **RESET PREFERENCES**. The
authoritative key is `livetrafficstan.preferences.v1`; the legacy
`livetrafficstan.theme` key is only a rollback mirror. Reset does not clear
private local history.

If a shared link is ignored, confirm it uses a `#v=1&...` fragment and contains
no duplicate, unknown, partial-camera, non-finite, or out-of-range fields.
Opening a valid link does not save its overrides. Shared coordinates are
rounded, but the link can still remain in browser history or the clipboard.

Changing Metric versus Aviation / Nautical affects formatting only. If provider
requests, viewport eligibility, vessel filter membership, selection, or
history changes at the same time, treat that as a regression rather than an
expected unit conversion.

## Relief or 3D buildings are missing

RELIEF is **on after reload and Reset preferences**. Check its switch in
Layers (desktop More / Layers), then use a regional land view between zoom 4 and below 14;
the Alps are a useful example. Its elevation source is capped at zoom 7, so
closer zoom does not promise finer terrain. It is native shading, not raised
geometry, imagery or an elevation/navigation tool. Water stays above it and
the separate DEPTHS control keeps its own behavior.
Turning Relief off lasts for the current session, not the next reload.

If Layers says relief unavailable, the optional source was removed, not
silently replaced. The rest of the map and traffic should remain usable.
Explicit off/on retries; theme changes deliberately do not retry an already
failed activation. Custom, mismatched or offline fallback styles do not
receive this default-atlas addition. Browser blockers/CSP, source outages and
uncached offline tiles can prevent loading. Do not clear preferences/history
or weaken the whole CSP to recover an optional layer.

Buildings rise only between zoom 14.5 and 15.5 on the default maps. Use a
tilted close city view to see them. Heights can be approximate/level-derived;
missing, ambiguous 5 m defaults, hidden outlines and unsafe values remain
flat. This is not a claim of complete city coverage or surveyed height, and
does not add visible building detail at orbital altitude.

## Depth shading or numbers are missing

Check **More → Layers → DEPTHS**. It defaults on, but an explicit saved off
survives reloads and older share links. Enabling contacts the named public
sources for the requested area. No account, key or paid plan is needed.

Shading and numbers have independent status. Sparse numbers appear only at
zoom 10 or closer, for supported local geometry and rendered ocean cells.
The vector map must finish loading before it can identify ocean; a basemap
fallback without water polygons cannot safely place numbers. Successful
no-data, land, inland water and zero/positive elevation do not produce a
`0 m` label. Native label collisions may show fewer than the maximum twelve.

The image-composition path needs ImageBitmap and OffscreenCanvas. If the
browser cannot compose imagery, its error stays local and numbers may still
work. Missing depth tiles must not switch the basemap or restart traffic.
While hidden, offline or disabled, depth requests pause and obsolete results
cannot reappear. An interrupted numeric batch resumes only after settled
movement or re-enabling; there is no retry polling timer.

For source failure, move the view or switch DEPTHS off and on to retry.
After throttling, wait for the source Retry-After period; toggling does not
bypass it. Fulfilled tab caches can remain usable. Do not clear private
history or reset the installed app to recover an optional model source.

Different shades and numbers are not contradictory live measurements:
shading contains EMODnet 2018 / GEBCO 2019, while numbers use newer service
grids. Regional labels use LAT and global labels nominal MSL with coastal
exceptions. Neither is tide-adjusted clearance or navigation guidance.

## Show path is partial, unavailable or pauses live traffic

A captured route overview is not live tracking. It deliberately survives beyond
the 100 km live-traffic boundary while aircraft/ships remain paused. Use Return
to local view to restore the prior camera, or Hide path/X to remove the snapshot
without moving. Show path deliberately frames **north-up**; Return restores
the original bearing as well as the previous center/zoom. Manual camera
movement never requests another fit. A polar, over-wide, obscured or back-side
globe path may remain available for manual exploration with an explicit
framing limitation; that explicit action still turns north-up without moving
the center or changing zoom/projection.

Aircraft require an accepted exact-identity standing route. Unsupported
callsigns, incompatible current positions or ambiguous multi-leg itineraries
do not acquire invented origin/destination sections. Estimates are not filed
or flown routes.

Ship history can be empty, incomplete, simplified, throttled or unavailable.
Provider reception breaks and large time gaps are left open. Portnet covers
regional calls, and implausible/ancient/future clocks cannot establish a current
departure. A coded port with no exact usable coordinates stays unknown.
The coarse water graph can be too far from a port, disconnected after known
land edges are excluded, or too large for a bounded illustration. No arbitrary
shore connector or straight route across land fills those gaps.

The inspector names source failures separately; they are not aircraft, live
AIS or orbital outages. A fulfilled bounded source result can be reused, but
there is no automatic history retry or refresh. Retry-After remains authoritative.
Do not clear site data, relax the 5 km graph gap or enable a paid source to
make a missing journey appear complete.

## Captured orbital view is unavailable or returns (#508)

The feature is deployed through #510. If an old open tab lacks the action,
use Settings / **REFRESH APP** without clearing preferences or private history.
Enable ORBITS, select a currently modeled object and expand Details on phones.
View from here needs an already accepted modeled position and **Auto**
projection. A Flat or unsafe/polar pose gets an explicit reason in the
disabled icon's tooltip (hover, or focus with a screen reader); entry does
not switch projection, fetch another position or clamp height. Identity-only
catalog results cannot supply an eye. A water-only scene can be the actual
map beneath an ocean subpoint, not missing spacecraft imagery.

The moving upgrade is #514. Use **Pause** to hold the displayed pose/time and
**Play** to resume from the current accepted model. Reduced-motion users
start paused and may explicitly Play. Geostationary objects may appear still;
the ordinary map has no cloud, terrain or photographic camera pipeline.
An initial brief **Preparing modeled view** waits for current selected output.
Hidden tabs stop work; a returning playing tab validates before showing it.

Drag/arrow input changes orientation, not the current modeled position or height. A view-limit
notice retains the previous valid pose. Return and X remain reachable even
when the phone inspector is compact; canvas Escape Returns unless native
workspace fullscreen owns it. Find does not move the camera; Center is new
ordinary navigation, not restoration of the old pose.
Explicit Return, X and owned Escape also retain the originating satellite
when its owning generation remains valid. New navigation or automatic/error
exit does not revive an obsolete selection; ordinary validity and filtering
still apply as normal output resumes.

The #529 refinement inverts mouse dragging only; touch and arrows keep their
old directions. Looking can cross nadir. High-orbit entry centers Earth and
adapts the native field of view to the actual canvas aspect without moving
closer; low orbit keeps the oblique horizon. If moving reaches a native map
display limit, it pauses at the last displayed pose/time. Adjust the look
before Play. This notice is not a failed catalog or provider login.

Flat-looking buildings at orbital height are not a missing height setting:
existing extrusions are close-zoom source data and physically subpixel from
hundreds of kilometres. Their heights are not exaggerated. Atmosphere is
limited to high Earth-framed views; low Dark cartography stays unwashed.
The quiet day/night tint uses an intentionally soft transition, not a drawn
line. It is approximate local Earth context,
not photographic lighting or a prediction that a satellite is illuminated.
Pause freezes it with displayed time. On the ordinary map it fades between
zooms 3.5 and 5, so its absence at street scale is intentional. A fully day-
or night-facing pose may not include the transition in the camera's field
of view. No solar provider refresh or site-data reset is needed.

**Previous local area** means only the exact eligible area already active at
entry, not the Earth now in the viewer. Its providers may continue at their
ordinary cadence; low views show only a read-only spaced sample. High framing
omits ground glyphs. No eligible prior area means paused aircraft/ships, not
zero global traffic. In View requires Return to map and Find discovery stays
paused. Other satellites are deliberately absent after the lightweight
elevated-symbol proof failed; enabling ORBITS does not create 3D peers.

Offline alone can retain a still-valid capture, but uncached tiles cannot
appear. Invalid device time, hard catalog expiry or owning-generation loss
automatically Returns with an explanation. Do not refresh provider data just
to keep a captured scene alive. If native restoration also fails, **could not
be restored** is a map recovery error: capture ends, input is cleaned up,
and Center or a page reload can recover. It is not a successful Return or
an orbital-provider authentication failure. No site-data deletion is needed.
**Stopped updating** is an explicit five-second selected-model timeout, not
evidence of a provider authentication failure. Return remains available
without resetting Home, preferences or private history.
See [the supported contract](orbital-tracking.md#captured-orbital-views-508)
and [actual production evidence](hosting-and-deployment.md#captured-orbital-view-production-receipt-2026-10-19).

## Captured aircraft view is unavailable or returns (#625)

The disabled **View from here** button in aircraft details states its reason:
- the selection is not live;
- the aircraft is on the ground, reports an altitude at or below sea level,
  or has no altitude;
- the position is polar;
- the projection is Flat, or HISTORY is active;
- the basemap is not loaded.

A very low aircraft, a couple of metres up, may still Return at once with "The
map cannot draw a view this close to the ground". Low eyes normally work: below
roughly 300 m on a desktop (lower on a narrow phone) the view switches once to
a flat map and stays there until Return. The refusal means the flat map cannot
draw that eye either, so a higher aircraft helps. **Map display limit** mid-ride
means that look direction cannot be drawn, so look nearer the horizon; a
descent the flat map cannot draw pauses with the same notice. A hold notice means no newer
usable report has arrived. The view does not predict
movement, and it Returns with a reason after two minutes without a report.
The ride stays on the area that was loaded when you entered, so an aircraft
that leaves that area holds and then Returns. The projection used during the
view (globe-style, or flat for a low eye) is temporary, and Return restores
your saved projection. Other traffic is
hidden by design.

## Fullscreen is unavailable, declined or exits unexpectedly

Use **Settings → View → Enter fullscreen** for the entire workspace. The
corner-contract companion beside Reset north exits; the inspector X still
closes only that inspector. Browser Escape, swipe/system exit and native
overlays remain browser-owned. While the shell owns fullscreen, app-local
Escape does not also close details, disclosures or search.

An unavailable entry means the standard capability is absent or disallowed;
it does not imply a map or provider outage. iPhone and some embedded browsers
do not support whole-element standard fullscreen; modern desktop Safari and
some iPads do. Capability checking is authoritative. There is no CSS fallback
or installation prompt.

A declined entry is not active fullscreen. Retry through the visible action,
which supplies browser user activation. A failed exit retains the exit
companion and offers the browser's exit control; do not clear site data.
The browser can leave fullscreen or reset page magnification itself, and
the app never automatically reenters. F11/window fullscreen and standalone
installation are separate browser modes.

Full-canvas size changes may change counts or cross the 100 km marine/local or
463 km aircraft eligibility limits. That is ordinary viewport filtering, not
navigation, a lost Home, a new provider connection or a reason to reset
preferences/history.

## Globe, Flat and paused wide views

**Settings → Appearance → AUTO GLOBE / FLAT** selects projection independently
of the Auto/Light/Dark theme. Automatic globe becomes flat smoothly between
map zoom 11 and 12. Browser page magnification does not change this preference.
Reset preferences restores automatic globe without clearing private history.

Ships intentionally pause above the 100 km marine boundary while aircraft can
remain live through 463 km. Both pause when the full canvas includes a limb,
pole, unsafe surface or a footprint over 463 km. The notice identifies the
paused source; **Resume ships** returns to the marine-safe framing without
claiming aircraft were paused. Zoom in, reduce tilt, or use Center; do not
expect worldwide live traffic. A preceding
eligible local view may leave a **Last local traffic sample** during zoom-out:
at most twelve representatives per kind, at their actual observed positions,
fading from zoom 7 to zero at zoom 3 and expiring within two minutes. This
read-only sample does not make wider requests, enter live counts, or open
object details. Normal local interaction returns on zoom-in/Center.

An initial wide shared view, expired observations, offline mode, HISTORY, or
navigation to another target displays no inherited sample. Returning from
HISTORY does not reset sample age or turn playback records into context.
ORBITS remains opt-in
and is not automatically enabled or fetched by zooming out. Enabled ORBITS can
still display current modeled points while reporting map/crossing counts
unavailable. A broad native feature query can include clipped line/circle
geometry and is not evidence that a back-side object is visible or pickable.

When diagnosing a theme/fallback failure, verify projection is installed
before style migration and that a superseded unready style was discarded.
Negative polar globe zoom is valid; an initial shared camera must wait for
projection installation without overriding a later manual/navigation intent.
Switching explicitly to Flat may constrain a camera that Mercator cannot
represent. Older pre-globe application versions do not recognize the new
`projection` share-fragment field; use a current application for those links.

## Header or controls disappear after browser zoom

Browser page magnification and map zoom are different. A page pinch can reduce
`visualViewport.width` and `.height` and change `.offsetLeft`/`.offsetTop`
without changing the layout viewport or map canvas. Reload can retain that
magnification. Reset browser zoom with **Cmd+0** on macOS or **Ctrl+0** on
Windows/Linux; this does not delete preferences, permissions or private history.
Use **Refresh app** if the previous application shell is still active.

The repaired interface follows all four visual-viewport measurements. Its
header, dock, panels and attribution respond to the visible size while text
stays magnified. Inspect the `.app-shell` width/height/left/top variables and
both `.interface-layer` and `.maplibregl-control-container`; the map canvas
must remain full-sized. Height-only styling or a window-resize-only check
does not prove this behavior.

Compact closed header/dock surfaces deliberately ignore page-pinch/Ctrl-wheel
zoom to reduce accidental magnification. Intentional Ctrl-wheel there is
indistinguishable and is ignored too. Use browser keyboard/menu zoom or an
open information/settings panel for page magnification. Ordinary scrolling
and map zoom remain available; this is not document-wide gesture blocking.

## Find cannot locate a ship or aircraft

Find has one input, without a class/scope selector. Typing searches current
received objects, cached Digitraffic identities and loaded catalogs locally.
Press **Search** for the existing online lookups and static catalog demand;
opening Find or typing alone does not fetch. All entry points, including
Settings's **Find objects or places**, reuse the same draft.

Live ship filters remain under **Layers -> Map filters**. A matching received
ship hidden by a layer/filter has a disabled View and a reason; Find never
changes those preferences. The separate Ships **In view** panel lists every
unexpired received ship in the viewport matching active map filters, on 20-row
pages; it is not a global directory or a filter bypass.

Online ship search supports name prefixes of at least two characters or exact
nine-digit MMSI; aircraft uses exact ICAO24/registration/callsign. Six hex
characters route to ICAO24, hyphens/N-numbers to registration and other
compatible short identifiers to callsign. For ambiguity, use `icao24:`,
`reg:`, `callsign:` or `mmsi:` in the same input. There is no arbitrary aircraft-name
directory, free exact ship IMO lookup or complete worldwide registry promise.
Ship search returns identities even when ordinary metadata contains untimed
geometry. Select **Locate** on an identity result to check its newest
timestamped report within the last 24 hours. No position is looked up
automatically. Unsupported/leading-zero MMSIs have an explicit disabled reason.
**No reports in the last 24 hours** is not proof that a ship does not exist,
has no coverage anywhere, or is at the old location. HTTP/source errors and
rate limits are not empty reports.

A successful Locate frames a dated report, not a synthetic live ship. The
normal enabled layers, filters, reception and observation expiry still decide
whether a live marker/details appears. If the exact ship or aircraft is
received live in the framed view within 30 seconds, it is selected as if
clicked. Otherwise a temporary dated **last report** marker shows where the
report was, and the row explains the outcome: **Not received live in this
view** (the object may have moved or left coverage), **hidden by SHIPS/AIRCRAFT
or map filters** (enable the layer or relax filters, then select it), or
**Live check stopped** (the page was hidden/offline before traffic was
confirmed). The marker is not traffic and clears on the next navigation. The
compact source/age line uses the
original report clock, not retrieval time. Exact clocks remain in native
provenance tooltips; **Sources** retains full contributing credits. Result
names no longer expand into explanatory dossiers. No filter or Home override
occurs. If a newer action kept the map unchanged, Locate again deliberately;
there is no following or automatic retry. If framing is unavailable, close a
menu or enlarge the visible view; reports beyond 85 degrees latitude cannot use
this conservative local fit. Failed framing preserves the previous context.
Aircraft last reports still require their own original clocks and use the
same live-selection check and dated marker.

Registry flags are MMSI flag state/ICAO24 allocation, not the object's current
country or city. Ship search supplies no city; the app does not invent one.
Search explicitly loads the existing airport/port assets once, leaving their
markers off. ORBITS still needs explicit **Enable ORBITS** in Layers or
**Sources**; Search never silently downloads/enables it.
Successful empty, truncated, invalid/unavailable and Busy/Retry-After states
are different. Aircraft lookup shares viewport polling's persistent relay
admission; wait for the displayed deadline and submit again if needed.
Do not switch endpoints, reset identity/backoff or repeatedly retry.
Coordinate navigation and unrelated providers remain usable during lookup failure.

## A shared object does not open as live details

**Shared object** is dated, sender-supplied context. A 24-hour-valid link does
not mean the aircraft/vessel is still received or the saved orbital point is
current. Normal exact selection requires qualified current recipient-owned
data in the accepted view. Hidden layers, filters, explicit ORBITS off, stale/expired
models or missing coverage leave honest dated context, not a fabricated live
marker. Unavailable is not proof the object does not exist.

There is no automatic outside lookup, following or delayed camera correction.
A validated satellite link enables ORBITS for that session, not in saved
preferences or ordinary startup. An explicit layer choice while it resolves
wins; off stays off. If you subsequently enable ORBITS, this shared satellite
gets one finite matching opportunity without another resolution or camera
move. Passive updates do not extend it. Other layer/filter changes and manual
navigation cancel the old intent. Center still visits your separate session
Home.

A link made in **View from here** instead requests that exact satellite's
current modeled viewpoint. It waits at most 30 seconds for the owning valid
model; link validity does not extend model/element validity. A satellite moving
away from the dated point or an initial saved display filter is not a veto.
Flat is never silently changed: use Auto explicitly if desired. Unavailable
models/unsupported poses leave brief dated context, not a made-up eye.
Older installed shells or a checked rollback may reject this newer optional
view intent; use normal **REFRESH APP**, not cleared preferences/history.
Ordinary object links remain ordinary map links.

Unknown or physically deleted links say **expired or unavailable**. A daily
creation/opening limit, network timeout and storage outage have different
messages. Wait for the displayed rate-limit deadline; do not repeatedly retry
or clear site data. The ordinary map remains usable, and opening a link needs
network access rather than an offline snapshot cache.

Use the Share arrow immediately beside the details X. If Copy cannot use
the clipboard, select the read-only URL in the existing details body.
Repeated Copy of an unexpired link does not create another. For operator
storage/flag failures, use the [fixed protected operations](hosting-and-deployment.md#exact-object-sharing-operations),
not a browser token, database reset or provider change.

## Phone menus or details leave too little map space

Use the five actions **Center, Layers, Find, In view, Settings**. One expanded
task shares space with full details. Opening a task keeps compact selection;
**Details** reads the same inspector body and **Back** restores the task's
query/scroll. X deselects; it is not merely a collapse button. Native map
credits start compact, with complete attribution/caveats accessible on demand.

Use the task body's single vertical scroll region for the last result.
Expanded credits and a keyboard-shortened viewport prioritize readable content,
focused input and Close/Back over map area. Browser magnification remains
supported; very narrow visible widths wrap the dock rather than shrinking text.
An older installed shell can retain the old six-slot layout until ordinary
**Refresh app**. Do not clear preferences/history to obtain the update.
Chromium emulation evidence does not prove physical iOS/Android keyboard behavior.

## Operations More stops before all orbital results

The active task body (desktop More, mobile Find/Layers) is the only vertical
scroll owner. On mobile, touch-drag,
wheel, Page Down, or Tab through the focusable region to reach the final
orbital result.

If results appear clipped behind a second scroll area, inspect computed styles:

- `.app-shell` must expose `--app-visual-viewport-height` equal to
  `window.visualViewport.height` when that API is available, and
  `--app-visual-viewport-58` must be 58% of the same value;
- `.control-panel__more-body` must fill the space below the fixed disclosure
  summary, use `overflow-y: auto`, and keep `touch-action: pan-y pinch-zoom`;
- `.orbital-results` must use `max-height: none` and `overflow: visible`;
- `.control-panel__tasks` must scroll with the More body rather than remain
  sticky over a short result viewport.

A private orbital-list height cap is a regression. A bounds-only check is also
insufficient: after scrolling to the end, hit-test the center of the final
result with `document.elementFromPoint()` and confirm the result itself is
topmost and actionable. After an update, use **Refresh app** if an older
application shell still serves the previous CSS.

## Aircraft shows unavailable

The default browser endpoint is `/api/aircraft`, which Vite proxies to
ADSB.lol. Common causes are:

- opening `dist/index.html` directly rather than using `npm run preview`;
- deploying only static files without the checked same-origin Worker;
- a temporary ADSB.lol rate limit or service failure;
- replacing the endpoint with a server that does not allow browser CORS;
- network filtering of `api.adsb.lol`.

Production supports only `oci-private-relay`: the same-origin route passes
through the fixed Workers VPC Service, private Tunnel, and loopback OCI relay.
The deployment workflow fixes this mode, the rollback workflow verifies the
selected version's actual delivery binding before mutation, and the Worker
fails closed for any unsupported runtime mode. No browser-direct production
mode is supported.

The provider retries on its normal polling cadence. A temporary failure can
therefore show `PARTIAL` before recovering. Inspect the warning in the browser
console and the HTTP response rather than treating zero aircraft as an error:
zero is valid when no aircraft are inside the current visible viewport.

For the Cloudflare boundary:

- `404` on `/api/aircraft/v2/point/...` means the production route shape is
  wrong;
- `400` means coordinates, radius, or a query string failed strict validation;
- `405` means a non-GET request;
- `502` means a network/read failure, redirect, or response-size rejection;
- `504` means the ten-second total upstream deadline expired;
- upstream `403`, `429`, and `5xx` remain their original status and body.

An earlier production check recorded an ADSB.lol `429` from shared Cloudflare
egress. That historical observation does not describe the current Worker,
which fails closed for unsupported delivery modes. Current production uses
`oci-private-relay`; its deployment smoke may wait through bounded local
`503 Retry-After` guidance for at most twelve attempts and 330 seconds of
admission sleep inside one nine-minute end-to-end deadline, but requires an
eventual valid `200` aircraft payload. Only the relay's explicit local
admission marker is retryable; an upstream/provider `503` fails immediately.
Provider `429`, authentication failure, VPC failure, and other unexpected
statuses fail activation. This larger bounded window prevents an ordinary
polling client from repeatedly winning the relay's shared admission slot;
rejected admission attempts still create no provider request.

The private OCI path is documented in
[OCI Aircraft Relay](oci-aircraft-relay.md). In `oci-private-relay` mode,
interpret a relay-local `503` with `Retry-After` as aggregate admission or
persisted provider backoff: that request did not reach ADSB.fi. The existing
aircraft scheduler retries once after that guidance without spending its
20-second cadence (#740), then returns to its normal cadence. A VPC
`fetch()` exception indicates VPC Service, Tunnel, connector, or loopback
origin failure; `401` indicates a Worker/relay secret mismatch. Do not respond
by rotating the OCI address, falling back to shared Cloudflare egress, exposing
a public relay, or accelerating browser polling.

The ship-only #316 release deployed application `e2b2afaa...` as Worker
`816506f7-2cb1-4e6c-8626-ae990eb62b8a`, then failed aircraft smoke with
`502` at `2026-10-04T12:44:18Z`. Actual marine flags and stopped-yacht
selection remained usable. That initial failed workflow remains historical
evidence. The later [#174 diagnosis](https://github.com/vasilyevstan/LiveTrafficStan/issues/174#issuecomment-5980728396)
found `dnf makecache --timer` fetching 184 MB of metadata immediately before
guest telemetry stopped, with earlier DNF OOM kills in `/var/log/messages`.
The nominal 1 GB VM has 498 MiB usable RAM after a 448 MiB kdump reservation.
Only optional `dnf-makecache.timer` was disabled; package upgrades, security
agents, kdump, swap, networking and provider admission were preserved.
One controlled relay-service restart retained admission, and exact-main
deployment `37214110439` passed full smoke. Observation beyond the formerly
due metadata timer completed at `16:21Z` without a telemetry gap. The final
same-boot guest check found active services, the disabled timer and zero OOM
kills; a post-window private production request returned valid aircraft JSON.
Earlier reboots are not a durable fix or permission to create a recurring
reboot loop.

For this dedicated relay, keep the metadata timer disabled/inactive and its
service inactive; see the [maintenance procedure](oci-aircraft-relay.md#memory-safe-package-maintenance).
Check actual `/proc/meminfo` and named processes, not only the shape's advertised
RAM. If `journalctl -b -1` reports no persistent journal, check the retained
system log instead of claiming there was no OOM. Missing PSI files mean
unavailable pressure telemetry, not zero pressure. OCI Run Command TEXT output
is limited to 1,024 bytes plus truncation indication here: use compact bounded
results and an explicit completion footer, and inspect `data.content` and
its exit code. An ACCEPTED command is not evidence that it executed.

The literal `502 Aircraft upstream unavailable` can originate at either the
Worker's private-fetch/body-read boundary or the relay's upstream boundary.
The Worker release header alone does not identify which boundary failed.
Do not infer a guest IPv6-lifetime defect from an assigned control-plane IPv6
address, absent connectors, or a silent serial-console diagnostic.

An OCI instance lifecycle of `RUNNING` is not sufficient guest-health
evidence. During the 2026-09-29 recurrence, VPC fetches threw while a bounded
Run Command remained unacknowledged. Ordinary soft reset did not provide
durable recovery, and `REBOOTMIGRATE` was unavailable because no maintenance
event was pending. A supported `DIAGNOSTICREBOOT` restored the path through
explicit `STOPPING -> STARTING -> RUNNING`, followed by truthful connector
startup `502`, bounded relay `503 Retry-After`, and real `200` JSON. After
recovery, use a noninteractive `sudo -n systemctl restart` canary, loopback
`/healthz`, one cadence-cleared production response, and exact production
smoke. Do not infer recovery from stale plugin timestamps alone.

The later orbital-enrichment deployment recurrence is recorded in #174:
exact source `96d67b6da3e395be79acff27b47ad6dee34de309` deployed healthy
application/orbital/enrichment assets in run `36627068064`, while only the
aircraft route returned `502`. Diagnostic reboot entered `STOPPING` at
`20:35:14Z`, `STARTING` at `20:35:57Z`, and `RUNNING` at `20:36:28Z`;
bounded probes recovered to real ADSB JSON at `20:38:04Z`. Canonical
same-source run `36627748051` then passed full smoke. Do not roll back a
healthy independent application release for this isolated relay failure.

The 2026-10-01 map follow-up repeated the same isolated recovery. Deployment
run `36887715303`, attempt 1, published exact source
`560a9bb409a92036996e391500ec36b1d7b0e728` as version
`45cccadf-0456-4812-aed3-54286886a3c0`; the release header, Static Assets, and
orbital surface were healthy while only aircraft returned `502`. The supported
diagnostic reboot produced `STOPPING -> STARTING -> RUNNING`; four bounded
probes remained `502`, then real aircraft JSON returned. The same workflow
inputs passed on attempt 2 as version
`6b6043b8-3a14-49c0-8af3-b5843f8eb09f`. Treat this as an independent
aircraft-only infrastructure recurrence, not permission to roll back a healthy
application, rotate identity, or fall back to shared egress.

The smaller-marker release repeated that exact independent failure mode.
Deployment run `36908605830`, attempt 1, deployed exact source
`9e1d8c23f9047d0bf57b12bd4abc7d5fcae90f63`, while only aircraft smoke
returned `502`. Diagnostic reboot produced
`STOPPING -> STARTING -> RUNNING`; bounded 20-second probes progressed through
four `502` responses and one `504` before real exact-release aircraft JSON.
Attempt 2 passed unchanged as Cloudflare version
`d83f68ae-907e-4b2d-a086-00b4fde00372`. This is further evidence to recover
the relay independently rather than roll back unrelated application changes.

The 2026-10-02 traffic-recovery release repeated the same isolated relay
recurrence. Run `36996396517` deployed exact source
`bba0bf4f7a69939e3c07fbeb24470fa959f6f20a` as version
`ebee76a9-0555-406f-95ba-285e2e548612`; only the private aircraft path
returned `502`. One exact-instance `DIAGNOSTICREBOOT` was requested at
`10:41:00Z`; the lifecycle reached `STOPPING` at `10:41:02Z`, `STARTING` at
`10:42:10Z`, and `RUNNING` at `10:42:50Z`. Four bounded 20-second probes
remained `502`; the fifth returned real aircraft JSON at `10:44:21Z`.
Unchanged run `36997137283` then passed aircraft and met a separate transient
AWC METAR `504`; both production and direct AWC recovered immediately.
Unchanged run `36997443034` passed the complete smoke. Diagnose these surfaces
independently: an aircraft-only VPC exception uses the relay recovery path,
while an isolated upstream AWC `5xx` is not evidence to reboot OCI.

The 2026-10-03 shell-balanced Starlink release repeated only the aircraft-side
recurrence. Run `37120958690` published exact application source
`d565b56278e81ff2478ab1e476c269084f2297d4` as version
`32bffacf-3f90-4f9c-953b-bb50a6ec0ff4`; static assets, orbital routes,
weather, and direct ADSB.lol were healthy, while the unchanged private relay
returned `502`. One exact-instance diagnostic reboot reached `STOPPING` at
`11:54:26Z`, `STARTING` at `11:55:12Z`, and `RUNNING` at `11:55:46Z`.
Bounded probes returned four `502`s, one `504`, then real aircraft JSON at
`11:57:37Z`. Unchanged run `37121314015` passed the full smoke as version
`e9e473d1-fac5-4594-b62b-7ba68573efeb`. Do not roll back unrelated Starlink
or UI changes for this isolated infrastructure failure.

ADSB.lol rejects generic Worker identification. The proxy must send the stable
public LiveTrafficStan User-Agent. Do not work around a `403` by forwarding
browser headers, cookies, authorization, or a client-controlled destination.

Run `npm run build && npm run check:deploy`, then
`npm run preview:worker` to distinguish a Worker contract problem from Vite's
broader convenience proxy. A missing asset must remain a real 404. On a public
deployment, compare the `X-LiveTrafficStan-Release` header with the exact
deployed SHA.

Cloudflare can briefly serve the predecessor Worker from one edge after
Wrangler reports a successful upload. The Worker probe uses the same bounded
60-second propagation window as Static Assets only when the response already
has the required `400`, `no-store`, and no-CORS policy plus a different valid
lowercase 40-hex `X-LiveTrafficStan-Release`. Missing or malformed release
headers, unexpected status, cache-policy failure, and CORS regression fail
immediately rather than being retried. A persistent canonical mismatch still
fails the release; do not change the source or bypass the exact-current-`main`
guard.

### Deployment METAR checks

METAR release mismatches remain immediate failures, without an added retry.
Their smoke error records the full expected SHA, observed release header,
deployment origin and fixed METAR route, and HTTP status. `<missing>` differs
from an empty `""` header; observed values are escaped and limited to 128
characters with explicit truncation, without changing the raw exact comparison.
A different canonical SHA, missing header, or malformed value helps identify
what was received but does not establish a cache, edge, or propagation cause.
[Issue #606](https://github.com/vasilyevstan/LiveTrafficStan/issues/606) records
a mismatch four seconds after publication whose received SHA was not logged.
Later unchanged strict smoke passes on both hosts did not turn the original
failed Actions run green or demonstrate an application/provider regression.
The later deployment failures in runs `41355236397` and `41513087458` were
HTTP `504` responses roughly eight seconds after the METAR request, not
release-header mismatches. Their logs did not preserve response bodies, so they
do not prove whether the proxy timed out or forwarded an upstream `504`.
Production and direct AWC subsequently returned valid `200`
responses. For this distinct transient-timeout case, smoke permits **one**
retry after 60 seconds, within a 90-second total budget. Every attempt must
identify the exact release. Only a `504` with `no-store`, plain-text content,
`nosniff`, no CORS and no `Retry-After` qualifies. The failed body is canceled
and the retry is logged. Any provider retry guidance, wrong/missing release,
other error, or second timeout still fails; a successful response must pass
all existing body and policy checks. This changes neither browser retries nor
the proxy's eight-second deadline and never converts an outage into success.

A final exact-release `504` with the same non-success policy is reported as
`metar-unavailable` only after its bounded body is completely read within the
existing deadline. Status, headers and even timeout text do not prove where the
failure originated. METAR's local invalid-input and unsupported-method probes
run first, without reaching AWC; qualified unavailability then allows the
remaining independent smoke checks to run. Their failures are collected, not
ignored. A downstream failure changes the overall result to `check-failure`.
Other errors still stop normal smoke and explicitly mark later checks not run.

The workflow remains red for `metar-unavailable`. Read the individual check
report and the separate publication/rollback record before deciding what to do.
If every other check passed, investigate METAR availability before assuming a
release rollback is needed: METAR success is still unverified, and no release
regression has been demonstrated. If another check failed or the report is
incomplete, inspect that evidence and retain the normal regression/rollback
procedure. Do not relabel a historical failed run green or repeatedly rerun
live probes without an operational need.

Production deployment credentials exist only in the protected GitHub
`production` environment. This includes `AIRCRAFT_RELAY_AUTH_TOKEN` when
private mode is used. Do not duplicate them in repository secrets, place them
in `.env.local`, or expose them through any `VITE_*` variable.

The deployment workflow supplies the relay token atomically with the exact
Worker deployment through a mode-600 temporary `--secrets-file`, then removes
that file in an `always()` cleanup. A separate `wrangler secret put` is not
safe after a version rollback because Wrangler refuses to mutate a secret when
the latest uploaded version is not the active deployment. If deployment fails
at a standalone secret-configuration step after rollback, update or restore
the canonical workflow rather than changing the active version manually.

## METAR shows unavailable, waiting, or empty

METAR is optional and independent of live traffic. It makes no startup request
and has no periodic poller. First enable may need to load the pinned airport
asset before it can derive explicit ICAO station IDs.

- **Paused until the map shows an eligible view** means weather/local context
  is still updating or exceeds its 100 km boundary. Aircraft may remain live
  independently through 463 km. Zoom in or reduce tilt.
- **Too many qualifying stations** means more than 50 explicit four-letter
  ICAO codes are visible. The app refuses to truncate the station set; zoom in.
- **No qualifying stations** means the reduced large/medium OurAirports
  projection has no explicit ICAO code in the view. It is not a global
  no-weather statement.
- **No current observations returned** is a valid empty AWC result. It does not
  prove station coverage, clear weather, or an airport outage.
- **Waiting** preserves the one-minute session request-start boundary or a
  longer provider `Retry-After`. Theme changes, clustering, and layer
  hide/show do not bypass it.

For a local proxy failure, inspect
`/api/weather/metar?ids=EETN` and confirm Vite or `preview:worker` is serving the
application rather than opening built files directly. The official AWC API does
not permit browser CORS, so pointing `VITE_WEATHER_ENDPOINT` directly at
`aviationweather.gov` is not a supported workaround.

For the Cloudflare boundary:

- `400` means the query was missing, repeated, noncanonical, unsorted,
  duplicated, lowercase, malformed, over 50 stations, or contained another
  parameter;
- `405` means a non-GET request;
- `502` means a network/read failure, redirect, unsafe content type, or
  response-size rejection;
- `504` means the eight-second upstream deadline expired;
- upstream `429` preserves `Retry-After`.

Use **Retry METAR** after the displayed boundary, or **Refresh METAR** when
enabled. A weather failure must not change aircraft/marine status, map health,
camera, search, ports, airports, clustering, or traffic selection. Reports
older than 75 minutes are labeled stale and reports older than 120 minutes are
removed.

METAR/SPECI is observed weather, not a forecast, route, airport board, or
operational status. Enabling it sends visible qualifying ICAO station IDs
through the application host to AWC. Do not infer missing weather from absent
static airport points or an empty response.

## Airport boards are missing, unavailable or rate-limited

Enable the existing AIRPORTS context layer, select an airport with an explicit
ICAO code, then choose **Load board**. Selecting the airport alone makes no
board request. If there is no action, check the deployed browser/Worker
`airport_boards_enabled` input; checked-in defaults are off. Plain Vite preview
does not supply the protected coordinator.

- A disabled Reload usually means the shared snapshot is still inside its
  five-minute cache interval (one minute for empty/unknown results), or a
  provider retry deadline is pending. About this board explains the boundary.
  Nothing retries automatically.
- The allowance is shared app-wide: 400 API units per billing month, two per
  combined board, before other charged work. An exhausted allowance is not
  fixed by refreshing, changing airport, restarting, deleting object state or
  using a paid fallback. Honor the provider's reported reset/`Retry-After`.
- An empty direction means no rows were returned for that window. An
  unavailable direction means coverage/data was not supplied; neither proves
  an airport is closed or the sky is empty.
- Local clocks include date and UTC offset. Revised times may be estimates or
  actual gate/runway times. The cached window is anchored to its original
  request; retrieval age is not a general provider-update time.
- Closing/changing selection, hiding, offline and HISTORY cancel the consumer
  and discard flight rows. Returning does not fetch automatically. Airport
  facts and other live providers remain independent.
- For deployment failures, check only secret presence, flags/binding and
  sanitized responses. Keep `AERODATABOX_RAPIDAPI_KEY` in protected server
  configuration. Never copy it into a URL, issue, screenshot, `VITE_*` variable
  or browser console. Use the existing atomic secrets-file deployment path.

See [the board contract](airport-board-evaluation.md) and the
[compatible rollback procedure](hosting-and-deployment.md#airport-board-activation-and-rollback).

## Aircraft metadata shows unavailable

Aircraft metadata is optional selected-object context. It never controls the
live ADS-B marker, trail, selection, or provider status.

- **No current database record** means the selected ICAO24 address is absent
  from the pinned projection.
- **Registration or type does not match** means live identity evidence conflicts
  with the static record. The app rejects the record rather than guessing that
  an address was not reassigned.
- **Registration is duplicated** means the source contains the same normalized
  registration for multiple aircraft, so the projection marks it ambiguous.
- **Snapshot exceeded its 45-day limit** means the immutable source version
  needs a reviewed refresh. The current version becomes stale only after
  `2026-12-30T08:55:47Z`.
- A timeout, HTTP error, malformed asset, checksum error, or blocked static path
  remains local to the metadata section. Check `index.json` and the selected
  two-hex-prefix shard under `/aircraft-metadata/2026-11-15-v1/`.

Run `npm run check:aircraft-metadata` to validate the committed data without a
network request. Do not edit a deployed immutable version in place or bypass
identity/staleness checks. A refreshed source, schema, generator, or byte set
requires a new output version followed by
`npm run update:aircraft-metadata`.

## Aircraft photo appears in hover but not selected details

For the same exact selected ICAO24, a successful 500 ms hover lookup should
populate the already-open selected-details photo without a second
Planespotters request. The photo appears at the top of details, above any
plausible route and the telemetry facts. Different aircraft identities must
remain isolated.

If the tooltip has the photo but matching details show no photo, confirm the application includes the shared-cache subscription fix,
then record the selected ICAO24, tooltip ICAO24, request count, and whether the
page is a development Strict Mode build. Do not click repeatedly or add a
second request path as a workaround.

## Marine shows unavailable or reconnecting

Digitraffic requires both HTTPS REST and secure WebSocket access. Check:

- `https://meri.digitraffic.fi/api/ais/v1/locations`;
- `https://meri.digitraffic.fi/api/ais/v1/vessels`;
- `wss://meri.digitraffic.fi:443/mqtt`;
- corporate VPN, firewall, privacy extension, or proxy rules that block MQTT
  over WebSockets.

The MQTT client reconnects no more often than every 15 seconds. REST
initialization may still provide a recent snapshot when streaming is
temporarily unavailable, but the status remains honest about a disconnected
live stream.

When the marine supplement is enabled, also inspect the same-origin
`/api/marine/stream` WebSocket and expanded Provider details. It carries only
normalized records; AISStream and Open Waters credentials are never browser
diagnostics. A `PARTIAL` indicator can mean one marine source is unavailable
while the others and aircraft remain usable. Existing vessels age normally;
one source outage must not clear another source's cache.

- A disabled supplement returns `404`; an enabled route without its binding
  returns `503`. Non-upgrade access is not a live-feed test.
- Foreign Origin, URL query parameters and invalid/unrounded subscriptions
  are rejected. Do not loosen those checks to debug a third-party client.
- Reconnect attempts preserve 15-120 second backoff and provider
  `Retry-After`; changing the view must not reset them.
- Capacity and daily-budget messages are real admission states. A daily
  exhaustion frame gives the next UTC boundary; do not reload repeatedly or
  create another object identity to evade it.
- Missing yacht type or length is not permission to infer it or loosen the
  8 m rule. Open Waters REST `seen` can advance for static data; it cannot
  establish a fresh position. Native position events are authoritative.
- Plain Vite development has no supplemental Worker relay. Build with
  `VITE_MARINE_SUPPLEMENT_ENABLED=true` and exercise the actual prepared
  Worker configuration. The installed Miniflare v5 compatibility wrapper
  may fail on `scriptPath` or omit the asset router's user-worker binding;
  local acceptance can load the unchanged compiled module as `script` and
  serve built files through a local `ASSETS` service binding. That harness
  does not prove production asset routing; check the deployed application.

Private history now uses IndexedDB database version 2 to protect new source
records from old readers. If an older deployed client reports a version
error, close it and use the compatible release with the supplement disabled.
Do not delete history as a rollback workaround; the data, consent and epoch
remain in the existing stores.

The 2026-10-05 activation rehearsed this exact recovery path: source
`65eb71bad7b873c7980096f6e92a477e76fd6102`, marine-disabled version
`9091ba27-073f-4bb5-acbb-f2ebe395525d`, rollback run `37247681663`.
It restored 100% of traffic, passed smoke and returned the expected disabled
`404` before the same source was re-enabled. See
[Hosting and Deployment](hosting-and-deployment.md) for current receipts;
older historical binaries are not the primary history-compatible fallback.

## A ship has no reference photo

Photo coverage is best-effort. The bundled fallback contains eight reviewed
vessels and requires a valid exact AIS-reported IMO:

- Tarmo `5352886`;
- Finlandia `9214379`;
- Romantika `9237589`;
- Victoria I `9281281`;
- Viking XPRS `9375654`;
- MSC Magnifica `9387085`;
- Megastar `9773064`;
- MyStar `9892690`.

Other vessels can use Open Waters' dynamic lookup by valid IMO or, if absent,
ordinary MMSI. An MMSI result carries a reassignment/category-match caveat,
not an independently verified hull claim. There is no name, location, class,
sister-ship or generic-image fallback. HISTORY always omits photos; ordinary
hover shorter than 500 ms starts no work. Touch users open selected details.

For a dynamic lookup, inspect `/api/vessel-photos/{number}`. A `200` empty
array is genuine missing coverage. `429` and `503` with Retry-After require
waiting; in particular, Open Waters' 900-second incomplete-result cache must
not be presented as "no photo". A timeout, malformed/oversized response,
unsupported license or disallowed image URL is a local photo failure, not an
AIS outage. Details show no photo or status text for these states; close and
reselect the ship to make one fresh attempt after a failure without a
Retry-After. Hidden/offline tabs cannot start a retry or revive obsolete work.

A valid image loads directly from `thumb.wikimedia.org` or
`upload.wikimedia.org`, with `crossorigin="anonymous"` and no referrer.
Check CSP, actual decoded dimensions and the source-file/artist/license
record. HTTP JSON success alone does not prove a displayed image. Historical
file names can differ from a current AIS name; the lookup uses the reported
number, not a name match.

For a listed vessel, inspect the exact
`/vessel-photos/2026-10-02-v1/imo-{IMO}.jpg` or `.png` request. A missing or
damaged file is a deployment defect, not permission to substitute another
image. Run `npm run check:vessel-photos` to verify the committed directory,
license record, dimensions, byte counts, and SHA-256 without any upstream
request.

Bundled matches make no external media request. Dynamic metadata never goes
directly to Open Waters from the browser, and only validated Commons images
are loaded externally. Versioned vessel-photo files use immutable browser caching but are
excluded from the service-worker shell. If identity or rights evidence is
disputed, remove that exact manifest entry and asset in a new version and
deploy or roll back; do not replace bytes under the existing immutable path.

## Ports show unavailable

The optional Natural Earth layer is independent of live traffic. No port
request occurs until PORTS is enabled. If the control reports an error:

- inspect
  `/ports/natural-earth-v5.1.2-v1/ports.geojson` for HTTP, timeout, body-size,
  UTF-8, JSON, schema, record-count, rank-distribution, or SHA-256 failure;
- run `npm run check:ports` to validate the committed asset without a network
  request;
- confirm deployment preserved the exact versioned path and immutable cache
  header;
- use **Retry ports** after restoring the asset.

A port failure must not change aircraft or marine status, hide traffic, alter
vessel filters, or make the map unavailable. Do not replace a failed asset with
an empty success. Never edit bytes under an existing immutable version path;
update the manifest and choose a new output version.

Natural Earth is generalized and incomplete even when loading succeeds. Missing
Muuga, Paldiski, Porvoo, or another terminal is not a runtime error. The source
warns that some points may be approximate by up to 20 miles, so it is not
appropriate for harbour operations, navigation, port-call inference, or ETA
interpretation.

## Traffic counts are lower than expected

- Pan or zoom out within the supported viewport limit.
- Reset vessel filters or adjust category, navigation, reported-speed, minimum,
  maximum, and unknown-length choices.
- Confirm the relevant layer is enabled.
- Remember that the app filters normalized provider data to the actual visible
  polygon, not only its larger enclosing query circle.
- Provider coverage depends on nearby receivers and current traffic.
- Objects with invalid coordinates are rejected; stale objects are marked and
  expired objects are removed.

Digitraffic vessels without valid AIS reference-point dimensions are retained
by the provider but cannot pass a positive minimum-length filter. Their length
is not guessed. The default remains 50 m with unknown length excluded. A zero
speed is known; the below/at-least-one-knot boundary is exactly 1.852 km/h.
Reserved AIS ship-type subcodes remain unknown rather than being grouped with
defined passenger, cargo, or tanker codes.

Settled pan, zoom, rotation, pitch, Home, and resize changes all update one
sampled full-canvas viewport. Above 100 km the app hides ships and local
context, passes no marine query, and explicitly reports ships paused while
aircraft can remain live. Above 463 km or for unsafe geometry it hides live
traffic and trails and pauses both providers. This is not an empty provider
response. The labelled zoom-out sample described above is only recent local
context, never a complete wider board or feed. Use **Resume ships** to keep the
current center and fit back to the reviewed 100 km framing, or zoom in / reduce
tilt manually. Provider instances retain their cadence, backoff, reconnect,
REST, and metadata boundaries.

If camera movement causes repeated requests, verify that settled updates are
coalesced and that unchanged enclosing queries do not restart provider work.
Theme changes, layer toggles, and selection must not change the query. Marine
viewport changes must not create a new provider instance or bypass the
five-minute REST gate.

## Browser location is not used

The app automatically reads location when permission is already granted or
changes to granted while the page is open. Prompt, denied, unsupported,
insecure, timeout, and unavailable states keep the configured Tallinn fallback
until permission is granted or an explicit attempt succeeds.

- Use HTTPS or localhost.
- Check the browser's site permission and operating-system location setting.
- Permission being allowed only authorizes the request. A cold or delayed
  operating-system position can still exceed the application's bounded lookup
  window. The app allows up to 20 seconds while keeping the current Home usable.
- After changing permission, return to the page; if the browser does not emit a
  permission-change event, use the explicit location action or reload once.
- If the application reports a timeout, dismiss any remaining permission UI,
  keep the current map open, and use the explicit location action to retry.
  Restarting a browser with a pending update can also restore its connection to
  the operating-system location service.
- Treat an approximate result as expected: the app rounds coordinates before
  provider use and never persists them.

A location failure must not disable the map or either traffic provider.

## Place search fails or coordinates are rejected

The Location form distinguishes strict decimal coordinates from named text:

- use `latitude, longitude`, for example `59.437, 24.754`;
- latitude must be from -90 through 90 and longitude from -180 through 180;
- exponent notation, `NaN`, `Infinity`, incomplete pairs, and extra numeric
  segments are rejected;
- repeated dots/signs and broken numeric tokens, such as `59..450, 24.760`,
  `--59.450, 24.760`, or `59.450, ++24.760`, show a local input error without
  calling Photon or changing the current view;
- ordinary names with commas or numbers, such as `Tallinn, Estonia`,
  `Paris, 75000`, and `5th Avenue, New York`, remain place queries.

A valid coordinate pair is rounded locally and never calls Photon. If
coordinates fail while Photon is blocked, correct the local format rather than
waiting for the provider.

Named search occurs only after explicit submit. **No matching places found** is
a successful empty response, not an outage. A temporary-limit message means a
local cooldown or Photon `429` deadline is active; wait for the displayed
deadline and submit manually again. The app never retries search automatically.

For **Place search is unavailable** or a timeout:

- confirm `https://photon.komoot.io/api?q=Tallinn&limit=5` is reachable;
- inspect the browser console and Network panel for CORS, JSON, body-size, or
  provider errors;
- disable a privacy extension, VPN, or corporate filter only if local policy
  permits and it is demonstrably blocking Photon;
- use direct coordinates, Center, or the current map while the service is
  unavailable.

The default endpoint is a direct browser connection. A root-relative
`VITE_GEOCODER_ENDPOINT` requires a separately compatible deployment route;
the checked Cloudflare Worker only proxies aircraft and will return 404 for an
unimplemented geocoder path. Do not add credentials to a `VITE_*` value or
work around CORS by disabling browser security.

Submitted place text appears in the Photon request URL. The app sends it only
on submit, does not send browser Home coordinates for search bias, and does not
persist results. Escape closes current results and returns focus to the input.

## A selected object or trail disappears

Traffic selection is cleared when its layer is hidden, when filtering removes
the object, when the object expires, or when a committed
coordinate/place/Home navigation changes area. That navigation also resets
retained trail points so the app cannot draw a line across unrelated views.
Invalid input and failed search leave the current traffic selection and
history unchanged. Selected trails exist only in memory, contain only provider
observations, and default to 15 minutes and 180 points. Use the Trail controls
to show/hide the selected line or choose 5, 15, 30, or 60 minutes. Each setting
keeps at most 12 points per minute per object, and all trails share a
50,000-point aggregate cap. Increasing the duration cannot restore points that
were already pruned; it collects future observations. Refreshing the page
clears volatile session history, but explicitly enabled private local history
may remain available for playback within its configured bounds.

## Local history is unavailable, full, or not deleting

Private local history is off by default. **ENABLE LOCAL** authorizes only this
browser origin. The status distinguishes initializing, writing, blocked,
stale-tab, quota, deletion, and generic failure states.

- If the database is blocked or this tab is stale, close other LiveTrafficStan
  tabs and use **RETRY LOCAL HISTORY** or reload.
- If quota is full, durable writes stop visibly. Session history and live
  traffic continue. Clear history to delete rows and retry.
- **CLEAR HISTORY** removes volatile and durable observations but keeps the
  opt-in setting. **DISABLE & DELETE** also turns recording off.
- Clear and Disable reject stale queued writes with a recording epoch. If
  deletion fails, the app reports failure rather than claiming success.
- Same-origin tabs receive typed invalidations. Clear removes their volatile
  session history and pending writes before reload; Disable removes pending
  writes. A transient failed batch stays queued and is not silently discarded.
- Quota/write suspension survives passive reloads. Clear is the recovery path
  for quota exhaustion; **RETRY LOCAL HISTORY** retries other visible storage
  failures.
- Browser storage eviction can remove local history. The configured 1/6/24
  hours is a maximum, not a guarantee.

Historical mode is labeled **HISTORY PAUSED** or **HISTORY PLAYING**. Scrubbing
does not query providers or move the live viewport query. Center, coordinate
navigation, a place result, or successful Use Location returns to live before
committing the new view. Manual pan/zoom may stay historical while the separate
live query follows the viewport. Current METAR and third-party aircraft
metadata are intentionally unavailable in history.

After one successful production installation and controlled reload, the
application shell can start cold offline. Live aircraft and marine acquisition
pause through their existing controllers and resume at preserved cadence/
reconnect boundaries when online. IndexedDB playback remains explicitly
historical. External basemap tiles are not cached; the plain local fallback is
not an offline-basemap guarantee.

## The application shell does not install or update

The worker registers only in a production build, secure context, and browser
with Service Worker support. `npm run dev` intentionally has no registration.
Check:

- `/manifest.webmanifest` is JSON with root `id`, `start_url`, and `scope`;
- both versioned PNG icons return successfully;
- `/sw.js` returns JavaScript, `Cache-Control: ... must-revalidate`, and
  `Service-Worker-Allowed: /`;
- the generated shell remains below 4 MiB and every precache response returns
  successfully.

First install does not show **REFRESH APP** and does not claim the already-open
page; reload once after the shell reports ready. A later waiting generation
shows **REFRESH APP**. If activation fails, do not delete caches or unregister
manually until the failed precache request is identified—the active generation
remains usable by design.

At most two `livetrafficstan-shell-*` caches are expected after an update or
rollback. Other origin caches must survive. Provider, map, search, weather,
metadata, port, airport, and history responses must never appear in a shell
cache.

For rollback to a pre-PWA release, deploy `npm run build:pwa-retire` and keep
its `/sw.js` response available. Removing that endpoint immediately strands
dormant registrations. Retirement is complete when the registration and only
the `livetrafficstan-shell-*` caches are gone; preferences and IndexedDB history
must remain.

Port selection is separate. Selecting traffic clears a selected port, selecting
a port clears traffic selection, hiding PORTS or committed navigation clears
the selected port, and an empty map click clears both. Port selection never
creates a traffic trail or a nearby-vessel relationship.

Airport and weather selection use the same mutual-exclusion rule. Hiding their
layer, leaving the eligible station/view set, or committed navigation clears
the corresponding details. Closing a weather detail restores focus to its
bounded list result when present or to the METAR toggle.

## Orbital catalog is unavailable or stale

The scheduled orbital source is controlled by the protected deployment flag.
Current production enables it. A request to:

```text
GET /api/orbits/catalog
```

has these expected states:

- `404` — the deployed orbital catalog flag is off;
- `200` with `X-LiveTrafficStan-Orbital-Source: bootstrap` — no compatible KV
  snapshot exists yet, so the exact-release normalized bootstrap is serving;
- `200` with `X-LiveTrafficStan-Orbital-Source: kv` — a complete scheduled
  snapshot is serving;
- `503` — neither compatible candidate passed validation, or candidates had
  equal retrieval timestamps with different canonical digests.

Check the release SHA, schema, digest, retrieval time, serve time, ETag, and
source headers. Do not diagnose freshness from HTTP `Date` alone: each orbital
record also has its own element epoch.

The expected validator is `W/"<snapshot-sha256>"`. Cloudflare may transform
content encoding at the edge, so a strong origin validator is not stable
across browser encodings. A missing validator or a weak validator whose digest
does not exactly match the payload and digest header is still invalid.

If the first production Cron does not publish:

1. inspect Cloudflare Cron Events for the expected `17 */2 * * *` trigger;
2. compare the last admitted `retrievedAt` second/millisecond with the strict
   two-hour gate. Cron is scheduled by minute, so an event at `00:17:00` can
   truthfully return `not-due` when the prior start was `22:17:35.578`; it
   performs no provider request, and the next `02:17` event is the first
   guaranteed admitted run. Do not manually invoke acquisition to bridge this
   ordinary cadence alignment;
3. verify the deployment summary recorded one exact
   `livetrafficstan-orbital-catalog` namespace ID;
4. inspect the deployed version and require both `ORBITAL_CATALOG` and
   `ORBITAL_CATALOG_COORDINATOR` bindings;
5. verify the protected API token has the required Worker and KV permissions;
6. reproduce with the checked Workers runtime rather than plain Node: Workers
   host functions such as `fetch` are receiver-sensitive and must be called
   through `globalThis`, not as a property of a copied options object;
7. inspect only aggregate status/byte/record/digest evidence; never print raw
   provider bodies;
8. retain the previous snapshot or bootstrap while investigating.

If the active immutable bootstrap will cross the 24-hour browser hard age
before an ordinary repaired Cron can be proven, generate one fresh bounded
snapshot offline into a new never-reused `/orbital-data/<new-version>/`
directory, update the pinned manifest, Worker fallback, and production smoke,
and release normally. Never overwrite a published version, seed KV by hand,
reset the coordinator, or expose an on-demand provider trigger.

Current schema 2 expects catalog ID `celestrak-curated-v1`, key
`orbital:catalog:v2:curated-v1`, immutable path
`/orbital-data/curated-2026-09-30-v1/catalog.json`, and source order
`visual`, `stations`, `weather`, `gnss`, `science`. Run
`npm run check:orbital-catalog` to validate that contract, the
462-record/239,460-byte bootstrap, and the retained schema-1 rollback assets.
A schema mismatch, incomplete per-group join, cross-group conflict,
equal-epoch propagation conflict, timeout, or bound violation is an atomic
refresh failure. A successful refresh must make exactly one v2-key write whose
internal bundle contains current schema 2 and the same-refresh pre-substitution
schema-1 visual body; it must not write the v1 key or perform an eleventh
provider request. A failed final write leaves both prior public
representations. Do not accept a partial union or publish either member alone.

A persisted `301`, other redirect, `403`, or `404` is an intentional blocked
state. Recheck CelesTrak's current endpoint and usage policy before authorizing
a reviewed same-identity recovery; do not repeatedly
invoke the object, delete its storage ad hoc, rotate Cloudflare identity, change
group, or add a proxy/fallback. `429` and readable `5xx Retry-After` guidance
must retain the later next-allowed time. Guidance longer than seven days, or an
outcome-storage failure, intentionally leaves acquisition fail-closed until a
reviewed recovery. Catalog schema 2 does not itself reset admission:
the schema-1 coordinator row retains `lastStartedAt`, in-progress state,
attempt sequence, `Retry-After`/`nextAllowedAt`, terminal block, and cadence.

Both existing catalog GET routes expose bounded read-only producer diagnostics
in `X-LiveTrafficStan-Orbital-Refresh-*` headers. `State` distinguishes
`never-started`, `in-progress`, `stuck`, `blocked`, `idle`, and unavailable diagnostics;
`Blocked-Status`, `Last-Started`, `Next-Allowed`, and the Starlink deadline
headers describe the persisted gate without exposing attempt IDs. `idle`
does not prove that a Cron trigger exists or has run. The maximum-safe-integer
deadline is a fence, not a usable date. Inspection uses the existing named
actor's private GET status method: it makes no provider request, reserves no
attempt, changes no admission row, and cannot clear a lock or terminal block.
Diagnostic failures are explicitly warned and marked unavailable without
altering the valid catalog body, ETag, HTTP status or expiry rules.

An active attempt still fenced at the 90-second refresh deadline is `stuck`.
Later Cron executions report unavailable rather than successful not-due skips,
and log that the committed fence is retained. KV publication or completion
persistence may outlive the upstream deadline. Stuck detection is read-only:
it never expires, unlocks or deletes the fence, changes source deadlines, or
overwrites the last admitted outcome. The original attempt may still finish;
otherwise investigate the unresolved persistence before any reviewed recovery.
An intentional held recovery remains `blocked`, not `stuck`.

`Last-Outcome`, `Last-Outcome-Started`, and `Last-Outcome-Completed` describe
the most recent admitted attempt whose result was recorded, separately from
the admission `State`. Optional `Last-Outcome-Reason`, `-Source`, and `-Status`
identify the bounded application error, fixed GP/SATCAT stage and upstream
HTTP status. `Last-Starlink-Outcome`, `-Reason`, `-Source`, and `-Status`
distinguish Starlink failure from a successful curated publication. These
fields are absent before the first recorded result; an older outcome start
does not describe a newer active attempt. Duplicate/not-due events do not
overwrite it. `Last-Curated-Publication` and `Last-Starlink-Publication`
distinguish fulfilled/rejected KV puts from work not attempted. The retained
last actual Starlink result has separate `Last-Starlink-Started` and
`Last-Starlink-Completed` clocks; a later curated-only failure does not erase
that evidence or turn it into a new Starlink attempt. A `published` receipt
still requires checking the complete
public snapshot and source clocks; `idle` alone is not publication success.
The one overwritten diagnostic lives in the same existing Durable Object,
contains no provider body, arbitrary URL/header, coordinate or attempt ID,
and cannot restart acquisition. It does not enable general Worker URL logs.

The October 16 ordinary receipt established a `visual-gp` timeout exactly at
the application's ten-second deadline, before any publication or due Starlink
work. A timeout without an HTTP status does not establish a ban, quota, CPU
limit, or KV fault. Classified nonterminal curated failures now continue to the
independently due Starlink pair inside the same admitted attempt; no failed
curated bytes are published. A top-level failed curated result may therefore
coexist with `Last-Starlink-Outcome: published` and a fulfilled child put.
Check each source's own clocks and public validation rather than treating
either channel's success or failure as the other's. Global terminal responses,
shared `Retry-After`, physical fences and hard expiry remain unchanged.

The October 14 reviewed amendment is single-use and matches only the completed
October 12 `403` stop. It preserves the actor, previous row, admission sequence,
cadence and actual-Starlink deadline. Only an eligible ordinary Cron can
consume it. `Recovery-State` is `admitted`, `verified`, `held` or `blocked`;
`Recovery-Next-Allowed` preserves finite guidance, and `Last-Failure-Source`
identifies only a fixed group/GP/SATCAT stage. `verified` means both source
preparations validated, not that KV publication succeeded. A held attempt
keeps the main physical fence; a new denial reblocks, and redeployment never
replenishes the amendment. Inspect the complete public catalog and rendered
positions before declaring restoration.

One `403` does not establish a permanent firewall block or its cause. Current
CelesTrak documentation also describes temporary blocks. Do not rotate
identities, change format speculatively, or switch to an unqualified provider.
If this reviewed attempt remains denied, retain the exact fixed stage/status
and obtain evidence for that access problem before authorizing further work.
The browser's **RECHECK** buttons only reread cached data. Expired positions
stay hidden, and unavailable counts must not read zero or **Updating**.

The historical 2026-10-13 investigation observed **blocked/HTTP 403**
from the actual persisted producer state, not a guessed scheduler problem.
The last shared start was `2026-10-12T14:17:53.618Z`, Starlink
`14:17:58.562Z`; both held catalogs subsequently crossed 24-hour expiry.
#457 records that source stop and its reviewed recovery; #454 records app
validation. Switching layers, clearing browser data, changing token or
resetting producer storage is not a legitimate provider-stop recovery.
An expired V2 snapshot can intentionally select compatible V1; do not call
that a negotiation defect or treat either aged body as fresh model coverage.

**Recovery verified on 2026-10-14:** the ordinary `06:17Z` event completed
with the same producer, then published 461 current curated records and the
512-record Starlink sample from 11,100 paired source rows. Public schema/
digest checks and native exact-NORAD selection passed for both sources.
Producer status was `idle`, recovery `verified`, with finite normal
deadlines. See the [full receipt](hosting-and-deployment.md#orbital-source-recovery-and-fresh-production-acceptance-2026-10-14).
The old denial's exact vendor reason is still unknown; no replacement was
needed and future provider availability is not guaranteed.

If an older open tab still shows the old failure, use ordinary **REFRESH APP**
when offered, or reload, then enable ORBITS and recheck the cache if necessary.
Do not delete preferences, permissions or private history. A local view can
have zero current objects even with healthy catalogs; the sample is bounded
and object positions change. If a new producer stop occurs, retain its fixed
source stage/status and preserved deadlines for review. Do not redeploy the
already-consumed amendment or reset storage to replenish it.

Rollback to a target with the orbital flag off must also remove the Cron
through the checked rollback workflow. Do not delete the KV namespace to fix a
trigger mismatch; compatible versions may still need its last complete
snapshot. Do not delete the Durable Object namespace; rollback derives the
target orbital state from Cloudflare version metadata and applies the matching
checked trigger configuration.

The browser feature is implemented separately from this storage boundary.
Aircraft, vessels, weather, search, map, and PWA behavior must remain usable
when the orbital catalog is unavailable.

### A curated refresh reports missing pinned IDs or a low perigee (#616, #683, #735)

`Last-Outcome-Reason` of `Space-Track curated GP records N of M, missing <ids>,
unpinned <ids>` means the fixed GP query returned fewer complete rows than the
pinned reference requires, so nothing was published and the previous snapshot
ages toward its 24-hour hard expiry; ORBITS then says the catalog is too old.
`Space-Track curated GP pinned perigee below 300 km: <ids>` has the same effect:
a complete row set contains a pinned object below the #709 floor. The
completeness check runs first, so a missing-ID diagnostic can hide perigee
failures (#735 found three behind Dragon CRS-35).
The reason names at most three missing IDs plus a count, and Space-Track does
not register every decay at the same moment, so a one-ID diagnostic can hide a
second decayed member that fails the next attempt (#683 found 67687 beside
28485).

Before authoring a reviewed removal:

1. Read each named ID's CelesTrak SATCAT record and require
   `OPS_STATUS_CODE: D` with a `DECAY_DATE`, plus an independent source when
   one exists. Record each response's retrieval time, size and SHA-256.
2. Audit every pinned ID once against CelesTrak's published `satcat.csv`,
   recording its retrieval time, size, row count and SHA-256, and remove every
   decayed member in the same revision so one release repairs the whole set.
3. Keep objects whose element set is merely old pinned. A decay removal needs
   a decay record, not a prediction. Also compute every pinned object's current
   GP mean-motion perigee with the Worker formula, for example from the last
   native snapshot plus fresh public GP rows for candidates, and remove those
   already below 300 km in the same revision. List near-threshold objects in
   the Issue rather than removing them.
4. Publish the change as a new `curated-reference-<date>-vN` id with the original
   `retrievedAt` and `sha256`, and update the pinned id/count tests and docs.

These SATCAT reads are offline review requests, not an application request
path. Do not loosen the completeness rule, expiry or element-age limits, force
acquisition, shorten the cadence or reset the coordinator: the next ordinary
admitted curated attempt after deployment publishes the repaired snapshot.

## STARLINK is unavailable, stale, or shows fewer objects than expected

The bounded Starlink sample is automatically included with ORBITS. There is
no separate STARLINK on/off button. No
`/api/orbits/starlink` request or Starlink worker channel should exist unless
ORBITS, page visibility, and Live mode are effective. Turning ORBITS off
clears orbital selection and tracks. An old saved `starlinkVisible=false` or
shared `starlink=0` must not suppress the sample; all unrelated saved settings,
history and shared navigation are retained. Do not clear site data to migrate.
Existing version-1 storage may still contain the inert field immediately
after an upgrade: hydration does not rewrite it. The next ordinary preference
save removes it. Check that enabling ORBITS includes both channels, rather
than treating the old raw field as an effective switch.

The layer is intentionally bounded, not the full constellation. Current
schema 2 contains exactly 512 records: 128 from each fixed inclination band
`<48`, `48-<60`, `60-<85`, and `>=85` degrees, spread across RAAN and
common-time orbital phase. Predecessor schema 1 contains the released 150
inclination/RAAN systematic records. Use the displayed sample label,
population, shell quotas, and modeled/map/pass counts before diagnosing
missing objects. `S 0`, `S LOADING`, `S UNAVAILABLE`, and a numeric Starlink
count describe only that channel; curated objects may continue working.
Likewise, a curated failure must not hide a working Starlink count.

Check literal `GET /api/orbits/starlink`:

- `404` means the protected Starlink flag or parent orbital flag is off;
- `200` with source `bootstrap` or `kv` is a complete validated sample;
- missing/legacy `Accept` should return schema 1, while the fixed browser
  preference normally returns schema 2;
- during rollout, a combined request may truthfully return fresher schema 1
  while an old schema-2 bootstrap is beyond 24 hours;
- `Vary: Accept` and representation-specific ETags are required;
- `304` must repeat identity/digest/publication/serve/release headers and must
  match the requested representation;
- `503` means no valid candidate or an equal-generation digest conflict.

Do not manually refresh CelesTrak. The separate SQLite admission row permits
one actual GP start per 12 hours, after curated work and subject to the shared
terminal block and `Retry-After`. A failed pair waits for the next normal
window. On a fresh Durable Object, `not-due` through
`2026-10-02T20:40:03Z` is the expected bootstrap-derived guard, not a failed
activation: `/api/orbits/starlink` should still serve the immutable bootstrap
without a CelesTrak request. Inspect aggregate scheduled outcome and the exact
source timestamps; GP retrieval must not follow SATCAT retrieval, and
publication must not precede SATCAT.

The release observer confirmed that expected state after the ordinary
`2026-10-02T12:17Z` event: at `12:17:59.818Z`, source, digest, ETag,
retrieval/publication times, population 11,125, and sample 150 were all the
unchanged bootstrap generation. Treat that result as the pre-boundary control,
not as evidence to trigger acquisition manually.

The first eligible ordinary `22:17Z` event subsequently published normally.
The first strictly post-`22:18Z` observation at `22:19:00.327863Z` returned
`source=kv`, GP retrieval `22:18:01.730Z`, SATCAT retrieval/publication
`22:18:02.211Z`, serve time `22:19:00.626Z`, population 11,125, sample 150,
and digest/weak ETag
`3cd7476fd7d42aed1772a85d4f81c27322c73b088bf58ff217e39454f425f0d7`.
If a future eligible event remains on an older generation, preserve the
last-good snapshot and inspect the shared coordinator outcome, global
`Retry-After`/terminal state, in-progress lock, complete-pair validation, and
final KV write. Do not call the scheduler or provider manually.

The shell-balanced release observed another unchanged window at
`2026-10-03T12:17Z`, then a normal fresh publication at
`2026-10-03T14:17:23.055Z`. Both 150/512-record representations were validated
from KV and survived protected rollback/restoration byte-identically. The
earlier unchanged observation did not justify a forced refresh or a diagnosis
of the coordinator's unobserved admission result.

An enabled 512-record sample can still have zero current points in a smaller
Estonia/southern-Finland view. Wait for the settled viewport and its current
prediction, distinguish modeled/in-map/shown/pass counts, and compare exact
records and modeled time before diagnosing missing markers. The release
observed a correct empty smaller view and, later, six/two shown Starlinks in
desktop/mobile views covering all of Estonia and Finland. The sample is not
the whole constellation and promises no minimum count in every place/time.

If KV is healthy but requests time out, verify the immutable asset binding:
bootstrap fallback must stop within 1.5 seconds and cannot consume the
browser's full five-second deadline. Validate the schema-2 body under the
512 KiB cap, four exact 128-record quotas, canonical order, sampling reference
time, digest, media type, and response headers. If a non-payload Starlink
object displays the flat-panel payload icon, or details show curated
purpose/image, record its NORAD/type/owner and treat that as an
identity-boundary regression.

## ORBITS is empty, paused, or clock invalid

ORBITS starts off and should make no catalog request before explicit enable.
After enable, inspect only the same-origin `/api/orbits/catalog` request; a
browser request to `celestrak.org` is a defect.

An enabled view can truthfully have no shown orbital marker. Check the
collapsed Operations summary and the Orbits counts before diagnosing a
failure:

- **ORBITS · 10 SHOWN (C 8 / S 4) · PASSES C 3 / S 2 ≤90M** means ten unique
  shown NORAD identities, with two identities shared by the current catalogs.
  The source-specific predicted passes are separate, not a unique total;
- **ORBITS · 192 SHOWN · 0 PASSES ≤90M** means schema validation and current
  propagation succeeded, the current zoom tier renders 192 safe exact-filter
  matches inside the map, and the compatible prediction has no future crossing;
- **ORBITS · 75 SHOWN · PASSES UPDATING** means map counts are current while
  the prediction for the latest viewport/filter revision is still pending;
- **ORBITS · MAP COUNTS UNAVAILABLE** means no settled raw map zoom/footprint
  is available; the app does not substitute rounded shared zoom or world tier,
  and selected details must say map display is unavailable rather than claim a
  subset or selected exception;
- **0 SHOWN · 0 IN MAP · 1 PASS ≤90M** means one modeled ground track is
  predicted to cross the safe local footprint even though none is currently
  inside it;
- **VIEW** opens the existing disclosure and focuses the first result without
  another request, automatic selection, or camera movement;
- use the **Nearby** view for in-map objects and crossings, or **Catalog** for
  the complete validated snapshot, including searchable rows labeled
  **Position unavailable**.

For a list of current objects only, open **In view** below desktop Settings or
directly from the mobile dock. Aircraft counts are
individual unexpired observations, even when the map clusters them. Orbits
are current modeled positions, not future passes or optical visibility.
Search is local, pages hold at most 20 rows, and **More** retains full orbital
discovery. An ineligible traffic view says paused/zoom in, while unsafe globe
geometry says in-view counts unavailable. Fading last-local samples are not
counted. Source failure/offline data stays explicitly qualified; a visible
zero requires a usable source/view, not an outage.

The Ships category lists all filtered, unexpired ships in the current viewport,
on 20-row pages. Ships with a usable selected measurement appear first;
unknown, zero and invalid measurements are not guessed or ranked as zero.
Their ships are included last in MMSI order. Unknown-length ships still need
the existing include-unknown-length filter to admit them. **Longest** and **Deepest
draught** are independent rankings, not a tonnage/size score; reported
draught is not water depth or a clearance estimate. Use desktop **More → Find**
or mobile **Find** for ship search; active map filters refine this list too.
A selected ship on another page remains selected without forcing a page change.
Rank changes add no fetch or camera move.

The drawer and its rows must not have competing vertical scroll areas.
Close/Escape returns to the actual visible In view trigger.
Opening another peer must not reopen Settings or move the camera. If a
selected row expires, close-details focus falls back to a visible In view
summary or Settings instead of an offscreen mobile summary.

Interpret the control state before retrying:

- **Loading** — the first strict same-origin read is unfinished.
- **Refreshing** — a complete current snapshot is still displayed while an
  ETag revalidation runs.
- **Stale** — the complete snapshot is older than six hours but below its
  24-hour hard age.
- **Offline** — a fulfilled current-tab snapshot may remain modeled; a cold
  tab has nothing safe to use.
- **Clock unavailable** — the device wall clock differs from the same-origin
  response clock by more than two minutes or later jumped more than 30 seconds.
  Correct the operating-system time and use Retry to obtain a new response
  clock. Do not bypass this guard with the device time.
- **No modeled positions** — the catalog succeeded, but every record was
  outside element-age or physical propagation bounds at the anchored time.
  This is distinct from a network failure.
- **Hidden by this zoom tier** — safe current positions exist but are outside
  the deterministic 192/384/current-all display subset. Zoom or select through
  Catalog; rank-hidden objects must not be map-pickable.
- **Selected exception** — the exact safe selected object remains shown outside
  the current zoom or exact type/source-group subset. A matching zoom exception
  remains inside SHOWN and reduces the hidden count. A filter-excluded
  exception is shown as `+1 SELECTED EXCEPTION` outside matching SHOWN,
  MODELED, and IN MAP totals. This is the sole intentional display exception.
- **No catalog matches** and **matching objects have no safe current
  position** are successful filtered outcomes, not provider failures.
- **Crossing estimate unavailable for this view** — the current footprint is
  partial world-spanning or otherwise unsafe. Current points can remain; use a
  local view for the 90-minute crossing list.
- **Whole world is visible** — all valid current subpoints are already in
  view, so no future crossing rank is claimed.
- **Paused while page hidden** or **Paused during HISTORY** — the dedicated
  propagation worker is intentionally absent. Returning to the visible Live
  view reuses a still-valid tab snapshot without another request before its
  revalidation boundary.

If the catalog returns `200` but no worker starts, verify that the response
uses the exact schema-2 vendor `Accept`, includes `Vary: Accept`, and has
matching schema, digest, ETag, source URLs, and canonical record order. A
default request intentionally returns predecessor schema 1. When negotiated
schema 2 is sourced from KV, default schema 1 must also be a KV candidate with
an equal-or-newer retrieval time; an older static default indicates a broken
publication bundle or candidate selector. A partial `206`, HTML response,
missing header, digest mismatch, oversize body, redirect, or invalid UTF-8 is
rejected rather than rendered.

For rollback smoke, inspect the checked-out target before treating a missing
current export as a deployment failure. A schema-1-only or pre-negotiation
schema-2-only target intentionally has no fixed vendor `Accept`, legacy
validator, or `Vary: Accept`; current smoke must validate its single default
representation with that target's own exports. Only a dual-representation
target receives negotiation and cross-representation checks. Disabled targets
must remain a single `404` check. Do not work around a contract mismatch by
retrying smoke, invoking the provider, changing Cron state, or weakening
rollback protections.

If an installed app reports a missing `orbital.worker-*.js`, use the existing
**Refresh app** flow and verify that `/sw.js`, `index.html`, and the current
hashed assets were deployed atomically. Do not cache `/api/orbits/catalog` or
`/orbital-data/*` in the application shell. The worker asset may be present in
the shell before ORBITS enable, but it must not execute or make a catalog
request until enable.

Hiding ORBITS, committed navigation, or HISTORY clears selection and the
predicted track. Ordinary pan, rotate, pitch, resize, theme, and style changes
should retain selection and make no catalog request. If they do not, record the
same-canvas, source, request, and console evidence before changing provider
configuration.

## Orbital purpose or image is unavailable

Manifest `2026-10-07-v1` retains nine official exact-object descriptions: Hubble, ISS,
Terra, Aqua, Midori II, ALOS-2, Hitomi, XRISM and ACS3. Only Hubble and ISS
have reviewed photographs; description-only records are intentionally useful
without a substitute image. Starlink's general service context is separately
labeled and is not a verified individual mission. Unreviewed exact objects
remain unavailable. Do not add a generic satellite/rocket picture or infer a mission
from the object name, owner, orbit, launch family, or payload.

COSMOS 1953 / NORAD `19210` additionally has **Community context** from
revision-pinned Wikidata CC0 facts. It has no reviewed image or English
individual mission description. The separate community heading and
not-current-operation caveat are intentional, not a failed purpose lookup.
Text works from the compiled bundle without Wikidata/N2YO access. N2YO is an
explicit external reference only; an API key would not supply the missing
paragraph endpoint.

For a reviewed object, confirm current NORAD ID, name, international
designator, and exact SATCAT type still match the manifest. A mismatch fails
closed. Then run:

```bash
npm run check:orbital-enrichment
```

This checks exact source kinds, pinned Wikidata revision/CC0, immutable paths,
NASA provenance, rights notice, file inventory,
dimensions, limits, and SHA-256 without a network request.

Purpose is bundled and should appear offline. The photograph is deliberately
not in the PWA shell and starts only after exact selection. If it fails while
offline, details say so and modeled orbital data remains available. If it
fails online, inspect the same-origin
`/orbital-enrichment/2026-10-07-v1/norad-*.jpg` response for exact `200`,
declared JPEG media type, manifest byte count, and unchanged bytes. The
application verifies SHA-256 before creating a Blob URL and treats a failure
as terminal for the running tab rather than retrying on reselection. A hover
must never contact NASA or request the same-origin asset; a tooltip can reuse
only a validated Blob URL created by selected details earlier in the tab.

The new version retains the previously proven NASA image bytes with
exact 46,716-byte and 48,741-byte lengths plus one-year immutable caching. Any
different bytes, media type, redirect, repeated request, NASA runtime request,
or Service Worker response is a release defect.

## Trains are missing, stale, or show a coverage note

- **"No live train source covers this view."** The view does not overlap
  the Finland, Norway, Boston or Long Island coverage rectangles. This is
  expected elsewhere; no feed is contacted.
- **"Zoom in to see trains."** The view is too large or tilted for the
  safe traffic footprint, the same rule as other traffic.
- **Hidden in HISTORY or a captured view.** Trains are live only.
- **No `Trains:` item in the map credits.** The compact credits name only
  the feeds whose rail-network rectangles overlap the settled view, and only
  while TRAINS is on outside HISTORY and captured views. A view without
  coverage shows none. **Settings → Data credits** always
  names all five feeds and a selected train's details show its exact credit.
- **A source note says it is unavailable.** That source failed, timed out or
  was rate limited. Earlier positions stay until they expire after ten
  minutes, and other sources keep updating. Fintraffic responses can take up
  to 14 s. A `429` waits for `Retry-After` or a back-off of up to 5 min.
- **Dots instead of 3D trains.** A model needs zoom 9 or closer and a course.
  A train without a reported bearing gets one after two positions at least
  30 m apart; a stopped train stays a dot.
- **LIRR lag notice.** The MTA feed timestamp is more than one minute old.
  Locally, `/api/trains/lirr` exists only under `npm run preview:worker`,
  not the Vite dev server.
- **CSP errors.** `public/_headers` `connect-src` must include
  `https://rata.digitraffic.fi`, `https://api.entur.io` and
  `https://api-v3.mbta.com`.

## Configuration fails at startup

Review `.env.local` for:

- non-numeric or out-of-range latitude/longitude;
- malformed endpoint URLs;
- protocol-relative or credential-bearing geocoder URLs;
- `http:` map or REST endpoints where HTTPS is required;
- `ws:` marine endpoints where secure `wss:` is required.

Delete an override to return to the checked-in default. All Vite environment
changes require restarting the development server.

## npm reports cache ownership or EEXIST errors

This is an npm cache problem rather than an application requirement. Use a
writable cache for the install, for example:

```bash
npm install --cache /tmp/livetrafficstan-npm-cache
```

Do not commit the temporary cache or weaken repository permissions to work
around a shared machine cache.

## The built bundle warns about a large chunk

MapLibre is the primary rendering engine and accounts for most of the main
bundle. MQTT is already split into a separate dynamic chunk. The Vite warning
does not make the build invalid; investigate regressions when a change adds
substantial new weight, but do not add a framework or complicated chunking
scheme solely to silence the threshold.

## Attribution is missing

Do not hide MapLibre attribution controls. The application must visibly credit:

- OpenFreeMap, OpenMapTiles, and OpenStreetMap contributors;
- Photon and OpenStreetMap contributors beside the Location control;
- ADSB.lol and ODbL;
- Mictronics aircraft-database and ODC-By 1.0 whenever static aircraft metadata
  is displayed;
- Fintraffic Digitraffic and CC BY 4.0, including the filtering/normalization
  change notice.
- The train feeds (Fintraffic, Entur, MBTA and the MTA) in the compact credits
  while TRAINS is on and the view overlaps their rail networks; elsewhere they
  are expected to be absent there but remain in **Settings → Data credits**
  and in each selected train's details.
- AISStream, Open Waters AIS and original-source credits when the supplement
  is enabled; retain the applicable AISHub, NLOD and volunteer-data terms.
- Natural Earth and its public-domain terms, with generalized/incomplete
  wording for the optional port layer.
- OurAirports and its public-domain terms, with static/non-operational wording.
- NOAA/NWS Aviation Weather Center, source/retrieval time, public-domain caveat,
  and modified observation-not-forecast wording for METAR/SPECI.

Digitraffic is a regional source with an unknown exact coverage boundary;
supplemental global receiver networks are also best effort. A connected
stream and zero ships shown do not prove that a location is covered or
vessel-free.

The Apache License 2.0 source license and project `NOTICE` do not replace these
runtime data obligations.

// Fixture-only acceptance of App's camera/Home owner, not LocationCameraIntent.
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { classifyRequest, runFixtureSmoke } from './smoke-style-reload.mjs'

const WAIT_MS = 30_000
const QUERY = 'Synthetic smoke place'
const PLACE = { latitude: 12.34, longitude: 34.56 }
const COORDINATES = { latitude: 23.45, longitude: 45.67 }
const FIRST_FIX = { latitude: 31.234567, longitude: 51.345678 }
const RETRY_FIX = { latitude: 32.456789, longitude: 52.567891 }
const rounded = ({ latitude, longitude }) => ({
  latitude: Number(latitude.toFixed(3)),
  longitude: Number(longitude.toFixed(3)),
})
// Granted and prompt both ask at startup; denied cannot, so the user retries.
const STARTUP_PHASE = { granted: 'locating', prompt: 'locating', denied: 'error' }

export const classifyLocationRequest = (rawUrl, origin) => {
  let url
  try { url = new URL(rawUrl) } catch { return { kind: 'block' } }
  if (url.origin === 'https://photon.komoot.io' && url.pathname === '/api' &&
      url.searchParams.get('q') === QUERY && url.searchParams.get('limit') === '5' &&
      [...url.searchParams.keys()].length === 2) {
    return { kind: 'fixture', body: {
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [PLACE.longitude, PLACE.latitude] },
        properties: { name: QUERY, osm_type: 'N', osm_id: 1 },
      }],
    } }
  }
  return classifyRequest(rawUrl, origin)
}

// Model the browser's timeout, not an application timer: requestBrowserLocation
// passes timeout to getCurrentPosition. Advancing this clock touches no App,
// MapLibre, provider, Date, performance or animation scheduling.
export const locationBootstrap = () => {
  const permission = new EventTarget()
  permission.state = new URL(location.href).searchParams.get('locationSmokePermission') ?? 'prompt'
  const fixture = { now: 0, requests: [], deliveries: [] }
  // The refusing proxy must not make fixture-only search appear offline.
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => true })
  Object.defineProperty(navigator, 'permissions', { configurable: true, value: {
    query: async ({ name }) => {
      if (name !== 'geolocation') throw new Error(`Unexpected permission: ${name}`)
      return permission
    },
  } })
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
    getCurrentPosition: (success, error, options) => {
      fixture.requests.push({ success, error, options: { ...options }, deadline: fixture.now + options.timeout, timedOut: false })
    },
    watchPosition: () => { throw new Error('Continuous geolocation is forbidden') },
  } })
  fixture.advance = (ms) => {
    fixture.now += ms
    for (const [index, request] of fixture.requests.entries()) {
      if (!request.timedOut && request.deadline <= fixture.now) {
        request.timedOut = true
        fixture.deliveries.push(`timeout:${index}`)
        request.error({ code: 3, message: 'Synthetic timeout' })
      }
    }
  }
  fixture.succeed = (index, coordinates) => {
    fixture.deliveries.push(`success:${index}`)
    fixture.requests[index].success({ coords: { ...coordinates, accuracy: 100 }, timestamp: 0 })
  }
  fixture.fail = (index, code) => {
    fixture.deliveries.push(`error:${index}`)
    fixture.requests[index].error({ code, message: 'Synthetic failure' })
  }
  window.__locationRaceSmoke = fixture
}

const APP_OBSERVERS = `(() => {
  const smoke = window.__styleReloadSmoke
  smoke.locationAppState = () => {
    const container = document.querySelector('.maplibregl-map')
    const key = container && Object.keys(container).find(name => name.startsWith('__reactFiber$'))
    let fiber = key && container[key]
    while (fiber) {
      // Read the rendered App hook state. Never invoke its callbacks or mutate it.
      if (fiber.type?.name === 'App') {
        const state = {}
        let hook = fiber.memoizedState
        while (hook) {
          const value = hook.memoizedState
          if (value?.homeCenter && typeof value.revision === 'number') {
            state.owner = structuredClone(value)
          }
          if (typeof value?.requestedNavigationPending === 'boolean' &&
              typeof value.viewRevision === 'number') {
            state.intent = structuredClone(value)
          }
          hook = hook.next
        }
        return state
      }
      fiber = fiber.return
    }
    return null
  }
  smoke.locationOwner = () => smoke.locationAppState()?.owner
  smoke.locationSnapshot = async () => ({
    ...smoke.locationAppState(),
    camera: (await smoke.snapshot())?.camera,
    view: smoke.locationView(),
  })
  smoke.locationView = () => {
    const container = document.querySelector('.maplibregl-map')
    const key = container && Object.keys(container).find(name => name.startsWith('__reactFiber$'))
    let fiber = key && container[key]
    while (fiber) {
      if (fiber.memoizedProps?.viewCenter) {
        return { center: structuredClone(fiber.memoizedProps.viewCenter), id: fiber.memoizedProps.viewRequestId,
          label: fiber.memoizedProps.viewLabel }
      }
      fiber = fiber.return
    }
    return null
  }
  smoke.locationButton = text => smoke.visibleCenter([...document.querySelectorAll('button')]
    .find(button => button.textContent.trim() === text && button.checkVisibility({ visibilityProperty: true })))
  smoke.findReady = () => {
    const input = document.getElementById('location-search-input')
    const key = input && Object.keys(input).find(name => name.startsWith('__reactFiber$'))
    let fiber = key && input[key]
    while (fiber) {
      if (fiber.type?.name === 'ObjectFind') return fiber.memoizedProps.active && !fiber.memoizedProps.paused
      fiber = fiber.return
    }
    return false
  }
  smoke.flushLocation = () => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)))
})()`

export const runLocationRace = async ({ cdp, origin, helpers }) => {
  const results = []
  const evaluate = (expression) => cdp.evaluate(expression)
  const wait = (expression, label) => evaluate(`window.__styleReloadSmoke.waitFor(() => Boolean(${expression}),
    ${WAIT_MS}, ${JSON.stringify(label)})`)
  const snapshot = () => evaluate('window.__styleReloadSmoke.locationSnapshot()')
  const flush = () => evaluate('window.__styleReloadSmoke.flushLocation()')
  const click = async (point) => {
    assert(point, 'Expected a visible control')
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
      await cdp.send('Input.dispatchMouseEvent', {
        type, ...point, ...(type === 'mouseMoved' ? {} : { button: 'left', clickCount: 1 }),
      })
    }
  }
  const button = async (text) => {
    const expression = `window.__styleReloadSmoke.locationButton(${JSON.stringify(text)})`
    await wait(expression, `${text} control`)
    await click(await evaluate(expression))
  }
  const settings = async () => {
    if (!await evaluate('document.getElementById("traffic-controls-settings-summary")?.parentElement.open')) {
      await click(await evaluate('window.__styleReloadSmoke.settingsSummary()'))
    }
  }
  const settled = () => wait(`window.__styleReloadSmoke.findMap()?.getLayer('style-reload-smoke-background') &&
    !window.__styleReloadSmoke.findMap().isMoving()`, 'settled map')
  const expectCenter = async (expected, label) => {
    await wait(`(() => {
      const map = window.__styleReloadSmoke.findMap()
      const center = window.__styleReloadSmoke.locationView()?.center
      const point = map?.project([${expected.longitude}, ${expected.latitude}])
      return center && !map.isMoving() && Math.abs(center.latitude - ${expected.latitude}) < 1e-8 &&
        Math.abs(center.longitude - ${expected.longitude}) < 1e-8 &&
        point.x > 0 && point.x < map.getCanvas().clientWidth &&
        point.y > 0 && point.y < map.getCanvas().clientHeight
    })()`, label).catch(async error => {
      console.error(JSON.stringify(await evaluate(`(async () => ({
        snapshot: await window.__styleReloadSmoke.locationSnapshot(),
        input: document.getElementById('location-search-input')?.value,
        status: document.querySelector('.location-search__details')?.textContent,
      }))()`)))
      throw error
    })
  }
  const expectHome = (state, coordinates) => {
    assert.deepEqual({
      latitude: state.owner.homeCenter.latitude, longitude: state.owner.homeCenter.longitude,
    }, rounded(coordinates), 'App must retain the rounded session Home')
    assert.equal(state.owner.homeCenter.label, 'Near you')
    assert.equal(state.owner.phase, 'located')
  }
  const succeed = async (index, coordinates) => {
    await evaluate(`window.__locationRaceSmoke.succeed(${index}, ${JSON.stringify(coordinates)})`)
    await flush()
  }
  const center = async (coordinates) => {
    await click(await evaluate('window.__styleReloadSmoke.visibleCenter(document.querySelector(\'[title="Center on session Home"]\'))'))
    await expectCenter(rounded(coordinates), 'Center uses updated session Home')
  }
  const navigate = async (query) => {
    // Native Find, typing and submission exercise the actual React handlers.
    await settings()
    await button('Find objects or places')
    await wait('document.getElementById("location-search-input")?.checkVisibility({ visibilityProperty: true })',
      'Find input')
    await wait('window.__styleReloadSmoke.findReady()', 'active Find owner')
    await click(await evaluate('window.__styleReloadSmoke.visibleCenter(document.getElementById("location-search-input"))'))
    await cdp.send('Input.insertText', { text: query })
    await button('Search')
  }
  const load = async (permission) => {
    const loaded = cdp.waitForEvent(message => message?.method === 'Page.loadEventFired', WAIT_MS, 'scenario load')
    await cdp.send('Page.navigate', { url: `${origin}/?locationSmokePermission=${permission}` })
    await loaded
    await evaluate(helpers)
    await evaluate(APP_OBSERVERS)
    await wait('window.__styleReloadSmoke.locationOwner()?.phase === ' +
      JSON.stringify(STARTUP_PHASE[permission]), 'initial location phase')
    await settled().catch(async error => {
      console.error(JSON.stringify(await evaluate(`(async () => ({
        snapshot: await window.__styleReloadSmoke.locationSnapshot(),
        moving: window.__styleReloadSmoke.findMap().isMoving(),
        zooming: window.__styleReloadSmoke.findMap().isZooming(),
        rotating: window.__styleReloadSmoke.findMap().isRotating(),
      }))()`)))
      throw error
    })
    await evaluate('window.__styleReloadSmoke.rememberOwnership()')
  }
  const request = async (count) => {
    await settings()
    await button('USE LOCATION')
    await wait(`window.__locationRaceSmoke.requests.length === ${count}`, 'one-shot location request')
    assert.deepEqual(await evaluate(`window.__locationRaceSmoke.requests[${count - 1}].options`), {
      enableHighAccuracy: false, timeout: 20_000, maximumAge: 300_000,
    })
  }
  const preserveView = async (before, coordinates, index = 0) => {
    await succeed(index, coordinates)
    const after = await snapshot()
    expectHome(after, coordinates)
    assert.deepEqual(after.camera, before.camera, 'Delayed location must not steal the newer view')
    assert.deepEqual(after.view, before.view, 'Delayed location must not issue another App view request')
    assert.equal(await evaluate('window.__styleReloadSmoke.sameOwnership()'), true)
    await center(coordinates)
    return { cameraPreserved: true, home: rounded(coordinates), centerUsesHome: true }
  }

  for (const kind of ['startup-coordinate', 'requested-coordinate', 'requested-place', 'requested-manual']) {
    await load(kind === 'startup-coordinate' ? 'granted' : 'denied')
    if (kind !== 'startup-coordinate') await request(1)
    else await wait('window.__locationRaceSmoke.requests.length === 1', 'granted startup request')
    if (kind.endsWith('coordinate')) {
      await navigate(`${COORDINATES.latitude}, ${COORDINATES.longitude}`)
      await expectCenter(COORDINATES, 'explicit coordinate navigation')
      assert.equal(await evaluate('window.__locationRaceSmoke.requests.length'), 1)
    } else if (kind.endsWith('place')) {
      await navigate(QUERY)
      const result = `[...document.querySelectorAll('[aria-label="Find matches"] li')]
        .find(row => row.textContent.includes(${JSON.stringify(QUERY)}))?.querySelector('button')`
      await wait(result, 'fixture place result').catch(async error => {
        console.error(await evaluate('document.getElementById("map-tools-panel-find")?.textContent ?? document.body.textContent'))
        throw error
      })
      await click(await evaluate(`window.__styleReloadSmoke.visibleCenter(${result})`))
      await expectCenter(PLACE, 'selected place navigation')
    } else {
      const before = await snapshot()
      assert.match(before.view.label, /^Home:/, 'Manual scenario starts at the session Home')
      assert.equal(before.intent.requestedNavigationPending, true, 'Location navigation must still be pending')
      await evaluate('window.__styleReloadSmoke.findMap().getCanvas().focus({ preventScroll: true })')
      assert.equal(await evaluate('document.activeElement === window.__styleReloadSmoke.findMap().getCanvas()'), true)
      assert.deepEqual(await snapshot(), before, 'Canvas focus must preserve the pre-pan App label and intent')
      // Native keyboard panning exercises TrafficMap's trusted manual input.
      await cdp.send('Input.dispatchKeyEvent', {
        type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight',
        windowsVirtualKeyCode: 39, nativeVirtualKeyCode: 39,
      })
      await cdp.send('Input.dispatchKeyEvent', {
        type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight',
        windowsVirtualKeyCode: 39, nativeVirtualKeyCode: 39,
      })
      await flush()
      await settled()
      const after = await snapshot()
      assert.notDeepEqual(after.camera, before.camera, 'Native manual input must move the camera')
      assert.equal(after.view.label, 'Custom view', 'Native keyboard pan must update the App active location')
      assert.equal(after.intent.requestedNavigationPending, false, 'Native keyboard pan must fence pending location')
      assert(after.intent.viewRevision > before.intent.viewRevision, 'Native keyboard pan must advance camera intent')
    }
    results.push({ kind, ...await preserveView(await snapshot(), FIRST_FIX) })
  }

  // An undecided permission must ask at startup without holding the first view.
  const expectPromptStartup = async () => {
    await load('prompt')
    await wait('window.__locationRaceSmoke.requests.length === 1', 'startup request behind the prompt')
    assert.deepEqual(await evaluate('window.__locationRaceSmoke.requests[0].options'), {
      enableHighAccuracy: false, timeout: 20_000, maximumAge: 300_000,
    })
    const before = await snapshot()
    assert.equal(before.owner.initialReady, true, 'A pending prompt must not hold the first view')
    assert.match(before.view.label, /^Home:/, 'First view starts on the fallback Home')
    assert.equal(before.intent.requestedNavigationPending, false)
    return before
  }

  const accepted = await expectPromptStartup()
  await succeed(0, FIRST_FIX)
  await expectCenter(rounded(FIRST_FIX), 'accepted startup prompt recenters an untouched view')
  expectHome(await snapshot(), FIRST_FIX)
  await center(FIRST_FIX)
  assert.equal(await evaluate('window.__locationRaceSmoke.requests.length'), 1, 'One-shot request only')
  results.push({ kind: 'startup-prompt-accepted', firstViewHeld: false, home: rounded(FIRST_FIX),
    startedOn: accepted.view.label })

  const dismissed = await expectPromptStartup()
  await evaluate('window.__locationRaceSmoke.fail(0, 1)')
  await wait('window.__styleReloadSmoke.locationOwner()?.phase === "error"', 'dismissed prompt')
  const afterDismissal = await snapshot()
  assert.equal(afterDismissal.owner.revision, dismissed.owner.revision, 'Dismissal must not restart the view')
  assert.deepEqual(afterDismissal.owner.homeCenter, dismissed.owner.homeCenter, 'Dismissal keeps fallback Home')
  assert.deepEqual(afterDismissal.camera, dismissed.camera, 'Dismissal keeps the camera')
  assert.deepEqual(afterDismissal.view, dismissed.view, 'Dismissal issues no view request')
  await settings()
  assert.match(await evaluate('document.getElementById("location-status").textContent'), /blocked/)
  await request(2)
  await succeed(1, RETRY_FIX)
  await expectCenter(rounded(RETRY_FIX), 'retry after a dismissed prompt navigates')
  results.push({ kind: 'startup-prompt-dismissed-then-retry', home: rounded(RETRY_FIX),
    deliveries: await evaluate('window.__locationRaceSmoke.deliveries') })

  await load('denied')
  // The denied startup message sits in Settings; open it first so the baseline
  // camera already includes that layout.
  await settings()
  const fallback = await snapshot()
  await request(1)
  await evaluate('window.__locationRaceSmoke.advance(19_999)')
  await flush()
  assert.equal((await snapshot()).owner.phase, 'locating', 'No early timeout')
  await evaluate('window.__locationRaceSmoke.advance(1)')
  await wait('window.__styleReloadSmoke.locationOwner()?.phase === "error"', 'fake-clock timeout')
  const timedOut = await snapshot()
  assert.deepEqual(timedOut.owner.homeCenter, fallback.owner.homeCenter, 'Timeout preserves Home')
  assert.deepEqual(timedOut.camera, fallback.camera, 'Timeout preserves camera')
  assert.match(await evaluate('document.getElementById("location-status").textContent'), /timed out/)
  await request(2)
  await succeed(1, RETRY_FIX)
  await expectCenter(rounded(RETRY_FIX), 'retry navigates to its successful fix')
  const retry = await snapshot()
  expectHome(retry, RETRY_FIX)
  await succeed(0, FIRST_FIX)
  assert.deepEqual(await snapshot(), retry, 'Old callback arriving last must not change Home, revision or camera')
  await center(RETRY_FIX)
  assert.deepEqual(await evaluate('window.__locationRaceSmoke.deliveries'), ['timeout:0', 'success:1', 'success:0'])
  assert.equal(await evaluate('window.__styleReloadSmoke.sameOwnership()'), true)
  results.push({ kind: 'timeout-retry-old-callback', fakeClockMs: 20_000,
    deliveries: ['timeout:0', 'success:1', 'success:0'], home: rounded(RETRY_FIX), centerUsesHome: true })
  return { scenarios: results }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await runFixtureSmoke({
    label: 'location-race-smoke',
    bootstrap: `(${locationBootstrap.toString()})()`,
    classify: classifyLocationRequest,
    scenario: runLocationRace,
  })
}

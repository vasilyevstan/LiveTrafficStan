// Opt-in, fixture-only real-Chrome regression for TrafficMap's actual
// Light -> Dark -> Light MapLibre style reload. See
// docs/development-and-testing.md ("Style reload smoke").
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { access, mkdir, mkdtemp, rm } from 'node:fs/promises'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TOTAL_DEADLINE_MS = 150_000
const WAIT_MS = 30_000
// Matches appConfig aircraft.refreshIntervalMs; the second observation needs it.
const AIRCRAFT_POLL_WAIT_MS = 45_000
const AIRCRAFT_REFRESH_INTERVAL_MS = 20_000
const VIEWPORT = { width: 1280, height: 900 }
const STYLE_ORIGIN = 'https://tiles.openfreemap.org'
const STYLE_PATHS = { light: '/styles/positron', dark: '/styles/dark' }
const MARINE_ORIGIN = 'https://meri.digitraffic.fi'
const MQTT_URL = 'wss://meri.digitraffic.fi:443/mqtt'
const CHROME_EGRESS_HOSTS = new Set([
  'accounts.google.com',
  'www.google.com',
  'www.gstatic.com',
])
const SELECTED_HEX = 'abc5a1'
const OTHER_HEX = 'abc5a2'
const BACKGROUND = { light: '#e4ecef', dark: '#0b1a24' }

const log = (message) => console.log(`[style-reload-smoke] ${message}`)

export const fixtureStyle = (theme) => ({
  version: 8,
  name: `style-reload-smoke-${theme}`,
  glyphs: `${STYLE_ORIGIN}/fonts/{fontstack}/{range}.pbf`,
  sources: {},
  layers: [
    {
      id: 'style-reload-smoke-background',
      type: 'background',
      paint: { 'background-color': BACKGROUND[theme] },
    },
  ],
})

// Two observed positions per aircraft; later polls repeat the second so the
// trail and interpolation settle on observed points only.
export const fixtureAircraft = (center, poll, now) => {
  const step = Math.min(poll, 2) - 1
  const aircraft = [
    [SELECTED_HEX, 'SMOKE1', -0.03, 0.006 + step * 0.012],
    [OTHER_HEX, 'SMOKE2', 0.05, -0.02],
  ].map(([hex, flight, dLon, dLat]) => ({
    hex,
    flight,
    t: 'A320',
    lat: Number((center.latitude + dLat).toFixed(5)),
    lon: Number((center.longitude + dLon).toFixed(5)),
    alt_baro: 12_000,
    gs: 240,
    track: 0,
    seen: 0.4,
    seen_pos: 0.4,
  }))
  return { now, total: aircraft.length, ac: aircraft }
}

export const classifyRequest = (rawUrl, appOrigin) => {
  let url
  try {
    url = new URL(rawUrl)
  } catch {
    return { kind: 'block' }
  }
  if (url.origin === appOrigin) {
    const point = url.pathname.match(
      /^\/api\/aircraft\/v2\/point\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)\/\d+$/,
    )
    if (point) {
      return {
        kind: 'aircraft',
        center: { latitude: Number(point[1]), longitude: Number(point[2]) },
      }
    }
    // Never let Vite or any local proxy reach a provider.
    if (url.pathname.startsWith('/api/')) return { kind: 'block' }
    return { kind: 'app' }
  }
  if (url.origin === STYLE_ORIGIN) {
    if (url.pathname === STYLE_PATHS.light) return { kind: 'style', theme: 'light' }
    if (url.pathname === STYLE_PATHS.dark) return { kind: 'style', theme: 'dark' }
    if (url.pathname.startsWith('/fonts/') && url.pathname.endsWith('.pbf')) {
      return { kind: 'glyphs' }
    }
  }
  if (url.origin === MARINE_ORIGIN) {
    if (url.pathname === '/api/ais/v1/locations') return { kind: 'marine', body: { type: 'FeatureCollection', features: [] } }
    if (url.pathname === '/api/ais/v1/vessels') return { kind: 'marine', body: [] }
  }
  return { kind: 'block' }
}

// Chrome's own Google service traffic (not page traffic) also reaches the
// refusing sink; the app references no Google host, so anything else fails.
export const isBrowserServiceAttempt = (requestLine) => {
  const match = requestLine.match(/^(?:CONNECT ([^\s:]+):443|[A-Z]+ http:\/\/([^\s/:]+)[/:])/)
  const host = (match?.[1] ?? match?.[2])?.toLowerCase()
  return Boolean(host && CHROME_EGRESS_HOSTS.has(host))
}

export const countByHost = (urls) => {
  const counts = {}
  for (const request of urls) {
    let host = 'invalid-url'
    const proxyRequest = request.match(/^(?:CONNECT ([^\s:]+):\d+|[A-Z]+ http:\/\/([^\s/:]+)(?:[:/]|$))/)
    if (proxyRequest) {
      host = proxyRequest[1] ?? proxyRequest[2]
    } else {
      try {
        host = new URL(request).host
      } catch {
        // Keep the placeholder host.
      }
    }
    counts[host] = (counts[host] ?? 0) + 1
  }
  return counts
}

// Installed before any app script: replaces only the configured Digitraffic
// MQTT socket with an in-page MQTT 3.1.1 fixture broker, refuses every other
// non-loopback WebSocket, and exposes the TrafficMap MapLibre instance by
// walking React's fiber from the map container (no production hook).
const PAGE_BOOTSTRAP = (mqttUrl) => {
  const NativeWebSocket = window.WebSocket
  const state = {
    mqtt: { created: 0, open: 0, closed: 0, connects: 0, subscribes: 0 },
    refusedSockets: [],
  }
  window.__styleReloadSmoke = state
  const packetsOf = (bytes) => {
    const packets = []
    let offset = 0
    while (offset < bytes.length) {
      const type = bytes[offset] >> 4
      let multiplier = 1
      let length = 0
      let cursor = offset + 1
      let digit
      do {
        digit = bytes[cursor++]
        length += (digit & 127) * multiplier
        multiplier *= 128
      } while (digit & 128)
      packets.push({ type, body: bytes.subarray(cursor, cursor + length) })
      offset = cursor + length
    }
    return packets
  }
  class FixtureMqttSocket extends EventTarget {
    static CONNECTING = 0
    static OPEN = 1
    static CLOSING = 2
    static CLOSED = 3
    CONNECTING = 0
    OPEN = 1
    CLOSING = 2
    CLOSED = 3
    binaryType = 'arraybuffer'
    bufferedAmount = 0
    extensions = ''
    protocol = 'mqtt'
    readyState = 0
    constructor(url) {
      super()
      this.url = url
      state.mqtt.created += 1
      setTimeout(() => {
        if (this.readyState !== 0) return
        this.readyState = 1
        state.mqtt.open += 1
        this.dispatchEvent(new Event('open'))
      }, 0)
    }
    reply(bytes) {
      setTimeout(() => {
        if (this.readyState !== 1) return
        this.dispatchEvent(new MessageEvent('message', { data: new Uint8Array(bytes).buffer }))
      }, 0)
    }
    send(chunk) {
      const bytes = chunk instanceof ArrayBuffer
        ? new Uint8Array(chunk)
        : new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength)
      for (const packet of packetsOf(bytes)) {
        if (packet.type === 1) {
          state.mqtt.connects += 1
          this.reply([0x20, 0x02, 0x00, 0x00])
        } else if (packet.type === 8) {
          state.mqtt.subscribes += 1
          let topics = 0
          let cursor = 2
          while (cursor < packet.body.length) {
            cursor += 2 + ((packet.body[cursor] << 8) | packet.body[cursor + 1]) + 1
            topics += 1
          }
          this.reply([0x90, 2 + topics, packet.body[0], packet.body[1], ...Array(topics).fill(0)])
        } else if (packet.type === 12) {
          this.reply([0xd0, 0x00])
        } else if (packet.type === 14) {
          this.close()
        }
      }
    }
    close() {
      if (this.readyState === 3) return
      this.readyState = 3
      state.mqtt.closed += 1
      setTimeout(() => this.dispatchEvent(new CloseEvent('close', { code: 1000, wasClean: true })), 0)
    }
  }
  const SmokeWebSocket = function (url, protocols) {
    const target = new URL(url, window.location.href)
    if (target.href === new URL(mqttUrl).href) return new FixtureMqttSocket(target.href)
    if (target.hostname === '127.0.0.1' || target.hostname === 'localhost') {
      return new NativeWebSocket(url, protocols)
    }
    state.refusedSockets.push(target.href)
    throw new DOMException('Blocked by the style reload smoke', 'SecurityError')
  }
  Object.assign(SmokeWebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 })
  SmokeWebSocket.prototype = NativeWebSocket.prototype
  window.WebSocket = SmokeWebSocket

  state.findMap = () => {
    const container = document.querySelector('.maplibregl-map')
    if (!container) return null
    const key = Object.keys(container).find((name) => name.startsWith('__reactFiber$'))
    let fiber = key ? container[key] : null
    while (fiber) {
      let hook = fiber.memoizedState
      for (let index = 0; hook && typeof hook === 'object' && 'next' in hook && index < 1_000; index += 1) {
        const value = hook.memoizedState
        const current = value && typeof value === 'object' && 'current' in value ? value.current : null
        if (current && typeof current.setStyle === 'function' && current.getContainer?.() === container) {
          return current
        }
        hook = hook.next
      }
      fiber = fiber.return
    }
    return null
  }
  state.waitFor = (predicate, timeoutMs, label) => new Promise((resolve, reject) => {
    const deadline = performance.now() + timeoutMs
    const check = async () => {
      let value
      try {
        value = await predicate()
      } catch (error) {
        value = undefined
        state.lastWaitError = String(error)
      }
      if (value) return resolve(value)
      if (performance.now() > deadline) return reject(new Error(`Timed out waiting for ${label}`))
      requestAnimationFrame(() => setTimeout(check, 0))
    }
    check()
  })
}

const PAGE_HELPERS = `(() => {
  const smoke = window.__styleReloadSmoke
  smoke.sourceData = async (map, id) => {
    const source = map.getSource(id)
    return source ? structuredClone(await source.getData()) : null
  }
  smoke.snapshot = async () => {
    const map = smoke.findMap()
    if (!map) return null
    const style = map.getStyle()
    const aircraft = await smoke.sourceData(map, 'traffic-aircraft')
    const trail = await smoke.sourceData(map, 'traffic-trail')
    const center = map.getCenter()
    return {
      styleName: style?.name ?? null,
      styleLoaded: map.isStyleLoaded() === true,
      moving: map.isMoving(),
      theme: document.documentElement.dataset.theme,
      canvasCount: document.querySelectorAll('canvas.maplibregl-canvas').length,
      camera: { lng: center.lng, lat: center.lat, zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() },
      trafficLayers: (style?.layers ?? []).map((layer) => layer.id).filter((id) => id.startsWith('traffic-')),
      background: map.getLayer('style-reload-smoke-background')
        ? map.getPaintProperty('style-reload-smoke-background', 'background-color')
        : null,
      aircraft: aircraft?.features?.map((feature) => ({
        id: feature.properties?.id ?? feature.id,
        selected: feature.properties?.selected === true,
        coordinates: feature.geometry?.coordinates,
      })) ?? null,
      trail: trail?.features?.map((feature) => ({
        type: feature.geometry?.type,
        coordinates: feature.geometry?.coordinates,
      })) ?? null,
      mqtt: { ...smoke.mqtt },
      refusedSockets: [...smoke.refusedSockets],
    }
  }
  smoke.project = (lng, lat) => {
    const point = smoke.findMap().project([lng, lat])
    return { x: point.x, y: point.y }
  }
  smoke.rememberOwnership = () => {
    const map = smoke.findMap()
    smoke.owner = { map, canvas: map.getCanvas(), container: map.getContainer() }
    return true
  }
  smoke.sameOwnership = () => {
    const map = smoke.findMap()
    return Boolean(smoke.owner) && map === smoke.owner.map &&
      map.getCanvas() === smoke.owner.canvas && map.getContainer() === smoke.owner.container &&
      smoke.owner.canvas.isConnected
  }
  smoke.visibleCenter = (element) => {
    if (!element) return null
    element.scrollIntoView({ block: 'center' })
    const rect = element.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : null
  }
  smoke.themeButton = (label) => {
    const group = document.querySelector('[aria-label="Theme and trails"]')
    return smoke.visibleCenter(group && [...group.querySelectorAll('button')]
      .find((candidate) => candidate.textContent.trim() === label))
  }
  smoke.settingsSummary = () => smoke.visibleCenter(document.getElementById('traffic-controls-settings-summary'))
  smoke.webgl = () => {
    const gl = smoke.findMap().getCanvas().getContext('webgl2')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unavailable'
  }
  return true
})()`

const findChrome = async () => {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean)
  for (const candidate of candidates) {
    try {
      await access(candidate)
      return candidate
    } catch {
      // Try the next installed location.
    }
  }
  throw new Error('Installed Chrome not found; set CHROME_PATH')
}

const withTimeout = (promise, timeoutMs, label) => {
  let timer
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`Timed out: ${label}`)), timeoutMs)
    }),
  ]).finally(() => clearTimeout(timer))
}

// Non-loopback traffic that escapes CDP interception is proxied here and
// refused, so it can never reach a provider; any connection fails the smoke.
const startEgressSink = async () => {
  const attempts = []
  const sockets = new Set()
  const server = net.createServer((socket) => {
    sockets.add(socket)
    socket.once('data', (chunk) => {
      attempts.push(chunk.toString('latin1').split('\r\n')[0].slice(0, 200))
      socket.destroy()
    })
    socket.on('error', () => undefined)
    socket.on('close', () => sockets.delete(socket))
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  return {
    port: server.address().port,
    attempts,
    close: () => new Promise((resolve) => {
      for (const socket of sockets) socket.destroy()
      server.close(() => resolve())
    }),
  }
}

const startVite = async (cacheDir) => {
  for (const name of Object.keys(process.env)) {
    if (name.startsWith('VITE_')) delete process.env[name]
  }
  Object.assign(process.env, {
    VITE_AIRCRAFT_PHOTO_ENABLED: 'false',
    VITE_FLIGHT_ROUTE_ENABLED: 'false',
    VITE_AIRPORT_BOARDS_ENABLED: 'false',
    VITE_OBJECT_SHARING_ENABLED: 'false',
    VITE_MARINE_SUPPLEMENT_ENABLED: 'false',
  })
  const { createServer } = await import('vite')
  const { default: react } = await import('@vitejs/plugin-react')
  // configFile:false drops the ADSB.fi/AWC dev proxies; envDir:false ignores
  // local .env overrides so the app uses its default (intercepted) endpoints.
  const server = await createServer({
    root: ROOT,
    configFile: false,
    envDir: false,
    cacheDir: path.join(cacheDir, 'vite'),
    logLevel: 'error',
    clearScreen: false,
    plugins: [react()],
    server: { host: '127.0.0.1', port: 0, strictPort: true, hmr: false, open: false },
  })
  await server.listen()
  const address = server.httpServer.address()
  assert(address && typeof address === 'object', 'Vite did not bind a loopback port')
  return { server, origin: `http://127.0.0.1:${address.port}` }
}

const startChrome = async (chromePath, profileDir, sinkPort, onSpawn) => {
  const child = spawn(chromePath, [
    '--headless=new',
    '--remote-debugging-port=0',
    '--remote-debugging-address=127.0.0.1',
    `--user-data-dir=${profileDir}`,
    `--window-size=${VIEWPORT.width},${VIEWPORT.height}`,
    `--proxy-server=http://127.0.0.1:${sinkPort}`,
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-default-apps',
    '--disable-domain-reliability',
    '--disable-extensions',
    '--disable-sync',
    '--disable-client-side-phishing-detection',
    '--disable-features=OptimizationHints,MediaRouter,Translate,AutofillServerCommunication,SafeBrowsing,NetworkTimeServiceQuerying',
    '--no-pings',
    '--password-store=basic',
    '--use-mock-keychain',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] })
  const exited = new Promise((resolve) => child.once('exit', resolve))
  const runningChrome = { child, exited }
  onSpawn(runningChrome)
  let browserUrl
  try {
    browserUrl = await withTimeout(new Promise((resolve, reject) => {
      let buffer = ''
      child.stderr.on('data', (chunk) => {
        buffer += chunk.toString()
        const match = buffer.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/\S+)/)
        if (match) resolve(match[1])
      })
      child.once('exit', (code) => reject(new Error(`Chrome exited before CDP was ready (${code})`)))
      child.once('error', reject)
    }), WAIT_MS, 'Chrome DevTools endpoint')
  } catch (error) {
    await stopChrome(runningChrome)
    throw error
  }
  child.stderr.resume()
  return { ...runningChrome, endpoint: `http://${new URL(browserUrl).host}` }
}

const stopChrome = async (chrome) => {
  if (!chrome || !chrome.child.pid || chrome.child.exitCode !== null || chrome.child.signalCode) return
  chrome.child.kill('SIGTERM')
  try {
    await withTimeout(chrome.exited, 5_000, 'Chrome exit')
  } catch {
    chrome.child.kill('SIGKILL')
    await withTimeout(chrome.exited, 5_000, 'Chrome forced exit').catch(() => undefined)
  }
}

const connectCdp = async (endpoint) => {
  const targetResponse = await fetch(`${endpoint}/json/new?about:blank`, { method: 'PUT' })
  assert(targetResponse.ok, 'Chrome target creation failed')
  const target = await targetResponse.json()
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await withTimeout(new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', () => reject(new Error('CDP socket failed')), { once: true })
  }), WAIT_MS, 'CDP socket')
  const pending = new Map()
  const listeners = new Set()
  let nextId = 0
  let closed = false
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    if (message.method) {
      for (const listener of [...listeners]) listener(message)
      return
    }
    const entry = pending.get(message.id)
    if (!entry) return
    pending.delete(message.id)
    if (message.error) entry.reject(new Error(`${entry.method}: ${message.error.message}`))
    else entry.resolve(message.result)
  })
  socket.addEventListener('close', () => {
    closed = true
    for (const entry of pending.values()) entry.reject(new Error(`CDP closed during ${entry.method}`))
    pending.clear()
  })
  const send = (method, params = {}, timeoutMs = WAIT_MS) => {
    if (closed) return Promise.reject(new Error(`CDP closed before ${method}`))
    const id = ++nextId
    return withTimeout(new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject, method })
      socket.send(JSON.stringify({ id, method, params }))
    }), timeoutMs, method).finally(() => pending.delete(id))
  }
  const waitForEvent = (predicate, timeoutMs, label) => {
    let listener
    return withTimeout(new Promise((resolve) => {
      if (predicate(undefined)) return resolve(undefined)
      listener = (message) => {
        if (predicate(message)) resolve(message)
      }
      listeners.add(listener)
    }), timeoutMs, label).finally(() => listeners.delete(listener))
  }
  const on = (listener) => listeners.add(listener)
  const evaluate = async (expression, timeoutMs = WAIT_MS) => {
    const result = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    }, timeoutMs + 5_000)
    if (result.exceptionDetails) {
      throw new Error(`Page evaluation failed: ${result.exceptionDetails.exception?.description ?? result.exceptionDetails.text}`)
    }
    return result.result.value
  }
  const close = async () => {
    if (!closed) socket.close()
    await fetch(`${endpoint}/json/close/${target.id}`).catch(() => undefined)
  }
  return { send, waitForEvent, on, evaluate, close }
}

export const runFixtureSmoke = async ({
  bootstrap = '',
  scenario,
  classify = classifyRequest,
  label = 'style-reload-smoke',
  viewport = { ...VIEWPORT, mobile: false },
} = {}) => {
  const evidence = {}
  const cacheRoot = path.join(ROOT, 'node_modules', '.cache')
  await mkdir(cacheRoot, { recursive: true })
  const workDir = await mkdtemp(path.join(cacheRoot, 'style-reload-smoke-'))
  let sink
  let vite
  let chrome
  let startingChrome
  let cdp
  let cleanupPromise
  const cleanup = () => {
    if (cleanupPromise) return cleanupPromise
    cleanupPromise = (async () => {
      await cdp?.close().catch(() => undefined)
      await stopChrome(chrome ?? startingChrome)
      await vite?.server.close().catch(() => undefined)
      await sink?.close().catch(() => undefined)
      await rm(workDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    })()
    return cleanupPromise
  }
  const interrupt = (reason, code = 130) => {
    console.error(`[${label}] FAIL: interrupted by ${reason}`)
    cleanup().finally(() => process.exit(code))
  }
  process.once('SIGINT', interrupt)
  process.once('SIGTERM', interrupt)
  const deadline = setTimeout(() => interrupt(`the ${TOTAL_DEADLINE_MS} ms total deadline`, 1), TOTAL_DEADLINE_MS)

  try {
    const chromePath = await findChrome()
    sink = await startEgressSink()
    vite = await startVite(workDir)
    chrome = await startChrome(
      chromePath,
      path.join(workDir, 'profile'),
      sink.port,
      (started) => { startingChrome = started },
    )
    const version = await (await fetch(`${chrome.endpoint}/json/version`)).json()
    evidence.browser = version.Browser
    evidence.appOrigin = vite.origin
    cdp = await connectCdp(chrome.endpoint)

    const requests = { aircraft: [], style: [], glyphs: 0, marine: [], blocked: [], canceled: [], app: 0 }
    const heldStyles = new Map()
    const holdStyle = new Set()
    let aircraftPoll = 0
    let probeSeen = false
    const fulfill = (requestId, status, body, contentType) => cdp.send('Fetch.fulfillRequest', {
      requestId,
      responseCode: status,
      responseHeaders: [
        { name: 'Content-Type', value: contentType },
        { name: 'Cache-Control', value: 'no-store' },
        { name: 'Access-Control-Allow-Origin', value: '*' },
      ],
      body: Buffer.from(body).toString('base64'),
    })
    const fulfillJson = (requestId, value) => fulfill(requestId, 200, JSON.stringify(value), 'application/json')
    const failures = []
    cdp.on((message) => {
      if (message.method === 'Runtime.exceptionThrown') {
        failures.push(`page exception: ${message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text}`)
      }
      if (message.method !== 'Fetch.requestPaused') return
      const { requestId, request } = message.params
      const route = classify(request.url, vite.origin)
      const at = Date.now()
      let action
      if (request.url.startsWith('https://interception-probe.invalid/')) {
        probeSeen = true
        action = cdp.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' })
      } else if (route.kind === 'app') {
        requests.app += 1
        action = cdp.send('Fetch.continueRequest', { requestId })
      } else if (route.kind === 'aircraft') {
        aircraftPoll += 1
        requests.aircraft.push({ at, poll: aircraftPoll })
        action = fulfillJson(requestId, fixtureAircraft(route.center, aircraftPoll, at))
      } else if (route.kind === 'style') {
        requests.style.push({ at, theme: route.theme })
        const release = () => fulfillJson(requestId, fixtureStyle(route.theme))
        if (holdStyle.has(route.theme)) {
          holdStyle.delete(route.theme)
          heldStyles.set(route.theme, release)
          return
        }
        action = release()
      } else if (route.kind === 'glyphs') {
        requests.glyphs += 1
        action = fulfill(requestId, 200, new Uint8Array(), 'application/x-protobuf')
      } else if (route.kind === 'fixture') {
        action = fulfillJson(requestId, route.body)
      } else if (route.kind === 'marine') {
        requests.marine.push({ at, url: new URL(request.url).pathname })
        action = fulfillJson(requestId, route.body)
      } else {
        requests.blocked.push(request.url.slice(0, 160))
        action = cdp.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' })
      }
      action.catch((error) => {
        // The page may abort a paused request (for example a superseded fetch).
        if (/Invalid InterceptionId/.test(error.message)) requests.canceled.push(request.url.slice(0, 160))
        else failures.push(`interception of ${request.url.slice(0, 160)}: ${error.message}`)
      })
    })

    await cdp.send('Runtime.enable')
    await cdp.send('Page.enable')
    await cdp.send('Network.enable')
    await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] })
    const { width, height, mobile = false, screenWidth, screenHeight } = viewport
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile,
      ...(screenWidth === undefined ? {} : { screenWidth }),
      ...(screenHeight === undefined ? {} : { screenHeight }),
    })
    if (mobile) await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
    // Fail closed: prove interception owns external requests before the app loads.
    const probe = await cdp.evaluate(`fetch('https://interception-probe.invalid/', { cache: 'no-store' })
      .then(() => 'reached', (error) => 'blocked: ' + error.name)`)
    assert(probeSeen && probe.startsWith('blocked'), `External request interception is not active (${probe})`)
    evidence.interceptionProbe = probe

    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(${PAGE_BOOTSTRAP.toString()})(${JSON.stringify(MQTT_URL)});${bootstrap}`,
    })
    const loaded = cdp.waitForEvent((message) => message?.method === 'Page.loadEventFired', WAIT_MS, 'app load')
    await cdp.send('Page.navigate', { url: `${vite.origin}/` })
    await loaded
    await cdp.evaluate(PAGE_HELPERS)

    if (scenario) {
      Object.assign(evidence, await scenario({ cdp, origin: vite.origin, helpers: PAGE_HELPERS }))
      assert.deepEqual(await cdp.evaluate('window.__styleReloadSmoke.refusedSockets'), [])
      assert.deepEqual(sink.attempts.filter((attempt) => !isBrowserServiceAttempt(attempt)), [],
        'Traffic escaped CDP interception')
      assert.deepEqual(failures, [], failures.join('\n'))
      Object.assign(evidence, {
        blockedRequestsByHost: countByHost(requests.blocked),
        canceledInterceptionsByHost: countByHost(requests.canceled),
        refusedBrowserServicesByHost: countByHost(sink.attempts.filter(isBrowserServiceAttempt)),
      })
      console.log(`[${label}] PASS ${JSON.stringify(evidence, null, 2)}`)
      return
    }

    log('waiting for the fixture Light style, first aircraft poll and fixture MQTT subscription')
    await cdp.evaluate(`window.__styleReloadSmoke.waitFor(async () => {
      const smoke = window.__styleReloadSmoke
      const snapshot = await smoke.snapshot()
      return snapshot && snapshot.styleLoaded && snapshot.styleName === 'style-reload-smoke-light' &&
        !snapshot.moving && snapshot.aircraft?.length === 2 && snapshot.mqtt.subscribes === 1
    }, ${WAIT_MS}, 'initial fixture traffic')`, WAIT_MS)
    evidence.webglRenderer = await cdp.evaluate('window.__styleReloadSmoke.webgl()')

    const initial = await cdp.evaluate('window.__styleReloadSmoke.snapshot()')
    const selectedStart = initial.aircraft.find((feature) => feature.id.endsWith(SELECTED_HEX))
    assert(selectedStart, `Fixture aircraft ${SELECTED_HEX} is not in the traffic source`)
    const click = async ({ x, y }) => {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 })
    }
    const markerPoint = (id) => cdp.evaluate(`(async () => {
      const smoke = window.__styleReloadSmoke
      const feature = (await smoke.snapshot()).aircraft.find((candidate) => candidate.id === ${JSON.stringify(id)})
      return smoke.project(feature.coordinates[0], feature.coordinates[1])
    })()`)
    const waitSelected = (id, label) => cdp.evaluate(`window.__styleReloadSmoke.waitFor(async () => {
      const snapshot = await window.__styleReloadSmoke.snapshot()
      const selected = snapshot.aircraft.filter((feature) => feature.selected).map((feature) => feature.id)
      return selected.length === 1 && selected[0] === ${JSON.stringify(id)}
    }, ${WAIT_MS}, ${JSON.stringify(label)})`)

    await click(await markerPoint(selectedStart.id))
    await waitSelected(selectedStart.id, 'native marker selection')
    log(`selected ${selectedStart.id} through native CDP mouse input`)

    await cdp.waitForEvent(() => requests.aircraft.length >= 2, AIRCRAFT_POLL_WAIT_MS, 'second scheduled aircraft poll')
    const secondPollAt = requests.aircraft[1].at
    await cdp.evaluate(`window.__styleReloadSmoke.waitFor(async () => {
      const snapshot = await window.__styleReloadSmoke.snapshot()
      const selected = snapshot.aircraft.find((feature) => feature.id === ${JSON.stringify(selectedStart.id)})
      const trail = snapshot.trail?.find((feature) => feature.type === 'LineString' && feature.coordinates.length >= 2)
      return !snapshot.moving && selected?.selected && trail &&
        Math.abs(selected.coordinates[1] - trail.coordinates.at(-1)[1]) < 1e-9 &&
        Math.abs(selected.coordinates[0] - trail.coordinates.at(-1)[0]) < 1e-9
    }, ${WAIT_MS}, 'selected trail and settled second observation')`)

    const themeButton = async (label) => {
      const expression = `window.__styleReloadSmoke.themeButton(${JSON.stringify(label)})`
      if (!await cdp.evaluate(expression)) {
        const summary = await cdp.evaluate('window.__styleReloadSmoke.settingsSummary()')
        assert(summary, 'The Settings disclosure is not visible')
        await click(summary)
        await cdp.evaluate(`window.__styleReloadSmoke.waitFor(() => ${expression}, ${WAIT_MS}, 'Appearance ${label} button')`)
      }
      return cdp.evaluate(expression)
    }
    // Open Settings before the baseline so the disclosure is not part of the reload window.
    await themeButton('DARK')
    await waitSelected(selectedStart.id, 'selection after opening Settings')
    await cdp.evaluate('window.__styleReloadSmoke.rememberOwnership()')
    const before = await cdp.evaluate('window.__styleReloadSmoke.snapshot()')
    const beforeAircraftRequests = requests.aircraft.length
    const beforeMarine = requests.marine.length
    const windowStartedAt = Date.now()
    assert(before.canvasCount === 1, `Expected one map canvas before reload, found ${before.canvasCount}`)
    assert(before.background === BACKGROUND.light, 'Light fixture style is not the applied style')

    const toggle = async (theme) => {
      const label = theme.toUpperCase()
      const button = await themeButton(label)
      holdStyle.add(theme)
      const paused = cdp.waitForEvent(() => heldStyles.has(theme), WAIT_MS, `${theme} style request`)
      await click(button)
      await paused
      const held = await cdp.evaluate('window.__styleReloadSmoke.snapshot()')
      assert.equal(held.theme, theme, `Document theme did not switch to ${theme} while its style was held`)
      assert.notEqual(held.styleName, `style-reload-smoke-${theme}`, `${theme} style applied before its held response was released`)
      assert.equal(held.canvasCount, 1, `Canvas count changed while ${theme} style was held`)
      await heldStyles.get(theme)()
      heldStyles.delete(theme)
      await cdp.evaluate(`window.__styleReloadSmoke.waitFor(async () => {
        const smoke = window.__styleReloadSmoke
        const snapshot = await smoke.snapshot()
        return snapshot.styleLoaded && snapshot.styleName === 'style-reload-smoke-${theme}' &&
          snapshot.theme === '${theme}' &&
          snapshot.trafficLayers.join() === ${JSON.stringify(before.trafficLayers.join())} &&
          snapshot.aircraft?.length === ${before.aircraft.length} &&
          snapshot.trail?.length === ${before.trail.length}
      }, ${WAIT_MS}, '${theme} style.load reinstallation')`)
      const after = await cdp.evaluate('window.__styleReloadSmoke.snapshot()')
      log(`${theme}: held style request observed pending, released, reinstalled ${after.trafficLayers.length} traffic layers`)
      return after
    }

    const dark = await toggle('dark')
    const light = await toggle('light')
    const windowMs = Date.now() - windowStartedAt
    const owned = await cdp.evaluate('window.__styleReloadSmoke.sameOwnership()')

    assert(windowMs < AIRCRAFT_REFRESH_INTERVAL_MS - 2_000 && Date.now() - secondPollAt < AIRCRAFT_REFRESH_INTERVAL_MS,
      `Reload window ${windowMs} ms overlapped the scheduled aircraft cadence; inconclusive`)
    for (const [name, snapshot] of [['dark', dark], ['light', light]]) {
      assert.equal(snapshot.canvasCount, 1, `${name}: expected one map canvas`)
      assert.deepEqual(snapshot.camera, before.camera, `${name}: camera changed`)
      assert.deepEqual(snapshot.aircraft, before.aircraft, `${name}: aircraft source or selection was not restored`)
      assert.deepEqual(snapshot.trail, before.trail, `${name}: trail source was not restored`)
      assert.deepEqual(snapshot.trafficLayers, before.trafficLayers, `${name}: traffic layers differ`)
      assert.deepEqual(snapshot.mqtt, before.mqtt, `${name}: MQTT fixture connection changed`)
    }
    assert.equal(dark.background, BACKGROUND.dark, 'Dark fixture style was not applied')
    assert.equal(light.background, BACKGROUND.light, 'Light fixture style was not restored')
    assert(owned, 'The MapLibre instance, container or canvas was replaced')
    assert.equal(requests.aircraft.length, beforeAircraftRequests, 'Theme reload issued an aircraft request')
    assert.equal(requests.marine.length, beforeMarine, 'Theme reload issued a marine REST request')
    assert.equal(light.mqtt.created, 1, 'MQTT reconnected or opened a second socket')
    assert.equal(light.mqtt.closed, 0, 'MQTT fixture socket closed')

    const other = light.aircraft.find((feature) => feature.id !== selectedStart.id)
    await click(await markerPoint(other.id))
    await waitSelected(other.id, 'post-reload selection of the other marker')
    await click(await markerPoint(selectedStart.id))
    await waitSelected(selectedStart.id, 'post-reload reselection of the original marker')

    assert.deepEqual(light.refusedSockets, [], `Non-fixture WebSockets were attempted: ${light.refusedSockets}`)
    const refusedBrowserServices = sink.attempts.filter(isBrowserServiceAttempt)
    const escaped = sink.attempts.filter((attempt) => !isBrowserServiceAttempt(attempt))
    assert.deepEqual(escaped, [], `Traffic escaped CDP interception: ${escaped.join(', ')}`)
    assert.deepEqual(failures, [], failures.join('\n'))

    Object.assign(evidence, {
      selected: selectedStart.id,
      camera: before.camera,
      trafficLayers: before.trafficLayers.length,
      trailPoints: before.trail.find((feature) => feature.type === 'LineString').coordinates.length,
      reloadWindowMs: windowMs,
      styleRequests: requests.style.map((entry) => entry.theme).join(' -> '),
      aircraftRequests: requests.aircraft.length,
      marineRestRequests: requests.marine.length,
      glyphRequests: requests.glyphs,
      mqtt: light.mqtt,
      blockedRequestsByHost: countByHost(requests.blocked),
      canceledInterceptionsByHost: countByHost(requests.canceled),
      refusedBrowserServiceConnections: refusedBrowserServices.length,
      refusedBrowserServicesByHost: countByHost(refusedBrowserServices),
      postReloadNativePicks: `${other.id} -> ${selectedStart.id}`,
    })
    console.log(`[style-reload-smoke] PASS ${JSON.stringify(evidence, null, 2)}`)
  } catch (error) {
    console.error(`[${label}] FAIL: ${error.stack ?? error}`)
    console.error(`[${label}] partial evidence ${JSON.stringify(evidence)}`)
    process.exitCode = 1
  } finally {
    clearTimeout(deadline)
    process.off('SIGINT', interrupt)
    process.off('SIGTERM', interrupt)
    await cleanup()
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await runFixtureSmoke()
}

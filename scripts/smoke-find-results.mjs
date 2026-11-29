// Opt-in fixture-only Chrome regression for mobile Find result activation,
// scrolling, and Escape focus restoration.
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { classifyRequest, runFixtureSmoke } from './smoke-style-reload.mjs'

const WAIT_MS = 30_000
const RESULT_COUNT = 20
const START_VIEWPORT = {
  width: 390,
  height: 568,
  screenWidth: 390,
  screenHeight: 568,
  mobile: true,
}

export const fixtureFindAircraft = (center, now) => {
  const aircraft = Array.from({ length: RESULT_COUNT }, (_, index) => {
    const row = Math.floor(index / 5)
    const column = index % 5
    return {
      hex: `f${index.toString(16).padStart(5, '0')}`,
      flight: `FIND${String(index + 1).padStart(2, '0')}`,
      t: 'A320',
      lat: Number((center.latitude + (row - 1.5) * 0.002).toFixed(5)),
      lon: Number((center.longitude + (column - 2) * 0.002).toFixed(5)),
      alt_baro: 12_000,
      gs: 240,
      track: 0,
      seen: 0.4,
      seen_pos: 0.4,
    }
  })
  return { now, total: aircraft.length, ac: aircraft }
}

export const classifyFindRequest = (rawUrl, appOrigin) => {
  const route = classifyRequest(rawUrl, appOrigin)
  return route.kind === 'aircraft'
    ? { kind: 'fixture', body: fixtureFindAircraft(route.center, Date.now()) }
    : route
}

const browserWait = (cdp, condition, label) => cdp.evaluate(
  `window.__styleReloadSmoke.waitFor(async () => ${condition}, ${WAIT_MS}, ${JSON.stringify(label)})`,
  WAIT_MS,
)

const viewportMetrics = (cdp) => cdp.evaluate(`(() => ({
  innerWidth: window.innerWidth,
  innerHeight: window.innerHeight,
  visualWidth: window.visualViewport?.width,
  visualHeight: window.visualViewport?.height,
  screenWidth: window.screen.width,
  screenHeight: window.screen.height,
  compact: document.querySelector('.app-shell')?.classList.contains('app-shell--mobile-workspace'),
}))()`)

const pressKey = async (cdp, key, code, windowsVirtualKeyCode) => {
  for (const type of ['keyDown', 'keyUp']) {
    await cdp.send('Input.dispatchKeyEvent', {
      type, key, code, windowsVirtualKeyCode,
      ...(key === 'Enter' && type === 'keyDown' ? { text: '\r', unmodifiedText: '\r' } : {}),
    })
  }
}

const clickPoint = async (cdp, { x, y }) => {
  for (const type of ['mousePressed', 'mouseReleased']) {
    await cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
  }
}

const openFind = async (cdp) => {
  const point = await browserWait(cdp, `(() => {
    const button = document.getElementById('mobile-find-button')
    if (!button) return false
    const rect = button.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    const hit = document.elementFromPoint(x, y)
    return rect.top >= 0 && rect.bottom <= window.visualViewport.height &&
      (hit === button || button.contains(hit)) ? { x, y } : false
  })()`, 'visible hit-testable Find control')
  await clickPoint(cdp, point)
  await browserWait(cdp,
    `document.querySelector('#traffic-controls-map-tools')?.open === true &&
      document.activeElement?.matches('.object-find input[type="search"]')`,
    'mobile Find panel and input focus')
}

const loadMatches = async (cdp, typeQuery) => {
  if (typeQuery) await cdp.send('Input.insertText', { text: 'FIND' })
  await browserWait(cdp,
    `document.querySelectorAll('.object-find-results[aria-label="Find matches"] > .object-find-result').length === ${RESULT_COUNT}`,
    'twenty local Find results')
}

const scrollToLastResult = async (cdp, height) => {
  const reset = await cdp.evaluate(`(() => {
    const owner = document.querySelector('#traffic-controls-map-tools .control-panel__more-body')
    if (!owner) throw new Error('Find panel scroll owner is missing')
    owner.scrollTop = 0
    const rect = owner.getBoundingClientRect()
    return {
      x: rect.left + Math.min(rect.width / 2, 120),
      y: rect.top + Math.min(rect.height / 2, 100),
      scrollTop: owner.scrollTop,
      scrollHeight: owner.scrollHeight,
      clientHeight: owner.clientHeight,
      overflowY: getComputedStyle(owner).overflowY,
      pageScrollTop: document.scrollingElement.scrollTop,
      hitInsideOwner: owner.contains(document.elementFromPoint(
        rect.left + Math.min(rect.width / 2, 120),
        rect.top + Math.min(rect.height / 2, 100),
      )),
    }
  })()`)
  assert.equal(reset.overflowY, 'auto', `Expected the Find panel to own scrolling at ${height}px`)
  assert(reset.scrollHeight > reset.clientHeight, `Find results do not overflow the panel at ${height}px`)
  assert(reset.hitInsideOwner, `Wheel point does not hit the Find scroll owner at ${height}px`)

  for (let attempt = 0; attempt < 12; attempt += 1) {
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x: reset.x,
      y: reset.y,
      deltaX: 0,
      deltaY: 700,
    })
    await new Promise((resolve) => setTimeout(resolve, 30))
    const reached = await cdp.evaluate(`(() => {
      const owner = document.querySelector('#traffic-controls-map-tools .control-panel__more-body')
      return owner.scrollTop + owner.clientHeight >= owner.scrollHeight - 2
    })()`)
    if (reached) break
  }

  const result = await cdp.evaluate(`(() => {
    const owner = document.querySelector('#traffic-controls-map-tools .control-panel__more-body')
    const root = document.scrollingElement
    const rows = [...document.querySelectorAll('.object-find-results[aria-label="Find matches"] > .object-find-result')]
    const last = rows.at(-1)
    const button = last?.querySelector('button[aria-label^="View aircraft "]')
    const rect = button?.getBoundingClientRect()
    const x = rect ? rect.left + rect.width / 2 : 0
    const y = rect ? rect.top + rect.height / 2 : 0
    const hit = document.elementFromPoint(x, y)
    return {
      rowCount: rows.length,
      lastLabel: last?.querySelector('strong')?.textContent?.trim() ?? '',
      buttonLabel: button?.getAttribute('aria-label') ?? '',
      disabled: button?.disabled ?? true,
      buttonVisible: Boolean(rect && rect.width > 0 && rect.height > 0 &&
        rect.top >= window.visualViewport.offsetTop &&
        rect.bottom <= window.visualViewport.offsetTop + window.visualViewport.height &&
        rect.left >= window.visualViewport.offsetLeft &&
        rect.right <= window.visualViewport.offsetLeft + window.visualViewport.width),
      hitButton: Boolean(button && (hit === button || button.contains(hit))),
      scrollTop: owner.scrollTop,
      scrollHeight: owner.scrollHeight,
      clientHeight: owner.clientHeight,
      pageScrollTop: root.scrollTop,
      buttonRect: rect ? { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right } : null,
      x,
      y,
    }
  })()`)
  assert.equal(result.rowCount, RESULT_COUNT, `Expected all ${RESULT_COUNT} results at ${height}px`)
  assert.match(result.lastLabel, /^FIND\d{2}$/)
  assert(result.scrollTop > reset.scrollTop, `The Find panel did not scroll at ${height}px`)
  assert(result.scrollTop + result.clientHeight >= result.scrollHeight - 2,
    `Wheel input did not reach the bottom of the Find panel at ${height}px`)
  assert.equal(result.pageScrollTop, reset.pageScrollTop)
  assert.equal(result.pageScrollTop, 0, `The document scrolled instead of the Find panel at ${height}px`)
  assert(result.buttonVisible, `The last result button is not visible at ${height}px`)
  assert(result.hitButton, `elementFromPoint does not hit the last result button at ${height}px`)
  assert.equal(result.disabled, false)
  return { ...result, initialScrollTop: reset.scrollTop, overflowY: reset.overflowY }
}

const activateLastResult = async (cdp, result, mode) => {
  const before = await cdp.evaluate(`(async () => ({
    selected: (await window.__styleReloadSmoke.snapshot()).aircraft.filter((feature) => feature.selected).length,
    activations: window.__findResultsSmoke.activations.length,
  }))()`)
  assert.equal(before.selected, 0, 'Activation must start without an existing selection')
  await cdp.evaluate(`(() => {
    window.__findResultsSmoke ??= { activations: [] }
    if (window.__findResultsSmoke.listenerInstalled) return
    document.addEventListener('click', (event) => {
      const button = event.target instanceof Element
        ? event.target.closest('button[aria-label^="View aircraft "]')
        : null
      if (button) window.__findResultsSmoke.activations.push({
        label: button.getAttribute('aria-label'),
        trusted: event.isTrusted,
        detail: event.detail,
      })
    }, true)
    window.__findResultsSmoke.listenerInstalled = true
  })()`)

  if (mode === 'mouse') {
    await clickPoint(cdp, result)
  } else {
    await cdp.evaluate(`document.elementFromPoint(${result.x}, ${result.y})?.closest(
      'button[aria-label^="View aircraft "]',
    )?.focus()`)
    assert.equal(await cdp.evaluate(
      `document.activeElement?.getAttribute('aria-label')`), result.buttonLabel)
    await pressKey(cdp, 'Enter', 'Enter', 13)
  }

  try {
    await browserWait(cdp,
      `window.__findResultsSmoke.activations.length === ${before.activations + 1}`,
      `${mode} native result activation`)
  } catch (error) {
    const diagnostics = await cdp.evaluate(`(() => ({
      activations: window.__findResultsSmoke.activations,
      activeId: document.activeElement?.id,
      activeLabel: document.activeElement?.getAttribute('aria-label'),
      hit: document.elementFromPoint(${result.x}, ${result.y})?.outerHTML?.slice(0, 400),
      findOpen: document.getElementById('traffic-controls-map-tools').open,
    }))()`)
    throw new Error(`${error.message}; ${JSON.stringify(diagnostics)}`, { cause: error })
  }
  const clicked = await cdp.evaluate('window.__findResultsSmoke.activations.at(-1)')
  assert.equal(clicked.trusted, true)
  assert.equal(clicked.label, result.buttonLabel)
  assert.equal(clicked.detail, mode === 'mouse' ? 1 : 0)
  const hex = `f${(Number(result.lastLabel.slice(4)) - 1).toString(16).padStart(5, '0')}`
  await browserWait(cdp,
    `((await window.__styleReloadSmoke.snapshot())?.aircraft ?? [])
      .filter((feature) => feature.selected && feature.id.endsWith(${JSON.stringify(hex)})).length === 1`,
    'selected aircraft after result activation')
  const selected = await cdp.evaluate(`(async () => (await window.__styleReloadSmoke.snapshot()).aircraft
    .filter((feature) => feature.selected).map((feature) => feature.id))()`)
  assert.equal(selected.length, 1)
  return { activation: clicked, selected }
}

const visibleOwnerFocus = async (cdp, height) => {
  const focus = await browserWait(cdp, `(() => {
    const active = document.activeElement
    const owner = document.getElementById('traffic-controls-map-tools-summary')
    const rect = owner.getBoundingClientRect()
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
    if (active !== owner) return false
    return {
      activeId: active.id,
      activeLabel: active.textContent.trim(),
      ownerVisible: owner.checkVisibility({ visibilityProperty: true }) &&
        rect.width > 0 && rect.height > 0 && rect.top >= 0 &&
        rect.bottom <= window.visualViewport.height && rect.left >= 0 &&
        rect.right <= window.visualViewport.width,
      ownerHitTested: hit === owner || owner.contains(hit),
      ownerFocused: true,
    }
  })()`, `visible disclosure owner focus at ${height}px`)
  assert.equal(focus.ownerVisible, true, JSON.stringify(focus))
  assert.equal(focus.ownerHitTested, true, JSON.stringify(focus))
  return focus
}

const closeFindWithEscape = async (cdp, result, height) => {
  await cdp.evaluate(`document.elementFromPoint(${result.x}, ${result.y})?.closest(
    'button[aria-label^="View aircraft "]',
  )?.focus()`)
  assert.equal(await cdp.evaluate(`document.activeElement?.getAttribute('aria-label')`), result.buttonLabel)
  assert.equal(await cdp.evaluate(`document.getElementById('traffic-controls-map-tools').open`), true)
  await pressKey(cdp, 'Escape', 'Escape', 27)
  await browserWait(cdp,
    `document.querySelector('#traffic-controls-map-tools')?.open === false`,
    `Escape closes Find at ${height}px`)
  const focus = await visibleOwnerFocus(cdp, height)
  await browserWait(cdp, `document.getElementById('mobile-find-button').getAttribute('aria-expanded') === 'false'`,
    'Find control collapsed state')
  return { ...focus, expanded: false }
}

const closeSelectedWithEscape = async (cdp, height) => {
  await browserWait(cdp, `(() => {
    const close = [...document.querySelectorAll('.details-panel__close')]
      .find((button) => button.checkVisibility({ visibilityProperty: true }) && button.getClientRects().length)
    if (!close) return false
    close.focus({ preventScroll: true })
    return document.activeElement === close
  })()`, 'selected inspector Escape target')
  await pressKey(cdp, 'Escape', 'Escape', 27)
  await browserWait(cdp, `(await window.__styleReloadSmoke.snapshot()).aircraft
    .filter((feature) => feature.selected).length === 0`, 'Escape clears selected aircraft')
  return visibleOwnerFocus(cdp, height)
}

const checkViewport = async (cdp, height, typeQuery) => {
  await openFind(cdp)
  await loadMatches(cdp, typeQuery)
  const result = await scrollToLastResult(cdp, height)
  const findFocusAfterEscape = await closeFindWithEscape(cdp, result, height)
  const activations = []
  for (const mode of ['mouse', 'keyboard']) {
    await openFind(cdp)
    await loadMatches(cdp, false)
    const lastResult = await scrollToLastResult(cdp, height)
    const activation = await activateLastResult(cdp, lastResult, mode)
    const focusAfterEscape = await closeSelectedWithEscape(cdp, height)
    activations.push({ mode, ...activation, focusAfterEscape })
  }
  return {
    ...await viewportMetrics(cdp),
    scrollOwner: 'control-panel__more-body',
    lastResult: result,
    findFocusAfterEscape,
    activations,
  }
}

export const runFindResultsSmoke = async ({ cdp }) => {
  await browserWait(cdp,
    `(await window.__styleReloadSmoke.snapshot())?.aircraft?.length === ${RESULT_COUNT}`,
    'fixture aircraft loaded')
  await cdp.evaluate(`window.__findResultsSmoke = { activations: [], listenerInstalled: false }`)

  const initialMetrics = await viewportMetrics(cdp)
  assert.equal(initialMetrics.innerWidth, 390)
  assert.equal(initialMetrics.innerHeight, 568)
  assert.equal(initialMetrics.visualHeight, 568)
  assert.equal(initialMetrics.screenHeight, 568)
  assert.equal(initialMetrics.compact, true)

  const initial = await checkViewport(cdp, 568, true)

  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 517,
    screenWidth: 390,
    screenHeight: 568,
    deviceScaleFactor: 1,
    mobile: true,
  })
  await browserWait(cdp,
    `window.visualViewport?.height === 517 &&
      document.querySelector('.app-shell')?.classList.contains('app-shell--mobile-workspace')`,
    '517px visual viewport')
  const reducedMetrics = await viewportMetrics(cdp)
  assert.equal(reducedMetrics.innerWidth, 390)
  assert.equal(reducedMetrics.innerHeight, 517)
  assert.equal(reducedMetrics.visualWidth, 390)
  assert.equal(reducedMetrics.visualHeight, 517)
  assert.equal(reducedMetrics.screenWidth, 390)
  assert.equal(reducedMetrics.screenHeight, 568)
  const reduced = await checkViewport(cdp, 517, false)
  return {
    viewports: [initial, reduced],
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await runFixtureSmoke({
    label: 'find-results-smoke',
    viewport: START_VIEWPORT,
    classify: classifyFindRequest,
    scenario: runFindResultsSmoke,
  })
}

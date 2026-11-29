import { describe, expect, it } from 'vitest'
import {
  classifyRequest,
  countByHost,
  fixtureAircraft,
  fixtureStyle,
  isBrowserServiceAttempt,
} from './smoke-style-reload.mjs'

const APP = 'http://127.0.0.1:5173'

describe('style reload smoke routing', () => {
  it('fulfils only the fixture aircraft, style, glyph and Digitraffic REST routes', () => {
    expect(classifyRequest(`${APP}/api/aircraft/v2/point/59.44/24.75/30`, APP)).toEqual({
      kind: 'aircraft',
      center: { latitude: 59.44, longitude: 24.75 },
    })
    expect(classifyRequest(`${APP}/src/main.tsx`, APP)).toEqual({ kind: 'app' })
    expect(classifyRequest('https://tiles.openfreemap.org/styles/positron', APP)).toEqual({
      kind: 'style',
      theme: 'light',
    })
    expect(classifyRequest('https://tiles.openfreemap.org/styles/dark', APP)).toEqual({
      kind: 'style',
      theme: 'dark',
    })
    expect(
      classifyRequest('https://tiles.openfreemap.org/fonts/Noto%20Sans/0-255.pbf', APP).kind,
    ).toBe('glyphs')
    expect(classifyRequest('https://meri.digitraffic.fi/api/ais/v1/locations', APP).kind).toBe(
      'marine',
    )
  })

  it('blocks every other app API path and external host', () => {
    for (const url of [
      `${APP}/api/weather/metar?ids=EFHK`,
      `${APP}/api/orbits/catalog`,
      `${APP}/api/aircraft/v2/hex/abc5a1`,
      'https://opendata.adsb.fi/api/v3/lat/59/lon/24/dist/10',
      'https://photon.komoot.io/api?q=x',
      'https://tiles.openfreemap.org/planet/20240101/1/1/1.pbf',
      'https://meri.digitraffic.fi/api/ais/v1/vessels/230000000',
      'not a url',
    ]) {
      expect(classifyRequest(url, APP)).toEqual({ kind: 'block' })
    }
  })

  it('treats only the observed Chrome service hosts as refused browser traffic', () => {
    expect(isBrowserServiceAttempt('CONNECT accounts.google.com:443 HTTP/1.1')).toBe(true)
    expect(isBrowserServiceAttempt('CONNECT www.google.com:443 HTTP/1.1')).toBe(true)
    expect(isBrowserServiceAttempt('CONNECT www.gstatic.com:443 HTTP/1.1')).toBe(true)
    expect(isBrowserServiceAttempt('CONNECT opendata.adsb.fi:443 HTTP/1.1')).toBe(false)
    expect(isBrowserServiceAttempt('CONNECT content-autofill.googleapis.com:443 HTTP/1.1')).toBe(
      false,
    )
    expect(isBrowserServiceAttempt('CONNECT evilgoogle.com:443 HTTP/1.1')).toBe(false)
    expect(isBrowserServiceAttempt('GET http://meri.digitraffic.fi/ HTTP/1.1')).toBe(false)
  })

  it('counts blocked URLs by host', () => {
    expect(countByHost([
      'https://a.test/1',
      'https://a.test/2',
      'CONNECT clients2.google.com:443 HTTP/1.1',
      'CONNECT clients2.google.com:443 HTTP/1.1',
      'bad',
    ])).toEqual({
      'a.test': 2,
      'clients2.google.com': 2,
      'invalid-url': 1,
    })
  })
})

describe('style reload smoke fixtures', () => {
  it('uses source-free distinct Light and Dark styles', () => {
    const light = fixtureStyle('light')
    const dark = fixtureStyle('dark')
    expect(light.sources).toEqual({})
    expect(light.name).not.toBe(dark.name)
    expect(light.layers[0].paint['background-color']).not.toBe(
      dark.layers[0].paint['background-color'],
    )
  })

  it('moves only the selected aircraft between the first two observed polls', () => {
    const center = { latitude: 59.44, longitude: 24.75 }
    const [first, second, third] = [1, 2, 3].map((poll) => fixtureAircraft(center, poll, 0).ac)
    expect(second[0].lat).not.toBe(first[0].lat)
    expect(second[1]).toEqual(first[1])
    expect(third).toEqual(second)
  })
})

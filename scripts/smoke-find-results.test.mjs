import { describe, expect, it } from 'vitest'
import { classifyFindRequest, fixtureFindAircraft } from './smoke-find-results.mjs'

describe('Find result smoke isolation', () => {
  it('creates twenty distinct local aircraft matching the smoke query', () => {
    const fixture = fixtureFindAircraft({ latitude: 12.34, longitude: 56.78 }, 1_700_000_000_000)
    expect(fixture.total).toBe(20)
    expect(new Set(fixture.ac.map((aircraft) => aircraft.hex)).size).toBe(20)
    expect(fixture.now).toBe(1_700_000_000_000)
    expect(fixture.ac.map((aircraft) => aircraft.flight)).toEqual(
      Array.from({ length: 20 }, (_, index) => `FIND${String(index + 1).padStart(2, '0')}`),
    )
    expect(fixture.ac.at(-1).hex).toBe('f00013')
    expect(fixture.ac.every((aircraft) =>
      Math.abs(aircraft.lat - 12.34) <= 0.0031 && Math.abs(aircraft.lon - 56.78) <= 0.0041)).toBe(true)
  })

  it('fulfills only the existing fixture aircraft route and keeps other requests fail-closed', () => {
    const origin = 'http://127.0.0.1:5173'
    const aircraft = classifyFindRequest(`${origin}/api/aircraft/v2/point/12.34/56.78/10`, origin)
    expect(aircraft.kind).toBe('fixture')
    expect(aircraft.body.total).toBe(20)
    expect(aircraft.body.ac[0].lat).toBeCloseTo(12.337)
    expect(classifyFindRequest('https://photon.komoot.io/api?q=FIND', origin)).toEqual({ kind: 'block' })
    expect(classifyFindRequest(`${origin}/api/orbits/catalog`, origin)).toEqual({ kind: 'block' })
  })

  it('does not permit malformed or external lookalike fixture URLs', () => {
    const origin = 'http://127.0.0.1:5173'
    for (const url of [
      'not a URL',
      'https://opendata.adsb.fi/api/aircraft/v2/point/12.34/56.78/10',
      `${origin}/api/aircraft/v2/point/NaN/56.78/10`,
      `${origin}/api/aircraft/v2/point/12.34/56.78/10/extra`,
      `${origin}/api/unknown`,
    ]) {
      expect(classifyFindRequest(url, origin)).toEqual({ kind: 'block' })
    }
  })
})

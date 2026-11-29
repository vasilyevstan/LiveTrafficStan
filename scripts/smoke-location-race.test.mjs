import { afterEach, describe, expect, it, vi } from 'vitest'
import { classifyLocationRequest, locationBootstrap } from './smoke-location-race.mjs'

afterEach(() => vi.unstubAllGlobals())

describe('location race smoke isolation', () => {
  it('allows only the exact synthetic Photon query without coordinate bias', () => {
    const origin = 'http://127.0.0.1:5173'
    const route = classifyLocationRequest(
      'https://photon.komoot.io/api?q=Synthetic+smoke+place&limit=5', origin,
    )
    expect(route.kind).toBe('fixture')
    expect(route.body.features[0].geometry.coordinates).toEqual([34.56, 12.34])
    for (const url of [
      'https://photon.komoot.io/api?q=other&limit=5',
      'https://photon.komoot.io/api?q=Synthetic+smoke+place&limit=5&lat=1',
      'https://photon.komoot.io/api?q=Synthetic+smoke+place&limit=5&limit=5',
      'https://photon.komoot.io/api/?q=Synthetic+smoke+place&limit=5',
      'https://opendata.adsb.fi/api/v3/lat/1/lon/2/dist/10',
      `${origin}/api/orbits/catalog`,
      'invalid',
    ]) {
      expect(classifyLocationRequest(url, origin)).toEqual({ kind: 'block' })
    }
  })

  it('supplies a permission fixture and a deterministic browser timeout with late callback delivery', async () => {
    const navigator = {}
    const window = {}
    vi.stubGlobal('navigator', navigator)
    vi.stubGlobal('window', window)
    vi.stubGlobal('location', { href: 'http://127.0.0.1/' })
    locationBootstrap()
    expect((await navigator.permissions.query({ name: 'geolocation' })).state).toBe('prompt')
    const fixture = window.__locationRaceSmoke
    const first = { success: vi.fn(), error: vi.fn() }
    const retry = { success: vi.fn(), error: vi.fn() }
    const options = { timeout: 20_000, maximumAge: 300_000, enableHighAccuracy: false }
    navigator.geolocation.getCurrentPosition(first.success, first.error, options)
    fixture.advance(19_999)
    expect(first.error).not.toHaveBeenCalled()
    fixture.advance(1)
    expect(first.error).toHaveBeenCalledExactlyOnceWith({ code: 3, message: 'Synthetic timeout' })
    navigator.geolocation.getCurrentPosition(retry.success, retry.error, options)
    fixture.succeed(1, { latitude: 32.456789, longitude: 52.567891 })
    fixture.succeed(0, { latitude: 31.234567, longitude: 51.345678 })
    expect(retry.success).toHaveBeenCalledTimes(1)
    expect(first.success).toHaveBeenCalledTimes(1)
    expect(retry.error).not.toHaveBeenCalled()
    expect(fixture.deliveries).toEqual(['timeout:0', 'success:1', 'success:0'])
    expect(() => navigator.geolocation.watchPosition()).toThrow('Continuous geolocation is forbidden')
  })
})

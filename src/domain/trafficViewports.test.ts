import { describe, expect, it } from 'vitest'
import { APP_CONFIG } from '../config/appConfig'
import { aircraftQueryRadiusNauticalMiles } from '../providers/aircraft/adsbFiProvider'
import { assessTrafficViewport } from './viewport'
import {
  trafficQueryForViewport,
  trafficViewportScopes,
} from './trafficViewports'

const longitudeAtKm = (kilometers: number) =>
  (kilometers / 6_371) * (180 / Math.PI)

const assess = (radiusKm: number) =>
  assessTrafficViewport(
    {
      center: { latitude: 0, longitude: 0 },
      perimeter: [
        { latitude: 0.01, longitude: -0.01 },
        { latitude: 0, longitude: longitudeAtKm(radiusKm) },
        { latitude: -0.01, longitude: -0.01 },
        { latitude: 0, longitude: -0.02 },
      ],
      pitchDegrees: 0,
    },
    {
      coordinatePrecision: 3,
      maximumRadiusKm: APP_CONFIG.map.maximumAircraftViewportRadiusKm,
    },
  )

describe('traffic viewport scopes', () => {
  it('uses the configured 100 km marine and 463 km aircraft boundaries', () => {
    const marineMaximumRadiusKm = APP_CONFIG.map.maximumViewportRadiusKm
    const aircraftMaximumRadiusKm =
      APP_CONFIG.map.maximumAircraftViewportRadiusKm
    const epsilonKm = 0.01
    const below100 = trafficViewportScopes(
      assess(marineMaximumRadiusKm - epsilonKm),
      marineMaximumRadiusKm,
    )
    expect(below100.eligibility).toBe('eligible')
    expect(trafficQueryForViewport(below100.marine)?.radiusKm)
      .toBeLessThanOrEqual(marineMaximumRadiusKm)

    const at100 = trafficViewportScopes(
      assess(marineMaximumRadiusKm),
      marineMaximumRadiusKm,
    )
    expect(trafficQueryForViewport(at100.aircraft)?.radiusKm).toBe(100.001)
    expect(trafficQueryForViewport(at100.marine)?.radiusKm)
      .toBe(marineMaximumRadiusKm)

    const over100 = trafficViewportScopes(
      assess(marineMaximumRadiusKm + epsilonKm),
      marineMaximumRadiusKm,
    )
    expect(over100.eligibility).toBe('eligible')
    expect(trafficQueryForViewport(over100.aircraft)?.radiusKm)
      .toBeGreaterThan(marineMaximumRadiusKm)
    expect(trafficQueryForViewport(over100.marine)).toBeNull()

    const below463 = trafficViewportScopes(
      assess(aircraftMaximumRadiusKm - epsilonKm),
      marineMaximumRadiusKm,
    )
    expect(below463.eligibility).toBe('eligible')
    expect(trafficQueryForViewport(below463.aircraft)?.radiusKm)
      .toBeLessThan(aircraftMaximumRadiusKm)

    const at463 = trafficViewportScopes(
      assess(aircraftMaximumRadiusKm),
      marineMaximumRadiusKm,
    )
    const aircraftQuery = trafficQueryForViewport(at463.aircraft)
    expect(aircraftQuery?.radiusKm).toBe(aircraftMaximumRadiusKm)
    expect(
      aircraftQueryRadiusNauticalMiles(aircraftQuery?.radiusKm ?? 0),
    ).toBe(250)
    expect(trafficQueryForViewport(at463.marine)).toBeNull()

    const above463 = trafficViewportScopes(
      assess(aircraftMaximumRadiusKm + epsilonKm),
      marineMaximumRadiusKm,
    )
    expect(above463).toEqual({
      aircraft: null,
      marine: null,
      eligibility: 'ineligible',
    })
  })

  it('keeps a transiently unassessed viewport distinct from confirmed ineligibility', () => {
    expect(trafficViewportScopes(null, APP_CONFIG.map.maximumViewportRadiusKm))
      .toEqual({
        aircraft: null,
        marine: null,
        eligibility: 'unassessed',
      })
  })

  it('fails closed for discontinuous geometry without creating either query', () => {
    const assessment = assessTrafficViewport(
      {
        center: { latitude: 0, longitude: 0 },
        perimeter: [
          { latitude: 1, longitude: -1 },
          { latitude: 1, longitude: 1 },
          { latitude: -1, longitude: 1 },
          { latitude: -1, longitude: -1 },
        ],
        pitchDegrees: 0,
        surfaceIsContinuous: false,
      },
      {
        coordinatePrecision: 3,
        maximumRadiusKm: APP_CONFIG.map.maximumAircraftViewportRadiusKm,
      },
    )
    expect(
      trafficViewportScopes(
        assessment,
        APP_CONFIG.map.maximumViewportRadiusKm,
      ),
    ).toEqual({
      aircraft: null,
      marine: null,
      eligibility: 'ineligible',
    })
  })
})

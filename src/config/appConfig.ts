import type { ProjectionSpecification, SkySpecification } from 'maplibre-gl'
import type { StaticAircraftMetadataProviderConfig } from '../providers/aircraftMetadata/staticAircraftMetadataProvider'
import type { PlanespottersPhotoProviderConfig } from '../providers/aircraftPhoto/planespottersPhotoProvider'
import type { StaticAirportsProviderConfig } from '../providers/airports/staticAirportsProvider'
import type { StaticPortsProviderConfig } from '../providers/ports/staticPortsProvider'
import type { AwcMetarProviderConfig } from '../providers/weather/awcMetarProvider'
import type { AdsbLolFlightRouteProviderConfig } from '../providers/flightRoute/adsbLolFlightRouteProvider'
import type { OrbitalCatalogProviderConfig } from '../providers/orbital/orbitalCatalogProvider'
import type { StarlinkCatalogProviderConfig } from '../providers/orbital/starlinkCatalogProvider'
import type { OrbitalPropagationLimits } from '../workers/orbitalProtocol'
import type { OrbitalDisplayLimits } from '../domain/orbitalDiscovery'
import {
  DEFAULT_TRAIL_PREFERENCES,
  TRAIL_DURATION_OPTIONS_MINUTES,
} from '../domain/trailPreferences'
import aircraftMetadataSource from './aircraftMetadataSource.json'
import airportsSource from './airportsSource.json'
import portsSource from './portsSource.json'
import type { AppCenter } from '../domain/geo'
import { MARINE_STREAM_CONFIG } from './marineStreamConfig'
import { VESSEL_PHOTO_CONFIG } from './vesselPhotoConfig'
import { AIRPORT_BOARD_CONFIG } from './airportBoardConfig'

export type { AppCenter } from '../domain/geo'
export { MARINE_STREAM_CONFIG } from './marineStreamConfig'
export { VESSEL_PHOTO_CONFIG } from './vesselPhotoConfig'
export { AIRPORT_BOARD_CONFIG } from './airportBoardConfig'
export { DISCOVERY_CONFIG } from './discoveryConfig'
export { OBJECT_SHARE_CONFIG } from './objectShareConfig'
export { ORBITAL_REFRESH_STATUS_CONFIG } from './orbitalRefreshStatusConfig.js'

export const LOCAL_MAP_TOOLS_CONFIG = {
  maximumPitchDegrees: 0.5,
  scaleMaximumWidthPx: 100,
  scaleMaximumRelativeError: 0.005,
  scalePixelAllowancePx: 1,
  rulerMaximumGeometryPoints: 128,
  rulerArcStepDegrees: 0.05,
  rulerCenterClearancePx: 120,
} as const

export const MOBILE_WORKSPACE_CONFIG = {
  maximumWidthPx: 760,
  coarseLandscapeMaximumWidthPx: 1024,
  coarseLandscapeMaximumHeightPx: 480,
} as const

export const FIND_VIEW_RADIUS_KM = {
  aircraft: 25,
  vessel: 20,
  airport: 40,
  port: 40,
  place: 50,
  orbital: 1_500,
} as const

export const LIGHT_MAP_SKY = {
  'sky-color': '#b7d5ed',
  'horizon-color': '#e1edf4',
  'fog-color': '#e1edf4',
  'sky-horizon-blend': 0.6,
  'horizon-fog-blend': 0.3,
  'fog-ground-blend': 0.2,
} satisfies SkySpecification

export const ORBITAL_VIEW_CONFIG = {
  initialLookPitchDegrees: 72,
  maximumLookPitchDegrees: 79,
  nativeMaximumPitchDegrees: 80,
  nativeMinimumFieldOfViewDegrees: 0.1,
  nativeMaximumFieldOfViewDegrees: 150,
  earthFrameFraction: 0.85,
  earthAtmosphereBlend: 1,
  minimumTravelSpeedKmPerSecond: 0.00001,
  interpolationDelayMs: 1_000,
  pointerDegreesPerPixel: 0.2,
  keyboardStepDegrees: 6,
  readinessTimeoutMs: 5_000,
} as const

// Aircraft view eye: observed positions only, presented about one aircraft cadence behind.
export const AIRCRAFT_VIEW_CONFIG = {
  initialLookPitchDegrees: 76,
  interpolationDelayMs: 20_000,
  maximumInterpolationGapMs: 60_000,
  // MapLibre 6.10 vertical-perspective draws nothing once zoom - log2(cos(latitude))
  // passes about 16.65 (measured at 1, 41 and 60 degrees); keep a small margin.
  // Eyes that need more than this are drawn on the Mercator map instead (see MAP_PROJECTION_CONFIG).
  maximumDrawableGlobeZoom: 16.55,
} as const

export const EARTH_DAY_NIGHT_CONFIG = {
  timeStepMs: 60_000,
  textureSize: 512,
  transitionDegrees: 12,
  fullOpacityMaximumZoom: 3.5,
  maximumZoom: 5,
} as const

export interface FreshnessThresholds {
  staleAfterMs: number
  expireAfterMs: number
}

export interface AppConfig {
  center: AppCenter
  vesselLengthPresetsMeters: readonly number[]
  defaultVesselLengthMeters: number
  map: {
    lightStyleUrl: string
    darkStyleUrl: string
    homeViewRadiusKm: number
    maximumViewportRadiusKm: number
    maximumAircraftViewportRadiusKm: number
    touchHitTolerancePx: number
    clustering: {
      radiusPx: number
      minimumPoints: number
      maximumZoom: number
    }
  }
  navigation: {
    coordinatePrecision: number
    viewportSettleMs: number
    northResetToleranceDegrees: number
    northResetDurationMs: number
    geolocationTimeoutMs: number
    geolocationMaximumAgeMs: number
  }
  geocoder: {
    endpointBaseUrl: string
    resultLimit: number
    maximumQueryLength: number
    requestCooldownMs: number
    timeoutMs: number
    rateLimitFallbackMs: number
    cacheMaxEntries: number
    cacheTtlMs: number
  }
  aircraft: FreshnessThresholds & {
    endpointBaseUrl: string
    refreshIntervalMs: number
    rateLimitBackoffMaxMs: number
  }
  aircraftMetadata: StaticAircraftMetadataProviderConfig
  aircraftPhoto: PlanespottersPhotoProviderConfig & {
    enabled: boolean
    cacheMaxEntries: number
    cacheTtlMs: number
    hoverDelayMs: number
    rateLimitFallbackMs: number
  }
  vesselPhoto: typeof VESSEL_PHOTO_CONFIG
  flightRoute: AdsbLolFlightRouteProviderConfig & {
    enabled: boolean
    cacheMaxEntries: number
    cacheTtlMs: number
    rateLimitFallbackMs: number
    rateLimitBackoffMaxMs: number
  }
  airports: StaticAirportsProviderConfig
  airportBoards: typeof AIRPORT_BOARD_CONFIG & { enabled: boolean }
  objectSharing: { enabled: boolean }
  ports: StaticPortsProviderConfig
  weather: FreshnessThresholds &
    AwcMetarProviderConfig & {
      requestCooldownMs: number
    }
  orbital: OrbitalCatalogProviderConfig &
    OrbitalPropagationLimits & {
      revalidationIntervalMs: number
      staleAfterMs: number
      expireAfterMs: number
      positionIntervalMs: number
      predictionRefreshIntervalMs: number
      maximumClockSkewMs: number
      maximumWallClockJumpMs: number
      display: Omit<OrbitalDisplayLimits, 'maximumRecords'>
      discovery: {
        maximumQueryLength: number
        pageSize: number
      }
      sourceName: string
      sourceWebsiteUrl: string
      sourceUsagePolicyUrl: string
    }
  starlink: StarlinkCatalogProviderConfig &
    OrbitalPropagationLimits & {
      revalidationIntervalMs: number
      staleAfterMs: number
      expireAfterMs: number
      positionIntervalMs: number
      predictionRefreshIntervalMs: number
      maximumClockSkewMs: number
      maximumWallClockJumpMs: number
      discovery: {
        maximumQueryLength: number
        pageSize: number
      }
      sourceName: string
      sourceWebsiteUrl: string
      sourceUsagePolicyUrl: string
    }
  marine: FreshnessThresholds & {
    supplementEnabled?: boolean
    restBaseUrl: string
    mqttUrl: string
    mqttConnectTimeoutMs: number
    mqttReconnectPeriodMs: number
    metadataRefreshIntervalMs: number
    queryRestRefreshIntervalMs: number
    restLookbackMs: number
    snapshotFlushIntervalMs: number
  }
  trail: {
    durationOptionsMinutes: readonly number[]
    defaultDurationMinutes: number
    pointsPerMinute: number
    maxTotalPoints: number
  }
  history: {
    sessionRetentionMs: number
    sessionMaxRecords: number
    sessionMaxLogicalBytes: number
    sampleIntervalMs: number
    durableMaxRecords: number
    durableMaxLogicalBytes: number
    pendingWriteMaxRecords: number
    pendingWriteMaxLogicalBytes: number
    writeBatchRecords: number
    maintenanceIntervalMs: number
    playbackPublishIntervalMs: number
    aircraftTrailGapMs: number
    vesselTrailGapMs: number
  }
  saved: {
    maxEntries: number
    maxMovingEntriesPerKind: number
    maxActivityEntries: number
    maxLabelLength: number
    maxRecordBytes: number
    maxDocumentBytes: number
  }
  interpolationDurationMs: number
}

export const DEFAULT_MAP_STYLE_URLS = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
} as const

export const BASEMAP_DETAIL_CONFIG = {
  landcoverMinimumZoom: 5,
  landuseMinimumZoom: 9,
  urbanMaximumZoom: 24,
  railwayMinimumZoom: 10,
  majorRoadNamesMinimumZoom: 11,
  minorRoadNamesMinimumZoom: 13,
  pathNamesMinimumZoom: 14.5,
  landmarkMinimumZoom: 12,
  landmarkMaximumRank: 3,
  buildingsMinimumZoom: 14.5,
  buildingsFullHeightZoom: 15.5,
  unknownBuildingHeightMeters: 5,
  maximumBuildingHeightMeters: 1_000,
  reliefVisibleByDefault: true,
  reliefTileTemplate: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
  reliefSourceMaximumZoom: 7,
  reliefMinimumZoom: 4,
  reliefMaximumZoom: 14,
  reliefExaggeration: 0.45,
} as const

export const WEB_ANALYTICS_CONFIG = {
  enabled: true,
  origin: 'https://trackstan.xyz',
  scriptUrl: 'https://static.cloudflareinsights.com/beacon.min.js',
  siteToken: '482d2c4fae7d4140bf13a9f0411f7f88',
}

export const MAP_PROJECTION_CONFIG = {
  automaticProjection: { type: 'globe' } satisfies ProjectionSpecification,
  // Fixed-sphere projection: aircraft eye zooms fall in Auto's globe-to-Mercator band.
  capturedAircraftProjection: { type: 'vertical-perspective' } satisfies ProjectionSpecification,
  // Low aircraft eyes: the globe cannot draw them, and Mercator is flat and exact at that scale.
  capturedLowEyeProjection: { type: 'mercator' } satisfies ProjectionSpecification,
  surfaceMarginPx: 1,
  surfaceRoundTripTolerancePx: 0.01,
} as const

export const ZOOM_TRAFFIC_CONTEXT_CONFIG = {
  minimumZoom: 3,
  fullOpacityZoom: 7,
  maximumOpacity: 0.85,
  maximumAgeMs: 2 * 60_000,
  maximumPointsPerKind: 12,
  minimumSeparationPx: 64,
} as const

export { TRAIN_CONFIG } from './trainConfig'

export const TRAFFIC_MODEL_CONFIG = {
  assetDeadlineMs: 10_000,
  maximumAssetBytes: 128 * 1024,
  maximumTrianglesPerModel: 600,
  // Thin 3D silhouettes need more screen space than the outlined flat icons.
  minimumScreenSizePx: {
    aircraft: 40,
    vessel: 34,
    orbital: 28,
    featuredOrbital: 40,
    starlink: 30,
    train: 48,
  },
  minimumVesselLengthMeters: 2,
  maximumVesselLengthMeters: 500,
  // While the screen floor enlarges a hull or train, trade length for beam
  // (same area) so overview models stay at or below these length-to-beam ratios.
  vesselOverviewMaximumLengthToBeam: 3.5,
  trainOverviewMaximumLengthToBeam: 3,
  // Match the quantized globe surface depth without moving model geometry.
  globeDepthOffsetUnits: -4,
  vesselGlobeDepthOffsetUnits: -8,
  trainGlobeDepthOffsetUnits: -8,
  // Re-anchor relative-to-center packing before float32 offsets lose precision.
  maximumReferenceDriftPx: 100_000,
  maximumReferenceDriftWorlds: 0.25,
} as const

export const BATHYMETRY_CONFIG = {
  tileOrigin: 'https://tiles.emodnet-bathymetry.eu',
  tileVersion: '2020',
  regionalValueUrl: 'https://ows.emodnet-bathymetry.eu/wms',
  globalValueUrl: 'https://wms.gebco.net/mapserv',
  maximumTileZoom: 12,
  tileSize: 256,
  maximumTileBytes: 512 * 1_024,
  tileCacheEntries: 32,
  tileCacheMs: 30 * 60_000,
  minimumLabelZoom: 10,
  minimumLabelSeparationPx: 160,
  maximumLabels: 12,
  maximumConcurrentValues: 2,
  maximumValueBytes: 16 * 1_024,
  requestTimeoutMs: 8_000,
  valueCacheEntries: 128,
  valueCacheMs: 20 * 60_000,
  rateLimitFallbackMs: 60_000,
  maximumDepthMeters: 12_000,
  coordinatePrecision: 4,
  regionalAreas: [
    { west: -36, south: 15, east: 43, north: 90 },
    { west: -70, south: 11, east: -60, north: 19 },
  ],
} as const

export const JOURNEY_CONFIG = {
  maximumObservedPoints: 1_000,
  maximumGeometryPoints: 4_096,
  maximumArcPoints: 128,
  arcStepDegrees: 2,
  minimumRouteToleranceKm: 50 * 1.852,
  routeDistanceToleranceRatio: 0.2,
  maximumFitLongitudeSpan: 160,
  maximumFitLatitude: 85.05112878,
  maximumFitZoom: 12,
  fitMarginPx: 20,
  minimumFitSizePx: 80,
  marineHistoryOrigin: 'https://ais.openwaters.io',
  marineHistoryWindowMs: 24 * 60 * 60_000,
  marineHistoryMaximumBytes: 256 * 1_024,
  marineHistoryTimeoutMs: 10_000,
  marineHistoryCacheEntries: 8,
  marineHistoryCacheMs: 5 * 60_000,
  marineHistoryRetryMs: 60_000,
  marineHistoryMaximumCredits: 16,
  marineHistoryMaximumCreditLength: 1_024,
  portnetOrigin: 'https://meri.digitraffic.fi',
  portnetTimeoutMs: 10_000,
  portnetMaximumBytes: 512 * 1_024,
  portnetMaximumCalls: 64,
  portnetMaximumAreas: 64,
  portnetMaximumReferences: 512,
  portnetEstimatedHorizonMs: 7 * 24 * 60 * 60_000,
  marineNetworkPath: '/marine-routes/searoute-4fc696c5/water-network.json',
  marineNetworkSha256: '78382d18434927b04d289d84294a8a3c3268e1d4f7cd3a873eaa1ba98c6cc771',
  marineNetworkMaximumBytes: 640 * 1_024,
  marineNetworkMaximumFeatures: 4_000,
  marineNetworkMaximumCoordinates: 15_000,
  marineNetworkMaximumNodes: 7_000,
  marineNetworkTimeoutMs: 5_000,
  marineNetworkMaximumSnapKm: 5,
  marineNetworkMaximumRoutePoints: 512,
} as const

const DEFAULTS = {
  latitude: 59.437,
  longitude: 24.7536,
  lightMapStyleUrl: DEFAULT_MAP_STYLE_URLS.light,
  darkMapStyleUrl: DEFAULT_MAP_STYLE_URLS.dark,
  geocoderEndpoint: 'https://photon.komoot.io/api',
  aircraftEndpoint: '/api/aircraft',
  aircraftPhotoEndpoint:
    'https://api.planespotters.net/pub/photos/hex',
  flightRouteEndpoint:
    'https://vrs-standing-data.adsb.lol/routes',
  weatherEndpoint: '/api/weather/metar',
  starlinkEndpoint: '/api/orbits/starlink',
  marineRestEndpoint: 'https://meri.digitraffic.fi',
  marineMqttEndpoint: 'wss://meri.digitraffic.fi:443/mqtt',
} as const

const ORBITAL_PROPAGATION_LIMITS: OrbitalPropagationLimits = {
  maximumElementAgeMs: 14 * 24 * 60 * 60_000,
  maximumFutureElementMs: 10 * 60_000,
  maximumAltitudeKm: 100_000,
  predictionHorizonMs: 90 * 60_000,
  predictionStepMs: 30_000,
  maximumDetailedResults: 20,
  trackDurationMs: 15 * 60_000,
  maximumTrackPoints: 31,
  predictionChunkSize: 8,
}

const readBoolean = (
  env: Record<string, string | undefined>,
  name: string,
  fallback: boolean,
) => {
  const value = env[name]?.trim()
  if (!value) return fallback
  if (value === 'true') return true
  if (value === 'false') return false
  throw new Error(`${name} must be "true" or "false"`)
}

const readNumber = (
  env: Record<string, string | undefined>,
  name: string,
  fallback: number,
  minimum: number,
  maximum: number,
) => {
  const rawValue = env[name]?.trim()
  if (!rawValue) return fallback

  const value = Number(rawValue)
  if (!Number.isFinite(value) || value < minimum || value > maximum) {
    throw new Error(
      `${name} must be a number between ${minimum} and ${maximum}; received "${rawValue}"`,
    )
  }

  return value
}

const readEndpoint = (
  env: Record<string, string | undefined>,
  name: string,
  fallback: string,
  protocols: readonly string[],
) => {
  const value = env[name]?.trim() || fallback
  if (value.startsWith('/')) return value.replace(/\/+$/, '')

  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new Error(`${name} must be a valid URL or root-relative path`)
  }

  if (!protocols.includes(parsed.protocol)) {
    throw new Error(`${name} must use one of: ${protocols.join(', ')}`)
  }

  return value.replace(/\/+$/, '')
}

const readPublicEndpoint = (
  env: Record<string, string | undefined>,
  name: string,
  fallback: string,
) => {
  const value = env[name]?.trim() || fallback
  if (value.startsWith('//')) {
    throw new Error(`${name} must not use a protocol-relative URL`)
  }
  if (value.startsWith('/')) return value.replace(/\/+$/, '')

  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new Error(`${name} must be a valid HTTPS URL or root-relative path`)
  }

  if (parsed.protocol !== 'https:') {
    throw new Error(`${name} must use HTTPS`)
  }
  if (parsed.username || parsed.password) {
    throw new Error(`${name} must not include URL credentials`)
  }

  return value.replace(/\/+$/, '')
}

const readSameOriginEndpoint = (
  env: Record<string, string | undefined>,
  name: string,
  fallback: string,
) => {
  const value = env[name]?.trim() || fallback
  if (value.startsWith('//')) {
    throw new Error(`${name} must not use a protocol-relative URL`)
  }
  if (!value.startsWith('/')) {
    throw new Error(`${name} must use a root-relative same-origin path`)
  }

  const baseUrl = new URL('https://livetrafficstan.invalid')
  const parsed = new URL(value, baseUrl)
  if (
    parsed.origin !== baseUrl.origin ||
    parsed.search ||
    parsed.hash ||
    parsed.pathname === '/'
  ) {
    throw new Error(
      `${name} must be a root-relative path without a query or fragment`,
    )
  }
  return parsed.pathname.replace(/\/+$/, '')
}

export const createAppConfig = (
  env: Record<string, string | undefined>,
): AppConfig => {
  const center = {
    latitude: readNumber(env, 'VITE_CENTER_LATITUDE', DEFAULTS.latitude, -90, 90),
    longitude: readNumber(
      env,
      'VITE_CENTER_LONGITUDE',
      DEFAULTS.longitude,
      -180,
      180,
    ),
    label: env.VITE_CENTER_LABEL?.trim() || 'Tallinn, Estonia',
  }

  return {
    vesselPhoto: VESSEL_PHOTO_CONFIG,
    center,
    vesselLengthPresetsMeters: [25, 50, 100, 150],
    defaultVesselLengthMeters: 50,
    map: {
      lightStyleUrl: readEndpoint(
        env,
        'VITE_MAP_STYLE_URL',
        DEFAULTS.lightMapStyleUrl,
        ['https:'],
      ),
      darkStyleUrl: readEndpoint(
        env,
        'VITE_MAP_DARK_STYLE_URL',
        DEFAULTS.darkMapStyleUrl,
        ['https:'],
      ),
      homeViewRadiusKm: 30,
      maximumViewportRadiusKm: 100,
      // ADSB.fi's documented 250 NM point maximum is exactly 463 km.
      maximumAircraftViewportRadiusKm: 463,
      touchHitTolerancePx: 8,
      clustering: {
        radiusPx: 42,
        minimumPoints: 3,
        maximumZoom: 10,
      },
    },
    navigation: {
      coordinatePrecision: 3,
      viewportSettleMs: 350,
      northResetToleranceDegrees: 1,
      northResetDurationMs: 250,
      geolocationTimeoutMs: 20_000,
      geolocationMaximumAgeMs: 5 * 60_000,
    },
    geocoder: {
      endpointBaseUrl: readPublicEndpoint(
        env,
        'VITE_GEOCODER_ENDPOINT',
        DEFAULTS.geocoderEndpoint,
      ),
      resultLimit: 5,
      maximumQueryLength: 100,
      requestCooldownMs: 1_000,
      timeoutMs: 8_000,
      rateLimitFallbackMs: 60_000,
      cacheMaxEntries: 20,
      cacheTtlMs: 15 * 60_000,
    },
    aircraft: {
      endpointBaseUrl: readEndpoint(
        env,
        'VITE_AIRCRAFT_ENDPOINT',
        DEFAULTS.aircraftEndpoint,
        ['https:'],
      ),
      refreshIntervalMs: 20_000,
      rateLimitBackoffMaxMs: 5 * 60_000,
      staleAfterMs: 45_000,
      expireAfterMs: 120_000,
    },
    aircraftMetadata: {
      baseUrl: `/aircraft-metadata/${aircraftMetadataSource.projection.outputVersion}`,
      timeoutMs: 5_000,
      indexMaximumBytes: 512 * 1_024,
      shardMaximumBytes: 512 * 1_024,
      shardCacheEntries: 8,
      schemaVersion: aircraftMetadataSource.projection.schemaVersion,
      outputVersion: aircraftMetadataSource.projection.outputVersion,
      sourceName: aircraftMetadataSource.source.name,
      sourceRepositoryUrl: aircraftMetadataSource.source.repositoryUrl,
      sourceCommit: aircraftMetadataSource.source.commit,
      sourcePublishedAt: aircraftMetadataSource.source.publishedAt,
      sourceDatabaseVersion: aircraftMetadataSource.source.databaseVersion,
      sourceLicenseName: aircraftMetadataSource.source.licenseName,
      sourceLicenseUrl: aircraftMetadataSource.source.licenseCanonicalUrl,
      sourceArchiveSha256: aircraftMetadataSource.source.archiveSha256,
      staleAfterDays: aircraftMetadataSource.projection.staleAfterDays,
      futureToleranceHours:
        aircraftMetadataSource.projection.futureToleranceHours,
      expectedCounts: aircraftMetadataSource.projection.expected,
    },
    aircraftPhoto: {
      enabled: readBoolean(env, 'VITE_AIRCRAFT_PHOTO_ENABLED', false),
      endpointBaseUrl: DEFAULTS.aircraftPhotoEndpoint,
      timeoutMs: 8_000,
      maximumBytes: 32 * 1_024,
      thumbnailOrigins: [
        'https://cdn.planespotters.net',
        'https://t.plnspttrs.net',
      ],
      photoPageOrigin: 'https://www.planespotters.net',
      sourceName: 'Planespotters.net',
      sourceWebsiteUrl: 'https://www.planespotters.net/',
      sourceTermsUrl: 'https://www.planespotters.net/photo/api',
      cacheMaxEntries: 32,
      cacheTtlMs: 60 * 60_000,
      hoverDelayMs: 500,
      rateLimitFallbackMs: 60_000,
    },
    flightRoute: {
      enabled: readBoolean(env, 'VITE_FLIGHT_ROUTE_ENABLED', true),
      endpointBaseUrl: DEFAULTS.flightRouteEndpoint,
      timeoutMs: 10_000,
      maximumBytes: 32 * 1_024,
      sourceName: 'ADSB.lol',
      sourceWebsiteUrl: 'https://www.adsb.lol/',
      cacheMaxEntries: 32,
      cacheTtlMs: 6 * 60 * 60_000,
      rateLimitFallbackMs: 60_000,
      rateLimitBackoffMaxMs: 5 * 60_000,
    },
    airports: {
      assetUrl: `/airports/${airportsSource.projection.outputVersion}/airports.geojson`,
      timeoutMs: 5_000,
      maximumBytes: 1_536 * 1_024,
      schemaVersion: airportsSource.projection.schemaVersion,
      outputVersion: airportsSource.projection.outputVersion,
      sourceName: airportsSource.source.name,
      sourceRepositoryUrl: airportsSource.source.repositoryUrl,
      sourceCommit: airportsSource.source.commit,
      sourcePublishedAt: airportsSource.source.publishedAt,
      sourceTermsUrl: airportsSource.source.termsUrl,
      sourceDocumentationUrl: airportsSource.source.documentationUrl,
      sourceLicenseName: airportsSource.source.licenseName,
      expectedBytes: airportsSource.projection.expected.rawBytes,
      expectedRecords: airportsSource.projection.expected.projectedRecords,
      expectedSha256: airportsSource.projection.expected.sha256,
      expectedKindCounts: airportsSource.projection.expected.kindCounts,
    },
    airportBoards: {
      ...AIRPORT_BOARD_CONFIG,
      enabled: readBoolean(env, 'VITE_AIRPORT_BOARDS_ENABLED', false),
    },
    objectSharing: {
      enabled: readBoolean(env, 'VITE_OBJECT_SHARING_ENABLED', false),
    },
    ports: {
      assetUrl: `/ports/${portsSource.projection.outputVersion}/ports.geojson`,
      timeoutMs: 5_000,
      maximumBytes: 512 * 1_024,
      schemaVersion: portsSource.projection.schemaVersion,
      outputVersion: portsSource.projection.outputVersion,
      sourceName: portsSource.source.name,
      sourceRepositoryUrl: portsSource.source.repositoryUrl,
      sourceTag: portsSource.source.tag,
      sourceCommit: portsSource.source.commit,
      sourcePublishedAt: portsSource.source.publishedAt,
      sourceTermsUrl: portsSource.source.termsUrl,
      sourceDocumentationUrl: portsSource.source.documentationUrl,
      sourceLicenseName: portsSource.source.licenseName,
      expectedRecords: portsSource.projection.expected.projectedRecords,
      expectedSha256: portsSource.projection.expected.sha256,
      expectedRankCounts: portsSource.projection.expected.rankCounts,
    },
    weather: {
      endpointBaseUrl: readSameOriginEndpoint(
        env,
        'VITE_WEATHER_ENDPOINT',
        DEFAULTS.weatherEndpoint,
      ),
      timeoutMs: 8_000,
      maximumBytes: 256 * 1_024,
      maximumStations: 50,
      futureToleranceMs: 10 * 60_000,
      requestCooldownMs: 60_000,
      staleAfterMs: 75 * 60_000,
      expireAfterMs: 120 * 60_000,
      sourceName: 'NOAA/NWS Aviation Weather Center',
      sourceApiUrl: 'https://aviationweather.gov/api/data/metar',
      sourceDocumentationUrl: 'https://aviationweather.gov/data/api/',
      sourceTermsUrl: 'https://www.weather.gov/disclaimer',
      sourceLicenseName: 'U.S. public domain unless marked otherwise',
    },
    orbital: {
      endpointPath: '/api/orbits/catalog',
      acceptMediaType:
        'application/vnd.livetrafficstan.orbital-catalog+json;version=3, application/vnd.livetrafficstan.orbital-catalog+json;version=2;q=0.9',
      schemaVersion: 2,
      sourceContractVersion: 2,
      catalogId: 'celestrak-curated-v1',
      sources: [
        {
          group: 'visual',
          gpSourceUrl:
            'https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=json',
          satcatSourceUrl:
            'https://celestrak.org/satcat/records.php?GROUP=visual&FORMAT=json',
        },
        {
          group: 'stations',
          gpSourceUrl:
            'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=json',
          satcatSourceUrl:
            'https://celestrak.org/satcat/records.php?GROUP=stations&FORMAT=json',
        },
        {
          group: 'weather',
          gpSourceUrl:
            'https://celestrak.org/NORAD/elements/gp.php?GROUP=weather&FORMAT=json',
          satcatSourceUrl:
            'https://celestrak.org/satcat/records.php?GROUP=weather&FORMAT=json',
        },
        {
          group: 'gnss',
          gpSourceUrl:
            'https://celestrak.org/NORAD/elements/gp.php?GROUP=gnss&FORMAT=json',
          satcatSourceUrl:
            'https://celestrak.org/satcat/records.php?GROUP=gnss&FORMAT=json',
        },
        {
          group: 'science',
          gpSourceUrl:
            'https://celestrak.org/NORAD/elements/gp.php?GROUP=science&FORMAT=json',
          satcatSourceUrl:
            'https://celestrak.org/satcat/records.php?GROUP=science&FORMAT=json',
        },
      ],
      maximumBytes: 512 * 1_024,
      maximumRecords: 512,
      timeoutMs: 5_000,
      revalidationIntervalMs: 2 * 60 * 60_000,
      staleAfterMs: 6 * 60 * 60_000,
      expireAfterMs: 24 * 60 * 60_000,
      positionIntervalMs: 1_000,
      predictionRefreshIntervalMs: 30_000,
      maximumClockSkewMs: 2 * 60_000,
      maximumWallClockJumpMs: 30_000,
      ...ORBITAL_PROPAGATION_LIMITS,
      display: {
        worldMaximumZoom: 2,
        midMaximumZoom: 4,
        worldLimit: 192,
        midLimit: 384,
      },
      discovery: {
        maximumQueryLength: 64,
        pageSize: 20,
      },
      sourceName: 'CelesTrak',
      sourceWebsiteUrl: 'https://celestrak.org/',
      sourceUsagePolicyUrl: 'https://celestrak.org/usage-policy.php',
    },
    starlink: {
      endpointPath: DEFAULTS.starlinkEndpoint,
      acceptMediaType:
        'application/vnd.livetrafficstan.starlink-catalog+json;version=3, application/vnd.livetrafficstan.starlink-catalog+json;version=2;q=0.9, application/vnd.livetrafficstan.starlink-catalog+json;version=1;q=0.8',
      schemaVersion: 2,
      sourceContractVersion: 2,
      catalogId: 'celestrak-starlink-shell-balanced-v1',
      gpSourceUrl:
        'https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=JSON',
      satcatSourceUrl:
        'https://celestrak.org/satcat/records.php?GROUP=starlink&FORMAT=JSON',
      sampleLimit: 512,
      sampleAlgorithm: 'inclination-shell-raan-phase-grid-v1',
      compatibleContracts: [
        {
          mediaType:
            'application/vnd.livetrafficstan.starlink-catalog+json;version=3',
          schemaVersion: 3,
          sourceContractVersion: 3,
          catalogId: 'space-track-starlink-shell-balanced-v1',
          sampleLimit: 512,
          sampleAlgorithm: 'inclination-shell-raan-phase-grid-v1',
          maximumRecords: 512,
          shellBalanced: true,
        },
        {
          mediaType:
            'application/vnd.livetrafficstan.starlink-catalog+json;version=1',
          schemaVersion: 1,
          sourceContractVersion: 1,
          catalogId: 'celestrak-starlink-sample-v1',
          sampleLimit: 150,
          sampleAlgorithm: 'inclination-raan-systematic-v1',
          maximumRecords: 150,
          shellBalanced: false,
        },
      ],
      maximumBytes: 512 * 1_024,
      maximumRecords: 512,
      maximumPopulationRecords: 15_000,
      maximumSourceBytes: 6 * 1_024 * 1_024,
      maximumAggregateSourceBytes: 12 * 1_024 * 1_024,
      timeoutMs: 5_000,
      revalidationIntervalMs: 12 * 60 * 60_000,
      staleAfterMs: 18 * 60 * 60_000,
      expireAfterMs: 24 * 60 * 60_000,
      positionIntervalMs: 1_000,
      predictionRefreshIntervalMs: 30_000,
      maximumClockSkewMs: 2 * 60_000,
      maximumWallClockJumpMs: 30_000,
      ...ORBITAL_PROPAGATION_LIMITS,
      discovery: {
        maximumQueryLength: 64,
        pageSize: 20,
      },
      sourceName: 'CelesTrak',
      sourceWebsiteUrl: 'https://celestrak.org/',
      sourceUsagePolicyUrl: 'https://celestrak.org/usage-policy.php',
    },
    marine: {
      supplementEnabled: readBoolean(
        env,
        'VITE_MARINE_SUPPLEMENT_ENABLED',
        false,
      ),
      restBaseUrl: readEndpoint(
        env,
        'VITE_MARINE_REST_ENDPOINT',
        DEFAULTS.marineRestEndpoint,
        ['https:'],
      ),
      mqttUrl: readEndpoint(
        env,
        'VITE_MARINE_MQTT_ENDPOINT',
        DEFAULTS.marineMqttEndpoint,
        ['wss:'],
      ),
      mqttConnectTimeoutMs: 10_000,
      mqttReconnectPeriodMs: 15_000,
      metadataRefreshIntervalMs: 5 * 60_000,
      queryRestRefreshIntervalMs: 5 * 60_000,
      restLookbackMs: 15 * 60_000,
      snapshotFlushIntervalMs: MARINE_STREAM_CONFIG.publishIntervalMs,
      staleAfterMs: MARINE_STREAM_CONFIG.staleAfterMs,
      expireAfterMs: MARINE_STREAM_CONFIG.expireAfterMs,
    },
    trail: {
      durationOptionsMinutes: TRAIL_DURATION_OPTIONS_MINUTES,
      defaultDurationMinutes: DEFAULT_TRAIL_PREFERENCES.durationMinutes,
      pointsPerMinute: 12,
      maxTotalPoints: 50_000,
    },
    history: {
      sessionRetentionMs: 60 * 60_000,
      sessionMaxRecords: 50_000,
      sessionMaxLogicalBytes: 16 * 1_024 * 1_024,
      sampleIntervalMs: 10_000,
      durableMaxRecords: 100_000,
      durableMaxLogicalBytes: 32 * 1_024 * 1_024,
      pendingWriteMaxRecords: 5_000,
      pendingWriteMaxLogicalBytes: 4 * 1_024 * 1_024,
      writeBatchRecords: 250,
      maintenanceIntervalMs: 5 * 60_000,
      playbackPublishIntervalMs: 100,
      aircraftTrailGapMs: 120_000,
      vesselTrailGapMs: 600_000,
    },
    saved: {
      maxEntries: 50,
      maxMovingEntriesPerKind: 20,
      maxActivityEntries: 20,
      maxLabelLength: 80,
      maxRecordBytes: 512,
      maxDocumentBytes: 32 * 1_024,
    },
    interpolationDurationMs: 1_500,
  }
}

export const APP_CONFIG = createAppConfig(import.meta.env)

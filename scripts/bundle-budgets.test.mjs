import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { TRAFFIC_MODEL_CONFIG } from '../src/config/appConfig'
import {
  BUNDLE_BUDGETS,
  checkBundleBudgets,
  compressedSize,
} from './bundle-budgets.mjs'

test('bundle budgets preserve approved startup boundaries', () => {
  expect(BUNDLE_BUDGETS).toEqual({
    entry: { gzip: 545 * 1024, brotli: 440 * 1024 },
    initialJs: { gzip: 556 * 1024, brotli: 450 * 1024 },
    vesselFlags: { gzip: 60 * 1024 },
    orbitalUi: { gzip: 12 * 1024 },
    airportDetails: { gzip: 8 * 1024 },
    trafficModelRuntime: { gzip: 16 * 1024 },
    trafficModelAsset: { raw: 128 * 1024 },
  })
})

test('the model asset build budget matches the runtime read cap', () => {
  expect(BUNDLE_BUDGETS.trafficModelAsset.raw).toBe(
    TRAFFIC_MODEL_CONFIG.maximumAssetBytes,
  )
})

test('compressed size reports raw, gzip and Brotli bytes', () => {
  const sizes = compressedSize(Buffer.from('repeated '.repeat(1_000)))
  expect(sizes.raw).toBe(9_000)
  expect(sizes.gzip).toBeLessThan(sizes.raw)
  expect(sizes.brotli).toBeLessThan(sizes.raw)
})

const makeDist = (indexHtml, extraAssets = {}) => {
  const distDirectory = mkdtempSync(join(tmpdir(), 'lts-bundle-budget-'))
  const assetDirectory = join(distDirectory, 'assets')
  mkdirSync(assetDirectory)
  const assets = {
    'index-test.js': Buffer.from('entry'),
    'vesselFlagImages-test.js': Buffer.from('flags'),
    'AdvancedOrbitalUi-test.js': Buffer.from('orbital'),
    'AirportDetails-test.js': Buffer.from('airport'),
    'trafficModelRuntime-test.js': Buffer.from('runtime'),
    'traffic-models-v1-test.glb': Buffer.from('model'),
    ...extraAssets,
  }
  for (const [name, contents] of Object.entries(assets)) {
    writeFileSync(join(assetDirectory, name), contents)
  }
  writeFileSync(join(distDirectory, 'index.html'), indexHtml)
  return distDirectory
}

const startupHtml = (preloads) =>
  [
    '<script type="module" src="/assets/index-test.js"></script>',
    ...preloads.map(
      (asset) =>
        `<link rel="modulepreload" crossorigin href="/assets/${asset}">`,
    ),
  ].join('\n')

test('initial JavaScript budget sums the entry and every JS modulepreload once', async () => {
  const assets = {
    'DetailsPanel-test.js': Buffer.from('details'),
    'appConfig-test.js': Buffer.from('config'),
  }
  const distDirectory = makeDist(
    startupHtml([
      'DetailsPanel-test.js',
      'appConfig-test.js',
      'DetailsPanel-test.js',
    ]),
    assets,
  )
  try {
    const report = await checkBundleBudgets(distDirectory)
    const initialAssets = [
      'index-test.js',
      'DetailsPanel-test.js',
      'appConfig-test.js',
    ]
    const expectedSizes = initialAssets
      .map((name) => compressedSize(
        name === 'index-test.js' ? Buffer.from('entry') : assets[name],
      ))
      .reduce(
        (sum, sizes) => ({
          raw: sum.raw + sizes.raw,
          gzip: sum.gzip + sizes.gzip,
          brotli: sum.brotli + sizes.brotli,
        }),
        { raw: 0, gzip: 0, brotli: 0 },
      )

    expect(report.initialJs.assetNames).toEqual(initialAssets)
    expect(report.initialJs).toMatchObject(expectedSizes)
  } finally {
    rmSync(distDirectory, { recursive: true, force: true })
  }
})

test('initial JavaScript budget fails when a modulepreload pushes the sum over its cap', async () => {
  let state = 0x9e3779b9
  const largePreload = Buffer.alloc(570 * 1024)
  for (let index = 0; index < largePreload.length; index += 1) {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    largePreload[index] = state & 0xff
  }
  const distDirectory = makeDist(
    startupHtml(['large-preload.js']),
    { 'large-preload.js': largePreload },
  )
  try {
    await expect(checkBundleBudgets(distDirectory)).rejects.toThrow(
      /initialJs gzip size .* exceeds/,
    )
  } finally {
    rmSync(distDirectory, { recursive: true, force: true })
  }
})

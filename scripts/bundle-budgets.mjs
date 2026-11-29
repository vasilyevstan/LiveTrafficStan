import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import {
  brotliCompressSync,
  constants,
  gzipSync,
} from 'node:zlib'

export const BUNDLE_BUDGETS = {
  entry: { gzip: 545 * 1024, brotli: 440 * 1024 },
  initialJs: { gzip: 556 * 1024, brotli: 450 * 1024 },
  vesselFlags: { gzip: 60 * 1024 },
  orbitalUi: { gzip: 12 * 1024 },
  airportDetails: { gzip: 8 * 1024 },
  trafficModelRuntime: { gzip: 16 * 1024 },
  // Equals TRAFFIC_MODEL_CONFIG.maximumAssetBytes; a larger GLB always falls
  // back to flat markers at runtime.
  trafficModelAsset: { raw: 128 * 1024 },
}

export const compressedSize = (bytes) => ({
  raw: bytes.byteLength,
  gzip: gzipSync(bytes, { level: 9 }).byteLength,
  brotli: brotliCompressSync(bytes, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: 11,
    },
  }).byteLength,
})

const assertBudget = (label, sizes, budget) => {
  for (const [encoding, maximum] of Object.entries(budget)) {
    if (sizes[encoding] > maximum) {
      throw new Error(
        `${label} ${encoding} size ${sizes[encoding]} exceeds ${maximum}`,
      )
    }
  }
}

const namedAsset = (assetNames, prefix, extension = '.js') => {
  const matches = assetNames.filter(
    (name) => name.startsWith(prefix) && name.endsWith(extension),
  )
  if (matches.length !== 1) {
    throw new Error(
      `Expected one ${prefix} ${extension} asset, found ${matches.length}`,
    )
  }
  return matches[0]
}

const initialJavaScriptAssetNames = (indexHtml, entryAsset) => {
  const assets = new Set([entryAsset])
  for (const [tag, kind] of indexHtml.matchAll(/<(script|link)\b[^>]*>/gi)) {
    const tagKind = kind.toLowerCase()
    if (
      tagKind === 'link' &&
      !/\brel=["']modulepreload["']/i.test(tag)
    ) {
      continue
    }
    const attribute = tagKind === 'script' ? 'src' : 'href'
    const url = tag.match(
      new RegExp(`\\b${attribute}\\s*=\\s*["']([^"']+)["']`, 'i'),
    )?.[1]
    const assetName = url?.match(
      /^\/assets\/([^/?#]+\.js)(?:[?#].*)?$/,
    )?.[1]
    if (assetName) assets.add(assetName)
  }
  return [...assets]
}

export const checkBundleBudgets = async (distDirectory) => {
  const indexHtml = await readFile(join(distDirectory, 'index.html'), 'utf8')
  const entryMatch = indexHtml.match(
    /<script[^>]+src="\/assets\/(index-[^"]+\.js)"/,
  )
  if (!entryMatch) throw new Error('Production entry script was not found')

  const assetDirectory = join(distDirectory, 'assets')
  const assetNames = await readdir(assetDirectory)
  const assets = {
    entry: entryMatch[1],
    vesselFlags: namedAsset(assetNames, 'vesselFlagImages-'),
    orbitalUi: namedAsset(assetNames, 'AdvancedOrbitalUi-'),
    airportDetails: namedAsset(assetNames, 'AirportDetails-'),
    trafficModelRuntime: namedAsset(assetNames, 'trafficModelRuntime-'),
    trafficModelAsset: namedAsset(
      assetNames,
      'traffic-models-v1-',
      '.glb',
    ),
  }
  const report = {}

  for (const [label, assetName] of Object.entries(assets)) {
    const sizes = compressedSize(
      await readFile(join(assetDirectory, assetName)),
    )
    assertBudget(label, sizes, BUNDLE_BUDGETS[label])
    report[label] = { assetName, ...sizes }
  }

  const initialJsAssetNames = initialJavaScriptAssetNames(
    indexHtml,
    entryMatch[1],
  )
  const initialJsSizes = { raw: 0, gzip: 0, brotli: 0 }
  for (const assetName of initialJsAssetNames) {
    const sizes = compressedSize(
      await readFile(join(assetDirectory, assetName)),
    )
    for (const encoding of Object.keys(initialJsSizes)) {
      initialJsSizes[encoding] += sizes[encoding]
    }
  }
  assertBudget('initialJs', initialJsSizes, BUNDLE_BUDGETS.initialJs)
  report.initialJs = {
    assetNames: initialJsAssetNames,
    ...initialJsSizes,
  }

  return report
}

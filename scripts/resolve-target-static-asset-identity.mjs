import { appendFile, readFile } from 'node:fs/promises'

const [
  versionPath,
  expectedIndexSha256,
  expectedSwSha256,
  expectedReleaseTimestamp,
  outputPath,
  ...options
] = process.argv.slice(2)
const sha256Pattern = /^[0-9a-f]{64}$/
const requireMetadata = options.length === 1 && options[0] === '--require-metadata'

if (
  !versionPath ||
  outputPath === undefined ||
  options.length > 1 ||
  (options.length === 1 && !requireMetadata)
) {
  throw new Error(
    'Usage: node scripts/resolve-target-static-asset-identity.mjs ' +
      '<version.json> <index-sha256-or-empty> <sw-sha256-or-empty> ' +
      '<release-timestamp-or-empty> <github-output> [--require-metadata]',
  )
}

if (Boolean(expectedIndexSha256) !== Boolean(expectedSwSha256)) {
  throw new Error('Both expected Static Asset SHA-256 values must be supplied together')
}
if (
  expectedIndexSha256 &&
  (!sha256Pattern.test(expectedIndexSha256) ||
    !sha256Pattern.test(expectedSwSha256))
) {
  throw new Error('Expected Static Asset SHA-256 values are invalid')
}
const isCanonicalTimestamp = (value) =>
  !value ||
  (Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().replace('.000Z', 'Z') === value)
if (!isCanonicalTimestamp(expectedReleaseTimestamp)) {
  throw new Error('The expected release timestamp is invalid')
}

const version = JSON.parse(await readFile(versionPath, 'utf8'))
const bindings = version?.resources?.bindings
if (!Array.isArray(bindings)) {
  throw new Error('Cloudflare version bindings are unavailable')
}

const names = [
  'RELEASE_INDEX_SHA256',
  'RELEASE_SW_SHA256',
  'RELEASE_TIMESTAMP',
]
const metadata = Object.fromEntries(
  names.map((name) => {
    const matches = bindings.filter((binding) => binding?.name === name)
    if (matches.length > 1) {
      throw new Error(`Cloudflare version has duplicate ${name} bindings`)
    }
    return [name, matches[0]]
  }),
)
const hasMetadata = Object.values(metadata).some(Boolean)

if (requireMetadata && !hasMetadata) {
  throw new Error('Cloudflare version release identity metadata is unavailable')
}

let indexSha256 = expectedIndexSha256
let swSha256 = expectedSwSha256
let releaseTimestamp = expectedReleaseTimestamp
let identityMode = expectedIndexSha256 ? 'recorded' : 'unverified'

if (hasMetadata) {
  for (const name of names) {
    const binding = metadata[name]
    if (
      binding?.type !== 'plain_text' ||
      typeof binding.text !== 'string' ||
      binding.text.length === 0
    ) {
      throw new Error(`Cloudflare version ${name} metadata is incomplete`)
    }
  }
  const recordedIndex = metadata.RELEASE_INDEX_SHA256.text
  const recordedSw = metadata.RELEASE_SW_SHA256.text
  const recordedTimestamp = metadata.RELEASE_TIMESTAMP.text
  if (!sha256Pattern.test(recordedIndex) || !sha256Pattern.test(recordedSw)) {
    throw new Error('Cloudflare version Static Asset hashes are invalid')
  }
  if (!isCanonicalTimestamp(recordedTimestamp)) {
    throw new Error('Cloudflare version release timestamp is invalid')
  }
  if (
    (expectedIndexSha256 &&
      (expectedIndexSha256 !== recordedIndex ||
        expectedSwSha256 !== recordedSw)) ||
    (expectedReleaseTimestamp &&
      expectedReleaseTimestamp !== recordedTimestamp)
  ) {
    throw new Error('Supplied release receipt does not match Cloudflare version metadata')
  }
  indexSha256 = recordedIndex
  swSha256 = recordedSw
  releaseTimestamp = recordedTimestamp
  identityMode = 'recorded'
}

await appendFile(
  outputPath,
  [
    `identity-mode=${identityMode}`,
    `index-sha256=${indexSha256}`,
    `sw-sha256=${swSha256}`,
    `release-timestamp=${releaseTimestamp}`,
    '',
  ].join('\n'),
)

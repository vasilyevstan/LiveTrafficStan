import { readFile } from 'node:fs/promises'

const [versionsPath, expectedTag, expectedVersionId = ''] =
  process.argv.slice(2)
const versionIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const versionTagPattern = /^[A-Za-z0-9._-]{1,64}$/

if (!versionsPath || !expectedTag || process.argv.length > 5) {
  throw new Error(
    'Usage: node scripts/resolve-wrangler-version-tag.mjs ' +
      '<versions.json> <expected-tag> [expected-version-id]',
  )
}
if (!versionTagPattern.test(expectedTag)) {
  throw new Error('The expected Cloudflare version tag is invalid')
}
if (expectedVersionId && !versionIdPattern.test(expectedVersionId)) {
  throw new Error('The expected Cloudflare version ID is invalid')
}

const versions = JSON.parse(await readFile(versionsPath, 'utf8'))
if (!Array.isArray(versions) || versions.length === 0) {
  throw new Error('Cloudflare Worker versions are unavailable')
}

const matches = versions.filter(
  (version) => version?.annotations?.['workers/tag'] === expectedTag,
)
if (matches.length !== 1) {
  throw new Error(
    `Expected exactly one Cloudflare Worker version tagged ${expectedTag}`,
  )
}

const versionId = matches[0]?.id
if (!versionIdPattern.test(versionId ?? '')) {
  throw new Error('The tagged Cloudflare version ID is invalid')
}
if (expectedVersionId && versionId !== expectedVersionId) {
  throw new Error(
    `The tagged Cloudflare version is ${versionId}, not ${expectedVersionId}`,
  )
}

console.log(versionId)

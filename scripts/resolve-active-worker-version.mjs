import { readFile } from 'node:fs/promises'

const [deploymentsPath, expectedVersionId = ''] = process.argv.slice(2)
const versionIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

if (!deploymentsPath || process.argv.length > 4) {
  throw new Error(
    'Usage: node scripts/resolve-active-worker-version.mjs ' +
      '<deployments.json> [expected-version-id]',
  )
}
if (expectedVersionId && !versionIdPattern.test(expectedVersionId)) {
  throw new Error('The expected Cloudflare version ID is invalid')
}

const deployments = JSON.parse(await readFile(deploymentsPath, 'utf8'))
if (!Array.isArray(deployments) || deployments.length === 0) {
  throw new Error('Cloudflare Worker deployments are unavailable')
}

const latestTime = Date.parse(deployments[0]?.created_on)
if (!Number.isFinite(latestTime)) {
  throw new Error('The latest Cloudflare deployment timestamp is invalid')
}
for (const deployment of deployments.slice(1)) {
  const createdTime = Date.parse(deployment?.created_on)
  if (!Number.isFinite(createdTime) || createdTime > latestTime) {
    throw new Error('Cloudflare deployments are not ordered newest first')
  }
}

const versions = deployments[0]?.versions
if (!Array.isArray(versions) || versions.length === 0) {
  throw new Error('The latest Cloudflare deployment has no versions')
}
const percentages = versions.map((version) => version?.percentage)
if (
  percentages.some(
    (percentage) =>
      typeof percentage !== 'number' ||
      !Number.isFinite(percentage) ||
      percentage < 0 ||
      percentage > 100,
  ) ||
  percentages.reduce((total, percentage) => total + percentage, 0) !== 100
) {
  throw new Error('The latest Cloudflare deployment allocation is invalid')
}

const activeVersions = versions.filter(
  (version) => version.percentage === 100,
)
if (activeVersions.length !== 1) {
  throw new Error('The latest Cloudflare deployment is not fully active')
}

const activeVersionId = activeVersions[0]?.version_id
if (!versionIdPattern.test(activeVersionId ?? '')) {
  throw new Error('The active Cloudflare version ID is invalid')
}
if (expectedVersionId && activeVersionId !== expectedVersionId) {
  throw new Error(
    `The active Cloudflare version is ${activeVersionId}, not ${expectedVersionId}`,
  )
}

console.log(activeVersionId)

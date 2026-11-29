import { readFile } from 'node:fs/promises'

const [deploymentsPath, ...args] = process.argv.slice(2)
const allowEmpty = args.includes('--allow-empty')
const expectedVersionId = args.find((argument) => argument !== '--allow-empty') ?? ''
const versionIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

if (
  !deploymentsPath ||
  args.length > 2 ||
  args.some((argument) => argument !== '--allow-empty' && argument !== expectedVersionId)
) {
  throw new Error(
    'Usage: node scripts/resolve-active-worker-version.mjs ' +
      '<deployments.json> [expected-version-id] [--allow-empty]',
  )
}
if (expectedVersionId && !versionIdPattern.test(expectedVersionId)) {
  throw new Error('The expected Cloudflare version ID is invalid')
}

const deployments = JSON.parse(await readFile(deploymentsPath, 'utf8'))
if (!Array.isArray(deployments)) {
  throw new Error('Cloudflare Worker deployments are unavailable')
}
if (deployments.length === 0) {
  if (allowEmpty) {
    console.log('none - bootstrap')
  } else {
    throw new Error('Cloudflare Worker deployments are unavailable')
  }
} else {
  const timestampedDeployments = deployments.map((deployment) => ({
    deployment,
    timestamp: Date.parse(deployment?.created_on),
  }))
  if (timestampedDeployments.some(({ timestamp }) => !Number.isFinite(timestamp))) {
    throw new Error('A Cloudflare deployment timestamp is invalid')
  }
  const latestTime = Math.max(
    ...timestampedDeployments.map(({ timestamp }) => timestamp),
  )
  const latestDeployments = timestampedDeployments.filter(
    ({ timestamp }) => timestamp === latestTime,
  )
  if (latestDeployments.length !== 1) {
    throw new Error('The latest Cloudflare deployment is ambiguous')
  }

  const versions = latestDeployments[0].deployment?.versions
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
}

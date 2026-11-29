import { appendFile, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const versionIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const releaseShaPattern = /^[0-9a-f]{40}$/
const apiOrigin = 'https://api.cloudflare.com/client/v4'

const versionMessage = (version) => {
  const message = version.annotations?.['workers/message']
  return typeof message === 'string' && message.trim()
    ? message.trim()
    : 'not recorded'
}

const versionSource = (version) => {
  const source = version.annotations?.['workers/triggered_by']
  return typeof source === 'string' && source.trim()
    ? source.trim()
    : 'not recorded'
}

const releaseSha = (version) => {
  const bindings = version.resources?.bindings
  if (!Array.isArray(bindings)) return 'unverified'
  const matches = bindings.filter((binding) => binding?.name === 'RELEASE_SHA')
  if (matches.length > 1) {
    throw new Error(`Cloudflare version ${version.id} has duplicate RELEASE_SHA bindings`)
  }
  if (matches.length === 0) return 'unverified'
  const binding = matches[0]
  if (binding.type !== 'plain_text' || !releaseShaPattern.test(binding.text ?? '')) {
    return 'unverified'
  }
  return binding.text
}

const summaryText = (value) =>
  Array.from(String(value), (character) => {
    const codePoint = character.codePointAt(0)
    return codePoint < 0x20 || codePoint === 0x7f ? ' ' : character
  })
    .join('')
    .replace(/`/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

const inlineCode = (value) => `\`${summaryText(value)}\``

export async function createPriorWorkerStateReceipt({
  activeVersion,
  knownGoodVersion,
  expectedActiveVersionId,
  expectedKnownGoodVersionId,
  accountId,
  apiToken,
  fetchImpl = fetch,
}) {
  if (
    !versionIdPattern.test(expectedActiveVersionId ?? '') ||
    !versionIdPattern.test(expectedKnownGoodVersionId ?? '')
  ) {
    throw new Error('Prior active and known-good version IDs must be valid Cloudflare UUIDs')
  }
  if (activeVersion?.id !== expectedActiveVersionId) {
    throw new Error('Cloudflare prior active version does not match the active deployment')
  }
  if (knownGoodVersion?.id !== expectedKnownGoodVersionId) {
    throw new Error('Cloudflare prior known-good version does not match the supplied version ID')
  }
  if (!accountId || !apiToken) {
    throw new Error('Cloudflare credentials are required to capture prior Cron triggers')
  }

  const response = await fetchImpl(
    `${apiOrigin}/accounts/${encodeURIComponent(accountId)}/workers/scripts/livetrafficstan/schedules`,
    {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiToken}`,
      },
      signal: AbortSignal.timeout(10_000),
    },
  )
  if (!response.ok) {
    throw new Error(`Cloudflare prior Cron trigger request failed with HTTP ${response.status}`)
  }
  const payload = await response.json()
  const schedules = payload?.result?.schedules
  if (payload?.success !== true || !Array.isArray(schedules)) {
    throw new Error('Cloudflare prior Cron trigger response is malformed')
  }
  const crons = schedules.map((schedule) => schedule?.cron)
  if (crons.some((cron) => typeof cron !== 'string' || cron.length === 0)) {
    throw new Error('Cloudflare prior Cron trigger response contains an invalid schedule')
  }
  crons.sort()

  return {
    activeVersionId: activeVersion.id,
    activeReleaseSha: releaseSha(activeVersion),
    activeMessage: versionMessage(activeVersion),
    activeSource: versionSource(activeVersion),
    activeCrons: crons,
    knownGoodVersionId: knownGoodVersion.id,
    knownGoodReleaseSha: releaseSha(knownGoodVersion),
    knownGoodMessage: versionMessage(knownGoodVersion),
  }
}

export const formatPriorWorkerStateSummary = (receipt) => {
  const crons = receipt.activeCrons.length
    ? receipt.activeCrons.map(inlineCode).join(', ')
    : 'none'
  return [
    '### Prior production state',
    '',
    `- Prior active Cloudflare version ID: ${inlineCode(receipt.activeVersionId)}`,
    `- Prior active release SHA: ${inlineCode(receipt.activeReleaseSha)}`,
    `- Prior active version message: ${inlineCode(receipt.activeMessage)}`,
    `- Prior active version creation source: ${inlineCode(receipt.activeSource)}`,
    `- Prior active Cron triggers: ${crons}`,
    `- Prior known-good Cloudflare version ID: ${inlineCode(receipt.knownGoodVersionId)}`,
    `- Prior known-good release SHA: ${inlineCode(receipt.knownGoodReleaseSha)}`,
    `- Prior known-good version message: ${inlineCode(receipt.knownGoodMessage)}`,
    '',
  ].join('\n')
}

const main = async () => {
  const [
    expectedActiveVersionId,
    expectedKnownGoodVersionId,
    activeVersionPath,
    knownGoodVersionPath,
    outputPath,
    summaryPath,
  ] = process.argv.slice(2)
  if (
    !expectedActiveVersionId ||
    !expectedKnownGoodVersionId ||
    !activeVersionPath ||
    !knownGoodVersionPath ||
    !outputPath ||
    !summaryPath ||
    process.argv.length !== 8
  ) {
    throw new Error(
      'Usage: node scripts/record-prior-worker-state.mjs ' +
        '<active-version-id> <known-good-version-id> <active-version.json> ' +
        '<known-good-version.json> <github-output> <step-summary>',
    )
  }

  const [activeVersion, knownGoodVersion] = await Promise.all([
    readFile(activeVersionPath, 'utf8').then(JSON.parse),
    readFile(knownGoodVersionPath, 'utf8').then(JSON.parse),
  ])
  const receipt = await createPriorWorkerStateReceipt({
    activeVersion,
    knownGoodVersion,
    expectedActiveVersionId,
    expectedKnownGoodVersionId,
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
    apiToken: process.env.CLOUDFLARE_API_TOKEN,
  })
  await Promise.all([
    appendFile(
      outputPath,
      [
        `prior_active_version_id=${receipt.activeVersionId}`,
        `prior_known_good_version_id=${receipt.knownGoodVersionId}`,
        `prior_known_good_release_sha=${receipt.knownGoodReleaseSha}`,
        '',
      ].join('\n'),
    ),
    appendFile(summaryPath, formatPriorWorkerStateSummary(receipt)),
  ])
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main()
}

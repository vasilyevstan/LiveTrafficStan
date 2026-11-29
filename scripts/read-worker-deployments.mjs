import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const apiOrigin = 'https://api.cloudflare.com/client/v4'
const workerNotFoundCode = 10007

export async function readWorkerDeployments({
  accountId,
  apiToken,
  allowNotFound = false,
  fetchImpl = fetch,
}) {
  if (!accountId || !apiToken) {
    throw new Error('Cloudflare credentials are required to read Worker deployments')
  }

  const response = await fetchImpl(
    `${apiOrigin}/accounts/${encodeURIComponent(accountId)}/workers/scripts/livetrafficstan/deployments`,
    {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiToken}`,
      },
      signal: AbortSignal.timeout(10_000),
    },
  )
  let payload
  try {
    payload = await response.json()
  } catch {
    throw new Error(
      `Cloudflare deployment list response is not JSON (HTTP ${response.status})`,
    )
  }

  if (
    allowNotFound &&
    response.status === 404 &&
    payload?.success === false &&
    Array.isArray(payload.errors) &&
    payload.errors.length === 1 &&
    payload.errors[0]?.code === workerNotFoundCode
  ) {
    return []
  }
  if (!response.ok) {
    const codes = Array.isArray(payload?.errors)
      ? payload.errors
          .map((error) => error?.code)
          .filter((code) => Number.isInteger(code))
          .join(', ')
      : ''
    throw new Error(
      `Cloudflare deployment list failed with HTTP ${response.status}` +
        (codes ? ` (API codes ${codes})` : ''),
    )
  }
  if (payload?.success !== true || !Array.isArray(payload?.result?.deployments)) {
    throw new Error('Cloudflare deployment list response is malformed')
  }
  return payload.result.deployments
}

const main = async () => {
  const [outputPath, ...args] = process.argv.slice(2)
  const allowNotFound = args.length === 1 && args[0] === '--allow-not-found'
  if (!outputPath || args.length > 1 || (args.length === 1 && !allowNotFound)) {
    throw new Error(
      'Usage: node scripts/read-worker-deployments.mjs <output.json> [--allow-not-found]',
    )
  }
  const deployments = await readWorkerDeployments({
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
    apiToken: process.env.CLOUDFLARE_API_TOKEN,
    allowNotFound,
  })
  await writeFile(outputPath, `${JSON.stringify(deployments)}\n`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main()
}

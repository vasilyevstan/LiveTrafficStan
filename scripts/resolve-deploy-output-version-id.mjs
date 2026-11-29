import { appendFile, readFile } from 'node:fs/promises'

const [outputPath, githubOutputPath] = process.argv.slice(2)
const versionIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

if (!outputPath || !githubOutputPath || process.argv.length !== 4) {
  throw new Error(
    'Usage: node scripts/resolve-deploy-output-version-id.mjs ' +
      '<wrangler-output.jsonl> <github-output>',
  )
}

const records = (await readFile(outputPath, 'utf8'))
  .split(/\r?\n/)
  .filter(Boolean)
  .map((line) => JSON.parse(line))
  .filter((record) => record.type === 'deploy')
if (records.length !== 1) {
  throw new Error('Wrangler output must contain exactly one deploy record')
}

const { version_id: versionId, worker_name: workerName } = records[0]
if (workerName !== 'livetrafficstan' || !versionIdPattern.test(versionId ?? '')) {
  throw new Error('Wrangler deploy output has an invalid Worker version identity')
}

await appendFile(githubOutputPath, `version-id=${versionId}\n`)
console.log(`Resolved deployed Worker version ${versionId}`)

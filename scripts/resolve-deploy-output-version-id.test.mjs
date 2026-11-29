import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const script = resolve(
  import.meta.dirname,
  'resolve-deploy-output-version-id.mjs',
)
const versionId = '3cdbf08e-36c7-4e31-b618-6b1874134735'

const resolveOutput = (records) => {
  const directory = mkdtempSync(join(tmpdir(), 'lts-wrangler-output-'))
  const input = join(directory, 'wrangler-output.jsonl')
  const output = join(directory, 'github-output')
  writeFileSync(input, records.map((record) => JSON.stringify(record)).join('\n'))
  try {
    execFileSync(process.execPath, [script, input, output], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return readFileSync(output, 'utf8')
  } finally {
    rmSync(directory, { recursive: true })
  }
}

describe('Wrangler deploy output identity', () => {
  it('extracts the exact deployed Worker version ID', () => {
    expect(
      resolveOutput([
        {
          type: 'deploy',
          worker_name: 'livetrafficstan',
          version_id: versionId,
        },
      ]),
    ).toBe(`version-id=${versionId}\n`)
  })

  it('rejects missing, duplicate, malformed, or foreign deploy records', () => {
    expect(() => resolveOutput([])).toThrow()
    expect(() =>
      resolveOutput([
        { type: 'deploy', worker_name: 'livetrafficstan', version_id: versionId },
        { type: 'deploy', worker_name: 'livetrafficstan', version_id: versionId },
      ]),
    ).toThrow()
    expect(() =>
      resolveOutput([
        { type: 'deploy', worker_name: 'other-worker', version_id: versionId },
      ]),
    ).toThrow()
    expect(() =>
      resolveOutput([
        { type: 'deploy', worker_name: 'livetrafficstan', version_id: 'invalid' },
      ]),
    ).toThrow()
  })
})

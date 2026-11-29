import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const script = resolve(
  import.meta.dirname,
  'resolve-active-worker-version.mjs',
)
const releaseVersionId = '3cdbf08e-36c7-4e31-b618-6b1874134735'
const nextVersionId = '5eda8621-1b41-4ff4-89b0-3e0f208e5164'

const runResolver = (deployments, expectedVersionId) => {
  const directory = mkdtempSync(join(tmpdir(), 'lts-active-version-'))
  const input = join(directory, 'deployments.json')
  writeFileSync(input, JSON.stringify(deployments))
  try {
    return execFileSync(
      process.execPath,
      [
        script,
        input,
        ...(expectedVersionId ? [expectedVersionId] : []),
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    ).trim()
  } finally {
    rmSync(directory, { recursive: true })
  }
}

const runBootstrapResolver = (deployments) => {
  const directory = mkdtempSync(join(tmpdir(), 'lts-active-version-'))
  const input = join(directory, 'deployments.json')
  writeFileSync(input, JSON.stringify(deployments))
  try {
    return execFileSync(
      process.execPath,
      [script, input, '--allow-empty'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    ).trim()
  } finally {
    rmSync(directory, { recursive: true })
  }
}

const deployment = (versionId, createdOn, percentage = 100) => ({
  created_on: createdOn,
  versions: [{ version_id: versionId, percentage }],
})

describe('active Cloudflare Worker version', () => {
  it('identifies an empty deployment list as bootstrap only when explicitly allowed', () => {
    expect(runBootstrapResolver([])).toBe('none - bootstrap')
    expect(() => runResolver([])).toThrow()
    expect(() => runBootstrapResolver({})).toThrow()
  })

  it('resolves the newest fully active version in either deployment-list order', () => {
    expect(
      runResolver(
        [
          deployment(releaseVersionId, '2026-11-28T00:00:00.000Z'),
          deployment(nextVersionId, '2026-11-29T00:00:00.000Z'),
        ],
        nextVersionId,
      ),
    ).toBe(nextVersionId)
    expect(
      runResolver(
        [
          deployment(nextVersionId, '2026-11-29T00:00:00.000Z'),
          deployment(releaseVersionId, '2026-11-28T00:00:00.000Z'),
        ],
        nextVersionId,
      ),
    ).toBe(nextVersionId)
  })

  it('rejects a partial rollout instead of guessing its active version', () => {
    expect(() =>
      runResolver(
        [
          {
            created_on: '2026-11-29T00:00:00.000Z',
            versions: [
              { version_id: nextVersionId, percentage: 90 },
              { version_id: releaseVersionId, percentage: 10 },
            ],
          },
        ],
      ),
    ).toThrow()
  })

  it('rejects an ambiguous latest timestamp or a different restored target', () => {
    expect(() =>
      runResolver([
        deployment(nextVersionId, '2026-11-29T00:00:00.000Z'),
        deployment(releaseVersionId, '2026-11-29T00:00:00.000Z'),
      ]),
    ).toThrow()
    expect(() =>
      runResolver(
        [deployment(nextVersionId, '2026-11-29T00:00:00.000Z')],
        releaseVersionId,
      ),
    ).toThrow()
  })
})

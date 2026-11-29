import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const script = resolve(import.meta.dirname, 'resolve-wrangler-version-tag.mjs')
const expectedTag = 'copilot-123456789-1'
const releaseVersionId = '3cdbf08e-36c7-4e31-b618-6b1874134735'
const otherVersionId = '5eda8621-1b41-4ff4-89b0-3e0f208e5164'

const runResolver = (versions, expectedVersionId) => {
  const directory = mkdtempSync(join(tmpdir(), 'lts-version-tag-'))
  const input = join(directory, 'versions.json')
  writeFileSync(input, JSON.stringify(versions))
  try {
    return execFileSync(
      process.execPath,
      [
        script,
        input,
        expectedTag,
        ...(expectedVersionId ? [expectedVersionId] : []),
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    ).trim()
  } finally {
    rmSync(directory, { recursive: true })
  }
}

const version = (id, tag) => ({
  id,
  annotations: { 'workers/tag': tag },
})

describe('Wrangler Worker version tag', () => {
  it('resolves the uniquely tagged version and checks its captured ID', () => {
    expect(
      runResolver(
        [
          version(otherVersionId, 'previous-release'),
          version(releaseVersionId, expectedTag),
        ],
        releaseVersionId,
      ),
    ).toBe(releaseVersionId)
  })

  it('rejects a missing or duplicated tag', () => {
    expect(() =>
      runResolver([version(otherVersionId, 'previous-release')]),
    ).toThrow()
    expect(() =>
      runResolver([
        version(otherVersionId, expectedTag),
        version(releaseVersionId, expectedTag),
      ]),
    ).toThrow()
  })

  it('rejects a captured ID that does not match the tagged version', () => {
    expect(() =>
      runResolver([version(releaseVersionId, expectedTag)], otherVersionId),
    ).toThrow()
  })
})

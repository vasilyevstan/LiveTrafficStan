import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const script = resolve(import.meta.dirname, 'resolve-target-release-sha.mjs')
const expectedSha = 'a'.repeat(40)

const resolveRelease = (bindings, sha = expectedSha) => {
  const directory = mkdtempSync(join(tmpdir(), 'lts-target-release-'))
  const input = join(directory, 'version.json')
  writeFileSync(input, JSON.stringify({ resources: { bindings } }))
  try {
    return execFileSync(process.execPath, [script, input, sha], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  } finally {
    rmSync(directory, { recursive: true })
  }
}

describe('rollback target release identity', () => {
  it('accepts the exact release SHA binding', () => {
    expect(
      resolveRelease([
        { name: 'RELEASE_SHA', type: 'plain_text', text: expectedSha },
      ]),
    ).toBe(expectedSha)
  })

  it('rejects missing, duplicate, malformed, or mismatched release identity', () => {
    expect(() => resolveRelease([])).toThrow()
    expect(() =>
      resolveRelease([
        { name: 'RELEASE_SHA', type: 'plain_text', text: expectedSha },
        { name: 'RELEASE_SHA', type: 'plain_text', text: expectedSha },
      ]),
    ).toThrow()
    expect(() =>
      resolveRelease([{ name: 'RELEASE_SHA', type: 'plain_text', text: 'wrong' }]),
    ).toThrow()
    expect(() =>
      resolveRelease(
        [{ name: 'RELEASE_SHA', type: 'plain_text', text: 'b'.repeat(40) }],
        expectedSha,
      ),
    ).toThrow()
  })
})

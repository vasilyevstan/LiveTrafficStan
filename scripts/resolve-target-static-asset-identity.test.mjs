import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const script = resolve(
  import.meta.dirname,
  'resolve-target-static-asset-identity.mjs',
)
const indexSha256 = 'a'.repeat(64)
const swSha256 = 'b'.repeat(64)
const timestamp = '2026-11-18T12:34:56Z'

const resolveIdentity = (
  bindings,
  { index = '', sw = '', releaseTimestamp = '', requireMetadata = false } = {},
) => {
  const directory = mkdtempSync(join(tmpdir(), 'lts-target-static-identity-'))
  const versionPath = join(directory, 'version.json')
  const outputPath = join(directory, 'github-output')
  writeFileSync(versionPath, JSON.stringify({ resources: { bindings } }))
  try {
    execFileSync(
      process.execPath,
      [
        script,
        versionPath,
        index,
        sw,
        releaseTimestamp,
        outputPath,
        ...(requireMetadata ? ['--require-metadata'] : []),
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    )
    return readFileSync(outputPath, 'utf8')
  } finally {
    rmSync(directory, { recursive: true })
  }
}

const recordedBindings = [
  { name: 'RELEASE_INDEX_SHA256', type: 'plain_text', text: indexSha256 },
  { name: 'RELEASE_SW_SHA256', type: 'plain_text', text: swSha256 },
  { name: 'RELEASE_TIMESTAMP', type: 'plain_text', text: timestamp },
]

describe('rollback target Static Asset identity', () => {
  it('uses the exact metadata attached to a newly recorded version', () => {
    expect(resolveIdentity(recordedBindings)).toBe(
      `identity-mode=recorded\nindex-sha256=${indexSha256}\n` +
        `sw-sha256=${swSha256}\nrelease-timestamp=${timestamp}\n`,
    )
  })

  it('rejects supplied receipt values that disagree with version metadata', () => {
    expect(() =>
      resolveIdentity(recordedBindings, { index: 'c'.repeat(64), sw: swSha256 }),
    ).toThrow()
    expect(() =>
      resolveIdentity(recordedBindings, { releaseTimestamp: '2026-11-19T00:00:00Z' }),
    ).toThrow()
  })

  it('allows old versions without metadata to remain explicitly unverified', () => {
    expect(resolveIdentity([{ name: 'RELEASE_SHA', type: 'plain_text', text: 'a'.repeat(40) }])).toBe(
      'identity-mode=unverified\nindex-sha256=\nsw-sha256=\nrelease-timestamp=\n',
    )
  })

  it('supports recorded hashes for historical versions and rejects partial or malformed receipts', () => {
    expect(
      resolveIdentity([], { index: indexSha256, sw: swSha256, releaseTimestamp: timestamp }),
    ).toBe(
      `identity-mode=recorded\nindex-sha256=${indexSha256}\n` +
        `sw-sha256=${swSha256}\nrelease-timestamp=${timestamp}\n`,
    )
    expect(() =>
      resolveIdentity([], { index: indexSha256 }),
    ).toThrow()
    expect(() =>
      resolveIdentity([{ name: 'RELEASE_INDEX_SHA256', type: 'plain_text', text: indexSha256 }]),
    ).toThrow()
  })

  it('requires complete version metadata when verifying a newly published version', () => {
    expect(() =>
      resolveIdentity(
        [{ name: 'RELEASE_SHA', type: 'plain_text', text: 'a'.repeat(40) }],
        {
          index: indexSha256,
          sw: swSha256,
          releaseTimestamp: timestamp,
          requireMetadata: true,
        },
      ),
    ).toThrow('Cloudflare version release identity metadata is unavailable')
    expect(
      resolveIdentity(recordedBindings, {
        index: indexSha256,
        sw: swSha256,
        releaseTimestamp: timestamp,
        requireMetadata: true,
      }),
    ).toContain('identity-mode=recorded')
  })
})

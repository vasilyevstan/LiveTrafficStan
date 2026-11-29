import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const script = resolve(
  import.meta.dirname,
  'resolve-object-sharing-version-state.mjs',
)
const databaseId = 'e6d157a7-7c1f-43fa-a164-f0eb6e4c9fd3'

const resolveState = (bindings) => {
  const directory = mkdtempSync(join(tmpdir(), 'lts-sharing-version-'))
  const input = join(directory, 'version.json')
  const output = join(directory, 'github-output')
  writeFileSync(input, JSON.stringify({ resources: { bindings } }))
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

describe('object-sharing Cloudflare version state', () => {
  it('treats a pre-sharing version as disabled', () => {
    expect(resolveState([])).toBe('enabled=false\ndatabase-id=none\n')
  })

  it('requires the exact enabled flag and D1 binding', () => {
    expect(
      resolveState([
        {
          name: 'OBJECT_SHARING_ENABLED',
          type: 'plain_text',
          text: 'true',
        },
        {
          name: 'OBJECT_SHARES',
          type: 'd1',
          id: databaseId,
        },
      ]),
    ).toBe(`enabled=true\ndatabase-id=${databaseId}\n`)
  })

  it('retains the D1 binding when sharing is explicitly disabled', () => {
    expect(
      resolveState([
        {
          name: 'OBJECT_SHARING_ENABLED',
          type: 'plain_text',
          text: 'false',
        },
        { name: 'OBJECT_SHARES', type: 'd1', id: databaseId },
      ]),
    ).toBe(`enabled=false\ndatabase-id=${databaseId}\n`)
  })

  it('rejects conflicting D1 identifiers', () => {
    expect(() =>
      resolveState([
        {
          name: 'OBJECT_SHARING_ENABLED',
          type: 'plain_text',
          text: 'false',
        },
        {
          name: 'OBJECT_SHARES',
          type: 'd1',
          id: databaseId,
          database_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        },
      ]),
    ).toThrow()
  })

  it('rejects inconsistent or malformed object-sharing state', () => {
    expect(() =>
      resolveState([
        {
          name: 'OBJECT_SHARING_ENABLED',
          type: 'plain_text',
          text: 'true',
        },
      ]),
    ).toThrow()
    expect(() =>
      resolveState([{ name: 'OBJECT_SHARES', type: 'd1', database_id: databaseId }]),
    ).toThrow()
  })
})

import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const script = resolve(import.meta.dirname, 'verify-target-aircraft-delivery.mjs')

const verifyDelivery = (bindings) => {
  const directory = mkdtempSync(join(tmpdir(), 'lts-target-aircraft-delivery-'))
  const versionPath = join(directory, 'version.json')
  writeFileSync(versionPath, JSON.stringify({ resources: { bindings } }))
  try {
    return execFileSync(process.execPath, [script, versionPath], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  } finally {
    rmSync(directory, { recursive: true })
  }
}

describe('rollback target aircraft delivery', () => {
  it('accepts exactly one private relay binding', () => {
    expect(
      verifyDelivery([
        {
          name: 'AIRCRAFT_DELIVERY',
          type: 'plain_text',
          text: 'oci-private-relay',
        },
      ]),
    ).toBe('oci-private-relay')
  })

  it.each([
    ['missing', []],
    [
      'unsupported mode',
      [
        {
          name: 'AIRCRAFT_DELIVERY',
          type: 'plain_text',
          text: 'worker-proxy',
        },
      ],
    ],
    [
      'duplicate binding',
      [
        {
          name: 'AIRCRAFT_DELIVERY',
          type: 'plain_text',
          text: 'oci-private-relay',
        },
        {
          name: 'AIRCRAFT_DELIVERY',
          type: 'plain_text',
          text: 'oci-private-relay',
        },
      ],
    ],
    [
      'non-text binding',
      [
        {
          name: 'AIRCRAFT_DELIVERY',
          type: 'secret_text',
          text: 'oci-private-relay',
        },
      ],
    ],
  ])('rejects a target with %s delivery metadata', (_description, bindings) => {
    expect(() => verifyDelivery(bindings)).toThrow()
  })
})

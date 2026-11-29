import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const repositoryRoot = resolve(import.meta.dirname, '..')
const script = join(repositoryRoot, 'scripts/prepare-rollback-trigger-config.mjs')

const prepareTriggers = (options) => {
  const directory = mkdtempSync(join(tmpdir(), 'lts-rollback-triggers-'))
  const output = join(directory, 'triggers.jsonc')
  execFileSync(process.execPath, [
    script,
    '--output',
    output,
    '--orbital-enabled',
    options.orbitalEnabled,
    '--orbital-source',
    options.orbitalSource,
    '--object-shares-database-id',
    options.databaseId,
  ])
  return JSON.parse(readFileSync(output, 'utf8'))
}

describe('rollback trigger config', () => {
  it('restores Space-Track and legacy CelesTrak cadences', () => {
    expect(
      prepareTriggers({
        orbitalEnabled: 'true',
        orbitalSource: 'space-track',
        databaseId: 'none',
      }).triggers.crons,
    ).toEqual(['17,47 * * * *'])
    expect(
      prepareTriggers({
        orbitalEnabled: 'true',
        orbitalSource: 'celestrak',
        databaseId: 'none',
      }).triggers.crons,
    ).toEqual(['17 */2 * * *'])
  })

  it('restores cleanup only when orbital acquisition is disabled and D1 remains', () => {
    const databaseId = 'e6d157a7-7c1f-43fa-a164-f0eb6e4c9fd3'
    expect(
      prepareTriggers({
        orbitalEnabled: 'false',
        orbitalSource: 'space-track',
        databaseId,
      }).triggers.crons,
    ).toEqual(['47 * * * *'])
    expect(
      prepareTriggers({
        orbitalEnabled: 'false',
        orbitalSource: 'celestrak',
        databaseId: 'none',
      }).triggers.crons,
    ).toEqual([])
  })
})

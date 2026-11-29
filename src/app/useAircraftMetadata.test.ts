import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AircraftMetadataLookupResult } from '../domain/aircraftMetadata'
import type { AircraftMetadataProvider } from '../providers/aircraftMetadata/staticAircraftMetadataProvider'
import { useAircraftMetadata } from './useAircraftMetadata'

const hooks = vi.hoisted(() => {
  const slots: unknown[] = []
  let cursor = 0
  let effects: (() => void)[] = []
  let dirty = false
  const cleanups = new Map<number, () => void>()
  const same = (left: readonly unknown[], right: readonly unknown[]) =>
    left.length === right.length && left.every((value, index) => Object.is(value, right[index]))
  const memo = <T>(factory: () => T, dependencies: readonly unknown[]): T => {
    const index = cursor++
    const previous = slots[index] as { value: T; dependencies: readonly unknown[] } | undefined
    if (!previous || !same(previous.dependencies, dependencies)) {
      slots[index] = { value: factory(), dependencies }
    }
    return (slots[index] as { value: T }).value
  }
  return {
    begin: () => { cursor = 0; dirty = false },
    finish: () => {
      const pending = effects
      effects = []
      for (const effect of pending) effect()
      return dirty
    },
    reset: () => {
      for (const cleanup of cleanups.values()) cleanup()
      cleanups.clear()
      slots.length = 0
      effects = []
      cursor = 0
    },
    react: {
      useMemo: memo,
      useState: <T>(initial: T) => {
        const cell = memo(() => ({ value: initial }), [])
        return [cell.value, (value: T) => {
          if (!Object.is(value, cell.value)) {
            cell.value = value
            dirty = true
          }
        }] as const
      },
      useEffect: (effect: () => void | (() => void), dependencies: readonly unknown[]) => {
        const index = cursor++
        const previous = slots[index] as readonly unknown[] | undefined
        if (previous && same(previous, dependencies)) return
        slots[index] = dependencies
        effects.push(() => {
          cleanups.get(index)?.()
          cleanups.delete(index)
          const cleanup = effect()
          if (cleanup) cleanups.set(index, cleanup)
        })
      },
    },
  }
})

vi.mock('react', () => hooks.react)

const deferredProvider = () => {
  let resolve!: (result: AircraftMetadataLookupResult) => void
  const promise = new Promise<AircraftMetadataLookupResult>(complete => { resolve = complete })
  const lookup = vi.fn<AircraftMetadataProvider['lookup']>(() => promise)
  return { provider: { lookup }, lookup, promise, resolve }
}

const available = (
  modelDescription: string,
): Extract<AircraftMetadataLookupResult, { kind: 'available' }> => ({
  kind: 'available',
  metadata: {
    databaseRegistration: 'ES-ABC',
    typeCode: 'A320',
    modelDescription,
    confidence: 'registration-verified',
    source: {
      name: 'Fixture',
      repositoryUrl: 'https://example.test/source',
      publishedAt: '2026-09-13T07:35:29Z',
      outputVersion: 'test-v1',
      licenseName: 'ODC-By 1.0',
      licenseUrl: 'https://example.test/license',
    },
    staleAfterDays: 45,
    futureToleranceHours: 24,
  },
})

describe('useAircraftMetadata effect cleanup', () => {
  afterEach(() => hooks.reset())

  it('aborts the replaced provider request and ignores its late metadata while the new provider remains usable', async () => {
    const first = deferredProvider()
    const second = deferredProvider()
    const aircraft = { hex: 'ABC123', registration: 'ES-ABC', aircraftType: 'A320' }
    const now = Date.parse('2026-09-14T00:00:00Z')
    let provider: AircraftMetadataProvider = first.provider
    const MetadataProbe = () => useAircraftMetadata(aircraft, provider, now)
    const render = () => {
      let state: ReturnType<typeof useAircraftMetadata>
      do {
        hooks.begin()
        state = MetadataProbe()
      } while (hooks.finish())
      return state
    }

    const loading = { phase: 'loading', identityKey: 'ABC123|ES-ABC|A320' }
    expect(render()).toEqual(loading)
    expect(first.lookup).toHaveBeenCalledTimes(1)
    expect(first.lookup.mock.calls[0][0]).toEqual(aircraft)
    const firstSignal = first.lookup.mock.calls[0][1]
    expect(firstSignal).toBeInstanceOf(AbortSignal)
    expect(firstSignal.aborted).toBe(false)

    provider = second.provider
    expect(render()).toEqual(loading)
    expect(firstSignal.aborted).toBe(true)
    expect(second.lookup).toHaveBeenCalledTimes(1)
    const secondSignal = second.lookup.mock.calls[0][1]
    expect(secondSignal.aborted).toBe(false)

    first.resolve(available('OBSOLETE A'))
    await first.promise
    expect(render()).toEqual(loading)
    expect(secondSignal.aborted).toBe(false)
    expect(second.lookup).toHaveBeenCalledTimes(1)

    const current = available('CURRENT B')
    second.resolve(current)
    await second.promise
    expect(render()).toEqual({
      phase: 'available',
      identityKey: loading.identityKey,
      metadata: current.metadata,
    })
  })
})

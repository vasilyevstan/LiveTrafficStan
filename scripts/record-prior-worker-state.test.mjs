import { describe, expect, it, vi } from 'vitest'
import {
  createPriorWorkerStateReceipt,
  formatPriorWorkerStateSummary,
} from './record-prior-worker-state.mjs'

const activeVersionId = '3cdbf08e-36c7-4e31-b618-6b1874134735'
const knownGoodVersionId = '5eda8621-1b41-4ff4-89b0-3e0f208e5164'
const releaseSha = 'a'.repeat(40)

const version = (id, message = 'release message', sha = releaseSha) => ({
  id,
  annotations: {
    'workers/message': message,
    'workers/triggered_by': 'upload',
  },
  resources: {
    bindings: [{ name: 'RELEASE_SHA', type: 'plain_text', text: sha }],
  },
})

const makeFetch = (response) =>
  vi.fn(async (_url, options) => ({
    ok: true,
    status: 200,
    json: async () => response,
    options,
  }))

describe('prior production worker state receipt', () => {
  it('records active identity, known-good identity, message and actual Cron triggers', async () => {
    const fetchImpl = makeFetch({
      success: true,
      result: { schedules: [{ cron: '17,47 * * * *' }, { cron: '47 * * * *' }] },
    })
    const receipt = await createPriorWorkerStateReceipt({
      activeVersion: version(activeVersionId, 'active `message`'),
      knownGoodVersion: version(knownGoodVersionId, 'known-good'),
      expectedActiveVersionId: activeVersionId,
      expectedKnownGoodVersionId: knownGoodVersionId,
      accountId: 'account-id',
      apiToken: 'secret-token',
      fetchImpl,
    })

    expect(receipt).toEqual({
      activeVersionId,
      activeReleaseSha: releaseSha,
      activeMessage: 'active `message`',
      activeSource: 'upload',
      activeCrons: ['17,47 * * * *', '47 * * * *'],
      knownGoodVersionId,
      knownGoodReleaseSha: releaseSha,
      knownGoodMessage: 'known-good',
    })
    const [url, options] = fetchImpl.mock.calls[0]
    expect(url).toBe(
      'https://api.cloudflare.com/client/v4/accounts/account-id/workers/scripts/livetrafficstan/schedules',
    )
    expect(options.headers.Authorization).toBe('Bearer secret-token')
    expect(formatPriorWorkerStateSummary(receipt)).toContain(
      '- Prior active Cron triggers: `17,47 * * * *`, `47 * * * *`',
    )
    expect(formatPriorWorkerStateSummary(receipt)).toContain(
      `- Prior known-good Cloudflare version ID: \`${knownGoodVersionId}\``,
    )
    expect(formatPriorWorkerStateSummary(receipt)).toContain("active 'message'")
  })

  it('labels older missing release-SHA metadata unverified without conflating the version IDs', async () => {
    const fetchImpl = makeFetch({ success: true, result: { schedules: [] } })
    const receipt = await createPriorWorkerStateReceipt({
      activeVersion: version(activeVersionId),
      knownGoodVersion: {
        id: knownGoodVersionId,
        annotations: {},
      },
      expectedActiveVersionId: activeVersionId,
      expectedKnownGoodVersionId: knownGoodVersionId,
      accountId: 'account-id',
      apiToken: 'secret-token',
      fetchImpl,
    })

    expect(receipt.activeVersionId).toBe(activeVersionId)
    expect(receipt.knownGoodVersionId).toBe(knownGoodVersionId)
    expect(receipt.knownGoodReleaseSha).toBe('unverified')
    expect(receipt.activeCrons).toEqual([])
  })

  it('fails closed on mismatched versions or unavailable/malformed Cron state', async () => {
    const validArgs = {
      activeVersion: version(activeVersionId),
      knownGoodVersion: version(knownGoodVersionId),
      expectedActiveVersionId: activeVersionId,
      expectedKnownGoodVersionId: knownGoodVersionId,
      accountId: 'account-id',
      apiToken: 'secret-token',
    }

    await expect(
      createPriorWorkerStateReceipt({
        ...validArgs,
        activeVersion: version(knownGoodVersionId),
        fetchImpl: makeFetch({ success: true, result: { schedules: [] } }),
      }),
    ).rejects.toThrow('does not match the active deployment')
    await expect(
      createPriorWorkerStateReceipt({
        ...validArgs,
        fetchImpl: vi.fn(async () => ({ ok: false, status: 403 })),
      }),
    ).rejects.toThrow('HTTP 403')
    await expect(
      createPriorWorkerStateReceipt({
        ...validArgs,
        fetchImpl: makeFetch({ success: false, result: { schedules: [] } }),
      }),
    ).rejects.toThrow('response is malformed')
    await expect(
      createPriorWorkerStateReceipt({
        ...validArgs,
        fetchImpl: makeFetch({
          success: true,
          result: { schedules: [{ cron: '' }] },
        }),
      }),
    ).rejects.toThrow('invalid schedule')
  })
})

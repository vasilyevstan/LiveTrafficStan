import { describe, expect, it, vi } from 'vitest'
import { readWorkerDeployments } from './read-worker-deployments.mjs'

const accountId = 'account-id'
const apiToken = 'secret-token'

const response = (status, payload) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => payload,
})

describe('read Cloudflare Worker deployments', () => {
  it('reads the fixed Worker deployment endpoint with the production token', async () => {
    const deployments = [{ created_on: '2026-11-29T00:00:00.000Z' }]
    const fetchImpl = vi.fn(async () =>
      response(200, { success: true, result: { deployments } }),
    )

    await expect(
      readWorkerDeployments({ accountId, apiToken, fetchImpl }),
    ).resolves.toEqual(deployments)
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://api.cloudflare.com/client/v4/accounts/account-id/workers/scripts/livetrafficstan/deployments',
      expect.objectContaining({
        headers: {
          Accept: 'application/json',
          Authorization: 'Bearer secret-token',
        },
      }),
    )
  })

  it('treats only the explicit bootstrap Worker-not-found response as an empty list', async () => {
    const fetchImpl = vi.fn(async () =>
      response(404, {
        success: false,
        errors: [{ code: 10007, message: 'Worker not found' }],
      }),
    )

    await expect(
      readWorkerDeployments({
        accountId,
        apiToken,
        allowNotFound: true,
        fetchImpl,
      }),
    ).resolves.toEqual([])
    await expect(
      readWorkerDeployments({ accountId, apiToken, fetchImpl }),
    ).rejects.toThrow('HTTP 404')
  })

  it('fails closed for other errors, extra API errors, or malformed success responses', async () => {
    await expect(
      readWorkerDeployments({
        accountId,
        apiToken,
        allowNotFound: true,
        fetchImpl: vi.fn(async () =>
          response(403, {
            success: false,
            errors: [{ code: 10007, message: 'Worker not found' }],
          }),
        ),
      }),
    ).rejects.toThrow('HTTP 403')
    await expect(
      readWorkerDeployments({
        accountId,
        apiToken,
        allowNotFound: true,
        fetchImpl: vi.fn(async () =>
          response(404, {
            success: false,
            errors: [
              { code: 10007, message: 'Worker not found' },
              { code: 10000, message: 'Other error' },
            ],
          }),
        ),
      }),
    ).rejects.toThrow('HTTP 404')
    await expect(
      readWorkerDeployments({
        accountId,
        apiToken,
        fetchImpl: vi.fn(async () => response(200, { success: true, result: {} })),
      }),
    ).rejects.toThrow('response is malformed')
  })

  it('does not convert an unreadable API response into an empty deployment list', async () => {
    await expect(
      readWorkerDeployments({
        accountId,
        apiToken,
        allowNotFound: true,
        fetchImpl: vi.fn(async () => ({
          ok: false,
          status: 404,
          json: async () => {
            throw new Error('invalid JSON')
          },
        })),
      }),
    ).rejects.toThrow('response is not JSON')
  })
})

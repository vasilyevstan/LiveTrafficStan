import { describe, expect, it } from 'vitest'
import {
  buildSpaceTrackCurationReviewBody,
  planSpaceTrackCurationReviewIssue,
  SPACE_TRACK_CURATION_REVIEW_TITLE,
} from './space-track-curation-review.mjs'

const month = '2026-12'
const reference = {
  id: 'curated-reference-2026-10-17-v6',
  retrievedAt: '2026-10-17T12:17:07.523Z',
  sha256: 'a'.repeat(64),
  records: Array.from({ length: 443 }),
}

describe('monthly Space-Track curation review', () => {
  it('pins the current reference and preserves the manual-review safety constraints', () => {
    expect(SPACE_TRACK_CURATION_REVIEW_TITLE(month))
      .toBe('Monthly orbital curation review (2026-12)')
    expect(buildSpaceTrackCurationReviewBody({ month, reference })).toContain(
      'curated-reference-2026-10-17-v6',
    )
    expect(buildSpaceTrackCurationReviewBody({ month, reference })).toContain(
      'Members: `443`',
    )
    expect(buildSpaceTrackCurationReviewBody({ month, reference })).toContain(
      'do not automatically add, prune, or partially publish records',
    )
    expect(buildSpaceTrackCurationReviewBody({ month, reference })).toContain(
      'does not query Space-Track or CelesTrak',
    )
    expect(buildSpaceTrackCurationReviewBody({ month, reference })).toContain('Refs #735')
  })

  it('creates one issue for a missing monthly review', () => {
    expect(planSpaceTrackCurationReviewIssue({ month, reference })).toMatchObject({
      action: 'create',
      title: 'Monthly orbital curation review (2026-12)',
    })
  })

  it('updates only the current open review when reference identity changes', () => {
    const body = buildSpaceTrackCurationReviewBody({ month, reference })
    expect(planSpaceTrackCurationReviewIssue({
      month, reference, issue: {
        title: SPACE_TRACK_CURATION_REVIEW_TITLE(month),
        state: 'open',
        body,
      },
    }).action).toBe('none')
    expect(planSpaceTrackCurationReviewIssue({
      month, reference: { ...reference, id: 'curated-reference-new-v1' }, issue: {
        title: SPACE_TRACK_CURATION_REVIEW_TITLE(month),
        state: 'open',
        body: 'old body',
      },
    }).action).toBe('update')
  })

  it('does not reopen a completed monthly review', () => {
    expect(planSpaceTrackCurationReviewIssue({
      month, reference, issue: {
        title: SPACE_TRACK_CURATION_REVIEW_TITLE(month),
        state: 'closed',
        body: '',
      },
    }).action).toBe('none')
  })

  it('rejects invalid review periods or reference identity', () => {
    expect(() => buildSpaceTrackCurationReviewBody({
      month: '2026-13', reference,
    })).toThrow('Invalid Space-Track curation review identity')
    expect(() => buildSpaceTrackCurationReviewBody({
      month, reference: { ...reference, sha256: 'invalid' },
    })).toThrow('Invalid Space-Track curation review identity')
  })
})

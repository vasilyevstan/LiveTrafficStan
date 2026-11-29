export const SPACE_TRACK_CURATION_REVIEW_TITLE = (month) =>
  `Monthly orbital curation review (${month})`

const isMonth = (value) => /^\d{4}-(?:0[1-9]|1[0-2])$/.test(value)

export const buildSpaceTrackCurationReviewBody = ({ month, reference }) => {
  if (
    !isMonth(month) ||
    typeof reference?.id !== 'string' ||
    typeof reference.retrievedAt !== 'string' ||
    !Array.isArray(reference.records) ||
    !Number.isSafeInteger(reference.records.length) ||
    !/^[0-9a-f]{64}$/.test(reference.sha256 ?? '')
  ) {
    throw new Error('Invalid Space-Track curation review identity')
  }

  return [
    `<!-- space-track-curation-review:${month} -->`,
    `Review the hand-maintained curated orbital membership for ${month}.`,
    '',
    'Current reference:',
    `- Revision: \`${reference.id}\``,
    `- Retrieved: \`${reference.retrievedAt}\``,
    `- Members: \`${reference.records.length}\``,
    `- SHA-256: \`${reference.sha256}\``,
    '',
    'Review current source evidence for decayed or short-lived visiting objects, and assess the altitude margin for proposed additions. Record either the evidence-backed membership changes or that no change is warranted.',
    '',
    'Safety constraints:',
    '- Membership changes require a reviewed pull request; do not automatically add, prune, or partially publish records.',
    '- Preserve exact membership, all-or-nothing publication, the 300 km runtime rejection, and the 24-hour hard expiry.',
    '- The existing two-hour element refresh is separate from this membership review. This workflow does not query Space-Track or CelesTrak and does not force a refresh.',
    '',
    'Refs #735',
  ].join('\n')
}

export const planSpaceTrackCurationReviewIssue = ({ month, reference, issue }) => {
  const title = SPACE_TRACK_CURATION_REVIEW_TITLE(month)
  const body = buildSpaceTrackCurationReviewBody({ month, reference })
  if (!issue) return { action: 'create', title, body }
  if (issue.title !== title) {
    throw new Error('Existing curation review issue has an unexpected title')
  }
  if (issue.state !== 'open' || issue.body === body) return { action: 'none' }
  return { action: 'update', title, body }
}

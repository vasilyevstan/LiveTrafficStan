import reference from '../src/config/spaceTrackCurationReference.json' with {
  type: 'json',
}
import { planSpaceTrackCurationReviewIssue } from './space-track-curation-review.mjs'

const apiBase = 'https://api.github.com'
const repository = process.env.GITHUB_REPOSITORY
const token = process.env.GITHUB_TOKEN
const assignee = process.env.SPACE_TRACK_CURATION_REVIEW_ASSIGNEE
const month = new Date().toISOString().slice(0, 7)

if (!/^[^/]+\/[^/]+$/.test(repository ?? '')) {
  throw new Error('GITHUB_REPOSITORY must be set to owner/repository')
}
if (!token) throw new Error('GITHUB_TOKEN is required')
if (!assignee) {
  throw new Error('SPACE_TRACK_CURATION_REVIEW_ASSIGNEE is required')
}

const request = async (endpoint, { method = 'GET', body } = {}) => {
  const response = await fetch(`${apiBase}${endpoint}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  if (!response.ok) {
    const responseBody = await response.text()
    throw new Error(
      `GitHub API ${method} ${endpoint} failed with HTTP ${response.status}: ${responseBody}`,
    )
  }
  return response.status === 204 ? undefined : response.json()
}

const title = `Monthly orbital curation review (${month})`
const query = `repo:${repository} is:issue in:title "${title}"`
const results = await request(
  `/search/issues?q=${encodeURIComponent(query)}&per_page=100`,
)
const matches = results.items.filter(
  (issue) => issue.title === title && !issue.pull_request,
)
if (matches.length > 1) {
  throw new Error(`Found duplicate curation review issues for ${month}`)
}

const issue = matches[0]
const plan = planSpaceTrackCurationReviewIssue({
  month,
  reference,
  issue: issue
    ? { title: issue.title, state: issue.state, body: issue.body }
    : undefined,
})
let result
if (plan.action === 'create') {
  result = await request(`/repos/${repository}/issues`, {
    method: 'POST',
    body: { title: plan.title, body: plan.body, assignees: [assignee] },
  })
} else if (plan.action === 'update') {
  result = await request(`/repos/${repository}/issues/${issue.number}`, {
    method: 'PATCH',
    body: { body: plan.body },
  })
}

const summary = plan.action === 'none'
  ? `Monthly orbital curation review ${month} already exists or is complete.`
  : `Monthly orbital curation review ${month}: ${plan.action}${result?.html_url ? ` ([#${result.number}](${result.html_url}))` : ''}.`
console.log(summary)

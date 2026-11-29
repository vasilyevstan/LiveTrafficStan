import { readFile } from 'node:fs/promises'

const [versionPath, expectedReleaseSha] = process.argv.slice(2)
const releaseShaPattern = /^[0-9a-f]{40}$/

if (!versionPath || !expectedReleaseSha || process.argv.length !== 4) {
  throw new Error(
    'Usage: node scripts/resolve-target-release-sha.mjs ' +
      '<version.json> <expected-release-sha>',
  )
}
if (!releaseShaPattern.test(expectedReleaseSha)) {
  throw new Error('The expected release SHA is invalid')
}

const version = JSON.parse(await readFile(versionPath, 'utf8'))
const bindings = version?.resources?.bindings
if (!Array.isArray(bindings)) {
  throw new Error('Cloudflare version bindings are unavailable')
}
const matches = bindings.filter((binding) => binding?.name === 'RELEASE_SHA')
if (matches.length !== 1) {
  throw new Error('Cloudflare version must have exactly one RELEASE_SHA binding')
}
const release = matches[0]
if (
  release.type !== 'plain_text' ||
  !releaseShaPattern.test(release.text ?? '') ||
  release.text !== expectedReleaseSha
) {
  throw new Error(
    `Cloudflare version RELEASE_SHA does not match target ${expectedReleaseSha}`,
  )
}

console.log(release.text)

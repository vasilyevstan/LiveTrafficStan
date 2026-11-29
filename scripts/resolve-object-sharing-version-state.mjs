import { appendFile, readFile } from 'node:fs/promises'

const [versionPath, outputPath] = process.argv.slice(2)
const databaseIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

if (!versionPath || !outputPath || process.argv.length !== 4) {
  throw new Error(
    'Usage: node scripts/resolve-object-sharing-version-state.mjs ' +
      '<version.json> <github-output>',
  )
}

const version = JSON.parse(await readFile(versionPath, 'utf8'))
const bindings = version?.resources?.bindings
if (!Array.isArray(bindings)) {
  throw new Error('Cloudflare version bindings are unavailable')
}

const namedBindings = (name) =>
  bindings.filter((binding) => binding?.name === name)
const flags = namedBindings('OBJECT_SHARING_ENABLED')
const databases = namedBindings('OBJECT_SHARES')

if (flags.length > 1 || databases.length > 1) {
  throw new Error('Cloudflare version has duplicate object-sharing bindings')
}

let enabled = 'false'
if (flags.length === 1) {
  const flag = flags[0]
  if (
    flag.type !== 'plain_text' ||
    (flag.text !== 'true' && flag.text !== 'false')
  ) {
    throw new Error('Cloudflare version has an invalid object-sharing flag')
  }
  enabled = flag.text
} else if (databases.length > 0) {
  throw new Error('Cloudflare version has an object-sharing database without its flag')
}

let databaseId = 'none'
if (databases.length === 1) {
  const database = databases[0]
  const resolvedDatabaseId = database.id ?? database.database_id
  if (
    database.type !== 'd1' ||
    !databaseIdPattern.test(resolvedDatabaseId ?? '') ||
    (database.id && database.database_id && database.id !== database.database_id)
  ) {
    throw new Error('Cloudflare version has an invalid object-sharing database')
  }
  databaseId = resolvedDatabaseId
}
if (enabled === 'true' && databaseId === 'none') {
  throw new Error('Enabled object sharing lacks its D1 database binding')
}

await appendFile(
  outputPath,
  `enabled=${enabled}\ndatabase-id=${databaseId}\n`,
)
console.log(`Resolved target object sharing: ${enabled}`)

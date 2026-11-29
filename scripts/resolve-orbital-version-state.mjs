import { readFile } from 'node:fs/promises'

const inputPath = process.argv[2]
const requestedOutput = process.argv[3] ?? 'enabled'
if (
  !inputPath ||
  process.argv.length > 4 ||
  !['enabled', 'source'].includes(requestedOutput)
) {
  throw new Error(
    'Usage: node scripts/resolve-orbital-version-state.mjs ' +
      '<version.json> [enabled|source]',
  )
}

const version = JSON.parse(await readFile(inputPath, 'utf8'))
const bindings = version?.resources?.bindings
if (!Array.isArray(bindings)) {
  throw new Error('Cloudflare version bindings are unavailable')
}

const namedBindings = (name) =>
  bindings.filter((binding) => binding?.name === name)

const sourceBindings = namedBindings('ORBITAL_CATALOG_SOURCE')
if (sourceBindings.length > 1) {
  throw new Error('Cloudflare version has duplicate orbital source bindings')
}
let orbitalSource = 'celestrak'
if (sourceBindings.length === 1) {
  const source = sourceBindings[0]
  if (
    source.type !== 'plain_text' ||
    !['celestrak', 'space-track'].includes(source.text)
  ) {
    throw new Error('Cloudflare version has an invalid orbital source')
  }
  orbitalSource = source.text
}

const flagBindings = namedBindings('ORBITAL_CATALOG_ENABLED')
let orbitalEnabled = 'false'
if (flagBindings.length > 0) {
  if (flagBindings.length !== 1) {
    throw new Error('Cloudflare version has duplicate orbital flags')
  }
  const flag = flagBindings[0]
  if (
    flag.type !== 'plain_text' ||
    (flag.text !== 'true' && flag.text !== 'false')
  ) {
    throw new Error('Cloudflare version has an invalid orbital flag')
  }

  if (flag.text === 'true') {
    const kvBindings = namedBindings('ORBITAL_CATALOG')
    const coordinatorBindings = namedBindings(
      'ORBITAL_CATALOG_COORDINATOR',
    )
    if (
      kvBindings.length !== 1 ||
      kvBindings[0]?.type !== 'kv_namespace' ||
      coordinatorBindings.length !== 1 ||
      coordinatorBindings[0]?.type !== 'durable_object_namespace'
    ) {
      throw new Error(
        'Enabled Cloudflare version lacks exact orbital bindings',
      )
    }
  }

  orbitalEnabled = flag.text
}

console.log(requestedOutput === 'source' ? orbitalSource : orbitalEnabled)

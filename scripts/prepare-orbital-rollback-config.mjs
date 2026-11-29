import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

const args = new Map()
for (let index = 2; index < process.argv.length; index += 2) {
  const name = process.argv[index]
  const value = process.argv[index + 1]
  if (!name?.startsWith('--') || !value) {
    throw new Error(
      'Usage: node scripts/prepare-orbital-rollback-config.mjs ' +
        '--input <path> --output <path> --wrapper <path>',
    )
  }
  args.set(name.slice(2), value)
}

const required = (name) => {
  const value = args.get(name)
  if (!value) throw new Error(`Missing --${name}`)
  return value
}

const inputPath = resolve(required('input'))
const outputPath = resolve(required('output'))
const wrapperPath = resolve(required('wrapper'))
const marineEnabled = args.get('marine-enabled') ?? 'false'
const airportBoardsEnabled = args.get('airport-boards-enabled') ?? 'false'
const objectSharingEnabled = args.get('object-sharing-enabled') ?? 'false'
const databaseIdArgument = args.get('object-shares-database-id') ?? 'none'
const objectSharesDatabaseId =
  databaseIdArgument === 'none' ? '' : databaseIdArgument
if (airportBoardsEnabled !== 'true' && airportBoardsEnabled !== 'false') {
  throw new Error('--airport-boards-enabled must be true or false')
}
if (marineEnabled !== 'true' && marineEnabled !== 'false') {
  throw new Error('--marine-enabled must be true or false')
}
if (objectSharingEnabled !== 'true' && objectSharingEnabled !== 'false') {
  throw new Error('--object-sharing-enabled must be true or false')
}
if (
  objectSharesDatabaseId &&
  !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
    objectSharesDatabaseId,
  )
) {
  throw new Error('--object-shares-database-id must be a lowercase UUID')
}
if (objectSharingEnabled === 'true' && !objectSharesDatabaseId) {
  throw new Error('Enabled object sharing requires its target D1 database ID')
}
const config = JSON.parse(await readFile(inputPath, 'utf8'))
const inputDirectory = dirname(inputPath)
const targetMain = resolve(inputDirectory, config.main)
if (marineEnabled === 'true' && !config.exports?.MarineTrafficRelay) {
  throw new Error('This rollback target does not support the marine supplement')
}
if (airportBoardsEnabled === 'true' && !config.exports?.AirportBoardCoordinator) {
  throw new Error('This rollback target does not support airport boards')
}

await writeFile(
  wrapperPath,
  [
    `import targetWorker from ${JSON.stringify(targetMain)}`,
    `export * from ${JSON.stringify(targetMain)}`,
    '',
    'export class OrbitalCatalogCoordinator {',
    '  async fetch() {',
    "    return new Response('Orbital coordinator unavailable during rollback', {",
    '      status: 503,',
    "      headers: { 'Cache-Control': 'no-store' },",
    '    })',
    '  }',
    '}',
    '',
    ...(!config.exports?.AirportBoardCoordinator ? [
      'export class AirportBoardCoordinator {',
      '  async fetch() {',
      "    return new Response('Airport boards unavailable during rollback', {",
      '      status: 503,',
      "      headers: { 'Cache-Control': 'no-store' },",
      '    })',
      '  }',
      '}',
      '',
    ] : []),
    'export default targetWorker',
    '',
  ].join('\n'),
)

config.main = wrapperPath
if (config.assets?.directory) {
  config.assets.directory = resolve(
    inputDirectory,
    config.assets.directory,
  )
}
config.triggers = { crons: [] }
delete config.kv_namespaces
config.vars = {
  ...config.vars,
  OBJECT_SHARING_ENABLED: objectSharingEnabled,
}
const databases = (config.d1_databases ?? []).filter(
  (database) => database.binding !== 'OBJECT_SHARES',
)
if (objectSharesDatabaseId) {
  databases.push({
    binding: 'OBJECT_SHARES',
    database_name: 'livetrafficstan-object-shares',
    database_id: objectSharesDatabaseId,
  })
}
if (databases.length) config.d1_databases = databases
else delete config.d1_databases
const bindings = (config.durable_objects?.bindings ?? []).filter((binding) =>
  binding.name !== 'ORBITAL_CATALOG_COORDINATOR' &&
  binding.name !== 'MARINE_TRAFFIC_RELAY' &&
  binding.name !== 'AIRPORT_BOARD_COORDINATOR',
)
if (marineEnabled === 'true') {
  bindings.push({ name: 'MARINE_TRAFFIC_RELAY', class_name: 'MarineTrafficRelay' })
}
if (airportBoardsEnabled === 'true') {
  bindings.push({ name: 'AIRPORT_BOARD_COORDINATOR', class_name: 'AirportBoardCoordinator' })
}
if (bindings.length) config.durable_objects = { ...config.durable_objects, bindings }
else delete config.durable_objects
config.exports = {
  ...config.exports,
  OrbitalCatalogCoordinator: {
    type: 'durable-object',
    storage: 'sqlite',
  },
  AirportBoardCoordinator: {
    type: 'durable-object',
    storage: 'sqlite',
  },
}

await writeFile(outputPath, `${JSON.stringify(config, null, 2)}\n`)
console.log(`Prepared orbital-compatible rollback config ${outputPath}`)

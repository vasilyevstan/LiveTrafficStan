import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const args = new Map()
for (let index = 2; index < process.argv.length; index += 2) {
  const name = process.argv[index]
  const value = process.argv[index + 1]
  if (!name?.startsWith('--') || !value) {
    throw new Error(
      'Usage: node scripts/prepare-rollback-trigger-config.mjs ' +
        '--output <path> --orbital-enabled <true|false> ' +
        '--orbital-source <celestrak|space-track> ' +
        '--object-shares-database-id <uuid|none>',
    )
  }
  args.set(name.slice(2), value)
}

const required = (name) => {
  const value = args.get(name)
  if (!value) throw new Error(`Missing --${name}`)
  return value
}

const outputPath = resolve(required('output'))
const orbitalEnabled = required('orbital-enabled')
const orbitalSource = required('orbital-source')
const databaseId = required('object-shares-database-id')

if (!['true', 'false'].includes(orbitalEnabled)) {
  throw new Error('--orbital-enabled must be true or false')
}
if (!['celestrak', 'space-track'].includes(orbitalSource)) {
  throw new Error('--orbital-source must be celestrak or space-track')
}
if (
  databaseId !== 'none' &&
  !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
    databaseId,
  )
) {
  throw new Error('--object-shares-database-id must be a lowercase UUID or none')
}

const crons =
  orbitalEnabled === 'true'
    ? [orbitalSource === 'space-track' ? '17,47 * * * *' : '17 */2 * * *']
    : databaseId === 'none'
      ? []
      : ['47 * * * *']

await writeFile(
  outputPath,
  `${JSON.stringify({ name: 'livetrafficstan', triggers: { crons } }, null, 2)}\n`,
)
console.log(`Prepared rollback trigger config ${outputPath}`)

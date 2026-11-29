import { readFile } from 'node:fs/promises'

const versionPath = process.argv[2]
if (!versionPath || process.argv.length !== 3) {
  throw new Error(
    'Usage: node scripts/verify-target-aircraft-delivery.mjs <version.json>',
  )
}

const version = JSON.parse(await readFile(versionPath, 'utf8'))
const bindings = version?.resources?.bindings
if (!Array.isArray(bindings)) {
  throw new Error('Cloudflare version bindings are unavailable')
}

const deliveryBindings = bindings.filter(
  (binding) => binding?.name === 'AIRCRAFT_DELIVERY',
)
if (
  deliveryBindings.length !== 1 ||
  deliveryBindings[0]?.type !== 'plain_text' ||
  deliveryBindings[0]?.text !== 'oci-private-relay'
) {
  throw new Error(
    'Rollback target must declare exactly one oci-private-relay AIRCRAFT_DELIVERY binding',
  )
}

console.log('oci-private-relay')

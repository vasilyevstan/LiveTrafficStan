import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const workflow = readFileSync(
  join(repositoryRoot, '.github/workflows/deploy-production.yml'),
  'utf8',
)
const validationWorkflow = readFileSync(
  join(repositoryRoot, '.github/workflows/validate.yml'),
  'utf8',
)
const wrangler = JSON.parse(
  readFileSync(join(repositoryRoot, 'wrangler.jsonc'), 'utf8'),
)
const secretsScript = readFileSync(
  join(repositoryRoot, 'scripts/prepare-production-secrets.mjs'),
  'utf8',
)

describe('production deployment workflow', () => {
  it('requires successful exact-main validation before credentials and deploy-specific work', () => {
    const validationIndex = workflow.indexOf(
      '- name: Require exact-main validation',
    )
    expect(validationIndex).toBeGreaterThan(
      workflow.indexOf('- name: Verify current main'),
    )
    expect(validationIndex).toBeLessThan(
      workflow.indexOf('- name: Verify deployment credentials'),
    )
    expect(workflow).toContain('  actions: read')
    expect(workflow).toContain('  checks: read')
    expect(workflow).toContain(
      'actions/workflows/validate.yml/runs?head_sha=$EXPECTED_SHA&event=push&branch=main',
    )
    expect(workflow).toContain(
      '.path == ".github/workflows/validate.yml"',
    )
    expect(workflow).toContain('.event == "push"')
    expect(workflow).toContain('.head_branch == "main"')
    expect(workflow).toContain('.head_sha == env.EXPECTED_SHA')
    expect(workflow).toContain('.app.slug')
    expect(workflow).toContain('"$check_sha" == "$EXPECTED_SHA"')
    expect(workflow).toContain('"$check_status" == completed')
    expect(workflow).toContain('"$check_conclusion" == success')
    expect(workflow).toContain('"$check_app" == github-actions')
    expect(workflow).toContain('for attempt in {1..18}')
    expect(workflow).toContain('sleep 10')
    expect(workflow).toContain('if [[ ! "$check_run_id" =~ ^[0-9]+$ ]]')
    expect(workflow).toContain('No successful canonical push:main validation')
    expect(validationWorkflow).toContain('name: validate')
    expect(workflow).not.toContain('- name: Lint')
    expect(workflow).not.toContain('- name: Type-check')
    expect(workflow).not.toContain('- name: Test')
    expect(workflow).not.toContain('- name: Check vessel photos')
    expect(workflow).not.toContain('- name: Check orbital catalog')
    expect(workflow).not.toContain('- name: Check orbital enrichment')
    expect(workflow).toContain('npm run check:starlink-catalog -- --require-bootstrap')
    expect(workflow).toContain('run: npm run check:deploy')
  })

  it('snapshots default-off sharing variables without adding a dispatch input or a secret', () => {
    expect(workflow).toContain("OBJECT_SHARING_ENABLED: ${{ vars.OBJECT_SHARING_ENABLED || 'false' }}")
    expect(workflow).toContain('OBJECT_SHARES_DATABASE_ID: ${{ vars.OBJECT_SHARES_DATABASE_ID }}')
    expect(workflow).toContain('VITE_OBJECT_SHARING_ENABLED: ${{ env.OBJECT_SHARING_ENABLED }}')
    expect(workflow).toContain('--object-sharing-enabled "$OBJECT_SHARING_ENABLED"')
    expect(workflow).not.toContain('      object_sharing_enabled:')
    expect(workflow).not.toContain('secrets.OBJECT_SHARES')
    expect(workflow).toContain('[[ "$OBJECT_SHARING_ENABLED" == true || "$OBJECT_SHARING_ENABLED" == false ]]')
  })
  it('defaults to the production-qualified native source while retaining explicit legacy rollback', () => {
    const source = workflow.match(/      orbital_source:([\s\S]*?)(?=\n      \w+:)/)?.[1]
    expect(source).toContain('default: space-track')
    expect(source).toContain('          - celestrak')
    expect(source).toContain('          - space-track')
    expect(source).toContain('no automatic source fallback')
    expect(workflow).toContain('--orbital-source "$ORBITAL_SOURCE"')
  })
  it('always removes the fixed plaintext secrets file for native-only success and failure as well as old selections', () => {
    const cleanup = workflow.match(/- name: Remove production secrets file([\s\S]*?)(?=\n      - name:)/)?.[1]
    expect(cleanup).toBeDefined()
    expect(cleanup).toContain('if: always()')
    expect(cleanup).not.toContain('if: always() &&')
    expect(cleanup).toContain('SECRETS_FILE: ${{ runner.temp }}/wrangler-production-secrets.json')
    expect(cleanup).toContain('run: rm -f "$SECRETS_FILE"')
    expect(workflow).toContain("inputs.orbital_catalog_enabled && inputs.orbital_source == 'space-track'")
    expect(workflow).not.toContain('VITE_SPACE_TRACK_PASSWORD')
  })
  it('uses a fixed aircraft delivery choice and records it in smoke', () => {
    expect(workflow).toContain('aircraft_delivery:')
    expect(workflow).not.toContain('          - worker-proxy')
    expect(workflow).toContain('          - oci-private-relay')
    expect(workflow).not.toContain('          - adsb-lol-direct')
    expect(workflow).toContain(
      'VITE_AIRCRAFT_ENDPOINT: /api/aircraft',
    )
    expect(workflow).toContain(
      '"${{ inputs.sha }}"\n          "${{ inputs.aircraft_delivery }}"',
    )
    expect(workflow).toContain(
      'echo "- Aircraft delivery: \\`${{ inputs.aircraft_delivery }}\\`"',
    )
    expect(workflow).not.toContain('npx wrangler secret put')
    expect(workflow).toContain('Prepare production secrets file')
    expect(secretsScript).toContain(
      'secrets.AIRCRAFT_RELAY_AUTH_TOKEN = token',
    )
    expect(workflow).toContain(
      "format('--secrets-file {0}/wrangler-production-secrets.json', runner.temp)",
    )
    expect(workflow).toContain('Remove production secrets file')
    expect(workflow).toContain('run: rm -f "$SECRETS_FILE"')
    expect(workflow).toContain(
      '--var AIRCRAFT_DELIVERY:${{ inputs.aircraft_delivery }}',
    )
    expect(wrangler.vpc_services).toEqual([
      {
        binding: 'AIRCRAFT_RELAY',
        service_id: '01a0df44-6600-79a2-a14f-88b6606869fb',
      },
    ])
  })

  it('keeps plausible-route activation build-only and credential-free', () => {
    expect(workflow).toContain(
      'description: Enable direct ADSB.lol plausible-route lookup',
    )
    expect(workflow).toContain(
      'VITE_FLIGHT_ROUTE_ENABLED: ${{ inputs.flight_route_enabled }}',
    )
    expect(workflow).not.toContain('AVIATIONSTACK')
    expect(workflow).not.toContain('FLIGHT_ROUTE_QUOTA')
  })

  it('retains the marine state identity without enabling its binding by default', () => {
    expect(wrangler.durable_objects).toBeUndefined()
    expect(wrangler.exports).toEqual({
      FlightRouteQuota: {
        type: 'durable-object',
        state: 'deleted',
      },
      MarineTrafficRelay: {
        type: 'durable-object',
        storage: 'sqlite',
      },
      AirportBoardCoordinator: {
        type: 'durable-object',
        storage: 'sqlite',
      },
    })
  })

  it('keeps marine credentials server-side and includes them in the atomic deployment', () => {
    expect(workflow).toContain('marine_supplement_enabled:')
    expect(workflow).toContain('VITE_MARINE_SUPPLEMENT_ENABLED: ${{ inputs.marine_supplement_enabled }}')
    expect(workflow).toContain('--marine-enabled "$MARINE_ENABLED"')
    expect(workflow).toContain('--var MARINE_SUPPLEMENT_ENABLED:${{ inputs.marine_supplement_enabled }}')
    expect(workflow).toContain('node scripts/prepare-production-secrets.mjs')
    expect(secretsScript).toContain("['AISSTREAM_API_KEY', 'OPENWATERS_AIS_TOKEN']")
    expect(secretsScript).toContain('JSON.stringify(secrets)')
    expect(workflow).not.toContain('VITE_AISSTREAM_API_KEY')
    expect(workflow).not.toContain('VITE_OPENWATERS_AIS_TOKEN')
    expect(workflow).not.toContain('OPENWATERS_AIS_IDENTITY_PRIVATE_KEY')
  })

  it('gates the orbital catalog behind coordinated scheduled storage', () => {
    expect(workflow).toContain('orbital_catalog_enabled:')
    expect(validationWorkflow).toContain('npm run check:orbital-catalog')
    expect(workflow).toContain('node scripts/resolve-orbital-kv.mjs')
    expect(workflow).toContain(
      'node scripts/prepare-wrangler-config.mjs',
    )
    expect(workflow).toContain(
      '--config ${{ runner.temp }}/wrangler-production.jsonc',
    )
    expect(workflow).toContain(
      '--var ORBITAL_CATALOG_ENABLED:${{ inputs.orbital_catalog_enabled }}',
    )
    expect(workflow).toContain(
      '"${{ inputs.aircraft_delivery }}"\n          "${{ inputs.orbital_catalog_enabled }}"',
    )
    expect(workflow).toContain(
      'echo "- Orbital catalog enabled: \\`${{ inputs.orbital_catalog_enabled }}\\`"',
    )
    expect(workflow).toContain(
      'echo "- Orbital coordinator enabled: \\`${{ inputs.orbital_catalog_enabled }}\\`"',
    )
    expect(workflow).toContain('starlink_catalog_enabled:')
    expect(workflow).toContain(
      'The Starlink catalog requires the curated orbital catalog.',
    )
    expect(workflow).toContain(
      'npm run check:starlink-catalog -- --require-bootstrap',
    )
    expect(workflow).toContain(
      '--starlink-enabled "$STARLINK_ENABLED"',
    )
    expect(workflow).toContain(
      '--var "STARLINK_CATALOG_ENABLED:$STARLINK_ENABLED"',
    )
    expect(workflow).toContain(
      '--var STARLINK_CATALOG_ENABLED:${{ inputs.starlink_catalog_enabled }}',
    )
    expect(workflow).toContain(
      '"${{ inputs.orbital_catalog_enabled }}"\n          "${{ inputs.starlink_catalog_enabled }}"',
    )
    expect(workflow).toContain(
      'echo "- Starlink catalog enabled: \\`${{ inputs.starlink_catalog_enabled }}\\`"',
    )
  })

  it('gates airport boards and deploys the private key atomically without exposing it to the client', () => {
    expect(workflow).toContain('airport_boards_enabled:')
    expect(workflow).toContain('VITE_AIRPORT_BOARDS_ENABLED: ${{ inputs.airport_boards_enabled }}')
    expect(workflow).toContain('--airport-boards-enabled "$AIRPORT_BOARDS_ENABLED"')
    expect(workflow).toContain('--var AIRPORT_BOARDS_ENABLED:${{ inputs.airport_boards_enabled }}')
    expect(workflow).toContain('AERODATABOX_RAPIDAPI_KEY: ${{ secrets.AERODATABOX_RAPIDAPI_KEY }}')
    expect(secretsScript).toContain('secrets.AERODATABOX_RAPIDAPI_KEY = key')
    expect(workflow).not.toContain('VITE_AERODATABOX')
    expect(workflow).not.toContain('wrangler secret put')
    expect(workflow).toContain('"${{ inputs.starlink_catalog_enabled }}"\n          "${{ inputs.airport_boards_enabled }}"')
  })

  it('records the active Cloudflare version and verified Static Asset identity', () => {
    expect(workflow).toContain('Capture release build timestamp')
    expect(workflow).toContain('Capture release Static Asset hashes')
    expect(workflow).toContain('id: release-assets')
    expect(workflow).toContain(
      'VITE_RELEASE_TIMESTAMP: ${{ steps.release-metadata.outputs.release-timestamp }}',
    )
    expect(workflow).toContain(
      'npx wrangler deployments list --name livetrafficstan --json',
    )
    expect(workflow).toContain(
      'node scripts/resolve-active-worker-version.mjs',
    )
    expect(workflow).toContain(
      'node scripts/resolve-wrangler-version-tag.mjs',
    )
    expect(workflow).toContain(
      '--tag copilot-${{ github.run_id }}-${{ github.run_attempt }}',
    )
    expect(workflow).toContain(
      'WRANGLER_OUTPUT_FILE_PATH: ${{ runner.temp }}/wrangler-deploy-output.jsonl',
    )
    expect(workflow).toContain('Capture deployed Cloudflare version')
    expect(workflow).toContain(
      'node scripts/resolve-deploy-output-version-id.mjs',
    )
    expect(workflow).toContain(
      'EXPECTED_VERSION_ID: ${{ steps.published-version.outputs.version-id }}',
    )
    expect(workflow).toContain(
      'DEPLOYMENT_TAG: copilot-${{ github.run_id }}-${{ github.run_attempt }}',
    )
    expect(workflow).toContain(
      'if: always() && steps.deploy.outcome != \'skipped\'',
    )
    expect(workflow).toContain(
      'node scripts/resolve-target-release-sha.mjs',
    )
    expect(workflow).toContain(
      'node scripts/resolve-target-static-asset-identity.mjs',
    )
    expect(workflow).toContain('--require-metadata')
    expect(workflow).toContain('--var "RELEASE_INDEX_SHA256:$INDEX_SHA256"')
    expect(workflow).toContain('--var "RELEASE_SW_SHA256:$SERVICE_WORKER_SHA256"')
    expect(workflow).toContain('--var "RELEASE_TIMESTAMP:$RELEASE_TIMESTAMP"')
    expect(workflow).toContain(
      '--var RELEASE_INDEX_SHA256:${{ steps.release-assets.outputs.index-sha256 }}',
    )
    expect(workflow).toContain('"https://trackstan.xyz"')
    expect(workflow).toContain('DEPLOYMENT_URL: https://trackstan.xyz')
    expect(workflow).not.toContain('steps.deploy.outputs.deployment-url ||')
    expect(workflow).toContain(
      'Publication and smoke passed, but a separate deployment step failed.',
    )
    expect(workflow).toContain(
      'ACTIVE_RELEASE_VERIFIED: ${{ steps.active-version.outcome == \'success\' && \'true\' || \'false\' }}',
    )
    expect(workflow).toContain(
      'ACTIVE_VERSION_ID: ${{ steps.active-version.outputs.version-id || \'unverified\' }}',
    )
    expect(workflow).toContain(
      'INDEX_SHA256: ${{ steps.smoke.outputs.static_asset_index_sha256 || \'unavailable\' }}',
    )
    expect(workflow).toContain(
      'SERVICE_WORKER_SHA256: ${{ steps.smoke.outputs.static_asset_sw_sha256 || \'unavailable\' }}',
    )
  })
})

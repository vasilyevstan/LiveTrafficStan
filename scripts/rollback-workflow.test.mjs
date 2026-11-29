import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const workflow = readFileSync(
  join(repositoryRoot, '.github/workflows/rollback-production.yml'),
  'utf8',
)
const smoke = readFileSync(
  join(repositoryRoot, 'scripts/smoke-production.mjs'),
  'utf8',
)
const smokePolicy = readFileSync(
  join(repositoryRoot, 'scripts/smoke-policy.mjs'),
  'utf8',
)

describe('production rollback workflow', () => {
  it('serializes rollback with deployment and verifies current main', () => {
    expect(workflow).toContain('group: production-deployment')
    expect(workflow).toContain(
      'test "$(git rev-parse origin/main)" = "$CURRENT_MAIN_SHA"',
    )
    expect(workflow).toContain(
      'git merge-base --is-ancestor "$TARGET_SHA" "$CURRENT_MAIN_SHA"',
    )
  })

  it('restores only an exact recorded version and reruns current smoke policy', () => {
    expect(workflow).toContain('npx wrangler rollback "$TARGET_VERSION_ID"')
    expect(workflow).toContain('--message "GitHub rollback to $TARGET_SHA"')
    expect(workflow).toContain('--yes')
    expect(workflow).toContain(
      "if: steps.target-orbital.outputs.enabled == 'true'",
    )
    expect(workflow).toContain(
      "if: steps.target-orbital.outputs.enabled == 'false'",
    )
    expect(workflow).toContain(
      'prepare-orbital-rollback-config.mjs',
    )
    expect(workflow).toContain(
      '--config "$RUNNER_TEMP/wrangler-rollback.jsonc"',
    )
    expect(workflow).toContain(
      '--message "GitHub Actions run ${{ github.run_id }} attempt ${{ github.run_attempt }} compatible rollback to $TARGET_SHA"',
    )
    expect(workflow).toContain(
      'cp scripts/smoke-production.mjs "$RUNNER_TEMP/smoke-production.mjs"',
    )
    expect(workflow).toContain(
      'cp "$RUNNER_TEMP/smoke-production.mjs" scripts/smoke-production.mjs',
    )
    expect(workflow).toContain('echo "- Smoke: $SMOKE_RESULT (step $SMOKE_OUTCOME)"')
    expect(workflow).toContain("steps.smoke.outputs.smoke_result || 'incomplete'")
    expect(workflow).toContain("steps.restore-cron.outcome == 'success'")
    expect(workflow).toContain(
      '"$DEPLOYMENT_URL"\n          "${{ inputs.target_sha }}"\n          "${{ inputs.aircraft_delivery }}"',
    )
    expect(workflow).toContain(
      'description: Canonical public production URL; must be https://trackstan.xyz',
    )
    expect(workflow).toContain(
      'if [[ "$DEPLOYMENT_URL" != "https://trackstan.xyz" ]]',
    )
    expect(workflow).toContain('url: https://trackstan.xyz')
    expect(workflow).toContain('DEPLOYMENT_URL: https://trackstan.xyz')
    expect(smoke).toContain(
      "await import('../worker/orbitalCatalog.ts')",
    )
    expect(smoke).toContain(
      'resolveTargetOrbitalSmokeContract(targetOrbitalContract)',
    )
    expect(smoke).toContain(
      'verifyTargetOrbitalCatalog({',
    )
    expect(smoke).toContain(
      'targetOrbitalSmokeContract.bootstrapPath',
    )
    expect(smoke).not.toContain(
      'targetOrbitalContract.ORBITAL_CATALOG_V2_ACCEPT',
    )
    expect(smoke).not.toContain(
      'targetOrbitalContract.validateLegacyOrbitalCatalogSnapshot',
    )
    expect(smokePolicy).toContain("'schema1-only'")
    expect(smokePolicy).toContain("'schema2-only'")
    expect(smokePolicy).toContain("'dual-representation'")
    expect(smokePolicy).toContain(
      'const defaultResponse = await fetchResponse(url)',
    )
  })

  it('keeps the target build flags explicit', () => {
    expect(workflow).toContain("if: inputs.artifact == 'application'")
    expect(workflow).toContain("if: inputs.artifact == 'pwa-retirement'")
    expect(workflow).toContain('npm run build:pwa-retire')
    expect(workflow).toContain(
      'VITE_AIRCRAFT_PHOTO_ENABLED: ${{ inputs.aircraft_photo_enabled }}',
    )
    expect(workflow).toContain('aircraft_delivery:')
    expect(workflow).toContain('default: oci-private-relay')
    expect(workflow).toContain('          - oci-private-relay')
    expect(workflow).not.toContain('          - worker-proxy')
    expect(workflow).not.toContain('          - adsb-lol-direct')
    expect(workflow).toContain(
      'aircraft_endpoint_explicit:',
    )
    expect(workflow).toMatch(
      /aircraft_endpoint_explicit:\n\s+description: Confirm the target build explicitly set VITE_AIRCRAFT_ENDPOINT\n\s+required: true\n\s+default: false/,
    )
    expect(workflow).toContain(
      'AIRCRAFT_ENDPOINT_EXPLICIT: ${{ inputs.aircraft_endpoint_explicit }}',
    )
    expect(workflow).toContain(
      'export VITE_AIRCRAFT_ENDPOINT="$AIRCRAFT_ENDPOINT"',
    )
    expect(workflow).toContain(
      'Production rollback supports only the private OCI relay delivery mode.',
    )
    expect(workflow).toContain(
      'Rollback requires explicit confirmation that the target build set its aircraft endpoint.',
    )
    expect(workflow.indexOf('Production rollback supports only the private OCI relay delivery mode.')).toBeLessThan(
      workflow.indexOf('npx wrangler rollback'),
    )
    expect(workflow.indexOf('Production rollback supports only the private OCI relay delivery mode.')).toBeLessThan(
      workflow.indexOf('npx wrangler deploy'),
    )
    expect(workflow).toContain(
      'VITE_FLIGHT_ROUTE_ENABLED: ${{ inputs.flight_route_enabled }}',
    )
    expect(workflow).not.toContain('AVIATIONSTACK')
    expect(workflow).toContain(
      'echo "- Aircraft delivery: \\`${{ inputs.aircraft_delivery }}\\`"',
    )
    expect(workflow).toContain(
      'echo "- Aircraft endpoint explicitly set: \\`${{ inputs.aircraft_endpoint_explicit }}\\`"',
    )
    expect(workflow).not.toContain('orbital_catalog_enabled:')
    expect(workflow).toContain(
      'npx wrangler versions view "$TARGET_VERSION_ID"',
    )
    expect(workflow).toContain(
      'resolve-orbital-version-state.mjs',
    )
    expect(workflow).toContain(
      'resolve-starlink-version-state.mjs',
    )
    expect(workflow).toContain(
      'cp scripts/verify-target-aircraft-delivery.mjs "$RUNNER_TEMP/verify-target-aircraft-delivery.mjs"',
    )
    expect(workflow).toContain('name: Verify target aircraft delivery mode')
    expect(workflow).toContain(
      'node "$RUNNER_TEMP/verify-target-aircraft-delivery.mjs"',
    )
    expect(workflow).toContain(
      'cp scripts/prepare-rollback-trigger-config.mjs "$RUNNER_TEMP/prepare-rollback-trigger-config.mjs"',
    )
    expect(workflow).toContain(
      'node "$RUNNER_TEMP/prepare-rollback-trigger-config.mjs"',
    )
    expect(workflow).toContain(
      'npx wrangler triggers deploy --config "$RUNNER_TEMP/target-cron.jsonc"',
    )
    expect(workflow).not.toContain(
      '"${{ inputs.aircraft_delivery }}"\n          "${{ inputs.orbital_catalog_enabled }}"',
    )
    expect(workflow).toContain(
      '"${{ inputs.aircraft_delivery }}"\n          "${{ steps.target-orbital.outputs.enabled }}"',
    )
    expect(workflow).toContain(
      '"${{ steps.target-orbital.outputs.enabled }}"\n          "${{ steps.target-orbital.outputs.starlink_enabled }}"',
    )
    expect(workflow).toContain(
      'echo "- Orbital catalog enabled: \\`${{ steps.target-orbital.outputs.enabled }}\\`"',
    )
    expect(workflow).toContain(
      'echo "- Starlink catalog enabled: \\`${{ steps.target-orbital.outputs.starlink_enabled }}\\`"',
    )
    expect(workflow).toContain(
      '--var STARLINK_CATALOG_ENABLED:false',
    )
    expect(smoke).toContain(
      "await import('../worker/starlinkCatalog.ts')",
    )
    expect(smoke).toContain(
      'resolveTargetStarlinkSmokeContract(targetStarlinkContract)',
    )
    expect(smoke).toContain('verifyTargetStarlinkCatalog({')
  })

  it('preserves pre-board build bytes and protects the new coordinator/secret when applicable', () => {
    expect(workflow).toContain('airport_boards_enabled:')
    expect(workflow).toContain('if grep -q VITE_AIRPORT_BOARDS_ENABLED src/config/appConfig.ts; then')
    expect(workflow).toContain('export VITE_AIRPORT_BOARDS_ENABLED="$AIRPORT_BOARDS_ENABLED"')
    expect(workflow).toContain('Target source does not support airport boards.')
    expect(workflow).not.toContain('VITE_AIRPORT_BOARDS_ENABLED: ${{ inputs.airport_boards_enabled }}')
    expect(workflow).toContain('--airport-boards-enabled "${{ inputs.airport_boards_enabled }}"')
    expect(workflow).toContain('AERODATABOX_RAPIDAPI_KEY: ${{ secrets.AERODATABOX_RAPIDAPI_KEY }}')
    expect(workflow).toContain('--var AIRPORT_BOARDS_ENABLED:${{ inputs.airport_boards_enabled }}')
    expect(workflow).toContain('"${{ steps.target-orbital.outputs.starlink_enabled }}"\n          "${{ inputs.airport_boards_enabled }}"')
    expect(smoke).toContain("{ name: 'Airport boards', run: verifyAirportBoardBoundary }")
    expect(smoke).toContain("new URL('/api/airports/board?icao=invalid', baseUrl)")
  })

  it('verifies the active rollback version and recorded Static Asset identity', () => {
    expect(workflow).toContain('target_index_sha256:')
    expect(workflow).toContain('target_sw_sha256:')
    expect(workflow).toContain('target_release_timestamp:')
    expect(workflow).toContain('Both target Static Asset SHA-256 values must be supplied together.')
    expect(workflow).toContain('Resolve target Static Asset identity')
    expect(workflow).toContain(
      'cp scripts/resolve-target-static-asset-identity.mjs "$RUNNER_TEMP/resolve-target-static-asset-identity.mjs"',
    )
    expect(workflow).toContain(
      'node "$RUNNER_TEMP/resolve-target-static-asset-identity.mjs"',
    )
    expect(workflow).toContain('--require-metadata')
    expect(workflow).toContain('Validate compatible target build inputs')
    expect(workflow).toContain('Resolve rollback build timestamp')
    expect(workflow).toContain(
      'VITE_RELEASE_TIMESTAMP: ${{ steps.rollback-build.outputs.release-timestamp }}',
    )
    expect(workflow).toContain('Capture compatible rollback Static Asset hashes')
    expect(workflow).toContain('Verify compatible rollback build against receipt')
    expect(workflow).toContain("'compatible-build-unverified'")
    expect(workflow).toContain('node "$RUNNER_TEMP/resolve-active-worker-version.mjs"')
    expect(workflow).toContain('EXPECTED_VERSION_ID:')
    expect(workflow).toContain(
      'node "$RUNNER_TEMP/resolve-wrangler-version-tag.mjs"',
    )
    expect(workflow).toContain(
      '--tag rollback-${{ github.run_id }}-${{ github.run_attempt }}',
    )
    expect(workflow).toContain(
      'TARGET_VERSION_ID: ${{ inputs.target_version_id }}',
    )
    expect(workflow).toContain(
      'if: always() && steps.publication.outputs.confirmed == \'true\'',
    )
    expect(workflow).toContain(
      'if: always() && (steps.rollback.outcome != \'skipped\' || steps.compatible-deploy.outcome != \'skipped\')',
    )
    expect(workflow).toContain('Confirm rollback publication')
    expect(workflow).toContain(
      'steps.publication.outputs.confirmed == \'true\'',
    )
    expect(workflow).toContain('steps.publication.outputs.version-id')
    const publication = workflow.indexOf('name: Confirm rollback publication')
    const restoreCron = workflow.indexOf('name: Restore target orbital Cron state')
    const verifyActive = workflow.indexOf('name: Verify active Cloudflare version')
    expect(publication).toBeGreaterThanOrEqual(0)
    expect(publication).toBeLessThan(restoreCron)
    expect(restoreCron).toBeLessThan(verifyActive)
    expect(workflow).not.toContain(
      'Capture active version before compatible rollback',
    )
    expect(workflow).not.toContain(
      'steps.rollback.outcome == \'success\' || steps.compatible-deploy.outcome == \'success\'',
    )
    expect(workflow).toContain('steps.target-object-sharing.outputs.enabled')
    expect(workflow).toContain('steps.target-object-sharing.outputs.database-id')
    expect(workflow).toContain(
      'cp scripts/resolve-object-sharing-version-state.mjs "$RUNNER_TEMP/resolve-object-sharing-version-state.mjs"',
    )
    expect(workflow).toContain(
      'node "$RUNNER_TEMP/resolve-object-sharing-version-state.mjs"',
    )
    expect(workflow).toContain(
      'cp scripts/resolve-target-release-sha.mjs "$RUNNER_TEMP/resolve-target-release-sha.mjs"',
    )
    expect(workflow).toContain('Verify target version release SHA')
    expect(workflow).toContain(
      'node "$RUNNER_TEMP/resolve-target-release-sha.mjs"',
    )
    expect(workflow).toContain(
      '--var RELEASE_INDEX_SHA256:${{ steps.compatible-assets.outputs.index-sha256 }}',
    )
    expect(workflow).toContain(
      '--var RELEASE_SW_SHA256:${{ steps.compatible-assets.outputs.sw-sha256 }}',
    )
    expect(workflow).toContain(
      '--var RELEASE_TIMESTAMP:${{ steps.rollback-build.outputs.release-timestamp }}',
    )
    expect(workflow).toContain('echo "- Release build timestamp: \\`$RELEASE_TIMESTAMP\\`"')
    const releaseShaCheck = workflow.indexOf('Verify target version release SHA')
    expect(releaseShaCheck).toBeGreaterThanOrEqual(0)
    expect(releaseShaCheck).toBeLessThan(
      workflow.indexOf('name: Roll back Cloudflare version'),
    )
    expect(workflow.indexOf('name: Resolve target Static Asset identity')).toBeLessThan(
      workflow.indexOf('name: Roll back Cloudflare version'),
    )
    expect(releaseShaCheck).toBeLessThan(
      workflow.indexOf('name: Deploy disabled target with coordinator compatibility'),
    )
    const aircraftDeliveryCheck = workflow.indexOf(
      'name: Verify target aircraft delivery mode',
    )
    expect(aircraftDeliveryCheck).toBeGreaterThanOrEqual(0)
    expect(aircraftDeliveryCheck).toBeLessThan(
      workflow.indexOf('name: Roll back Cloudflare version'),
    )
    expect(aircraftDeliveryCheck).toBeLessThan(
      workflow.indexOf('name: Deploy disabled target with coordinator compatibility'),
    )
    expect(workflow).toContain(
      'cp scripts/resolve-active-worker-version.mjs "$RUNNER_TEMP/resolve-active-worker-version.mjs"',
    )
    expect(workflow).toContain(
      'cp scripts/resolve-wrangler-version-tag.mjs "$RUNNER_TEMP/resolve-wrangler-version-tag.mjs"',
    )
    expect(workflow).toContain(
      'node "$RUNNER_TEMP/resolve-active-worker-version.mjs"',
    )
    const targetCheckout = workflow.indexOf('git checkout --detach "$TARGET_SHA"')
    expect(targetCheckout).toBeGreaterThanOrEqual(0)
    expect(
      workflow.indexOf(
        'cp scripts/resolve-object-sharing-version-state.mjs "$RUNNER_TEMP/resolve-object-sharing-version-state.mjs"',
      ),
    ).toBeLessThan(targetCheckout)
    expect(
      workflow.indexOf(
        'cp scripts/resolve-active-worker-version.mjs "$RUNNER_TEMP/resolve-active-worker-version.mjs"',
      ),
    ).toBeLessThan(targetCheckout)
    expect(
      workflow.indexOf(
        'cp scripts/resolve-wrangler-version-tag.mjs "$RUNNER_TEMP/resolve-wrangler-version-tag.mjs"',
      ),
    ).toBeLessThan(targetCheckout)
    expect(workflow).toContain(
      'VITE_OBJECT_SHARING_ENABLED: ${{ steps.target-object-sharing.outputs.enabled }}',
    )
    expect(workflow).toContain(
      'Historical target has no recorded Static Asset hashes; byte identity is unverified.',
    )
    expect(workflow).toContain("'compatible-build-unverified'")
    expect(workflow).toContain(
      'static_asset_compatible_build_match',
    )
    expect(workflow).toContain(
      '--object-shares-database-id "${{ steps.target-object-sharing.outputs.database-id }}"',
    )
    expect(workflow).toContain('steps.target-orbital.outputs.source')
  })
})

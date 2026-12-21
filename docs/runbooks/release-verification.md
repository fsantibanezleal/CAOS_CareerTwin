# Release verification

Successful compilation or HTTP readiness is not acceptance. Verify exact reviewed source,
the immutable release tag, native contracts, both final image scans and the real user workflow.
Keep operational evidence and coordination in the deployment operator's control repository;
never commit private profiles, live employer content, credentials or backups here.

## Native and security gates

Run the supported verification scripts, full backend/frontend contracts, strict typing/lint,
dependency audit, agent evals, version consistency and representative-load contract. Do not lower
coverage or scan thresholds. Distinguish deterministic/contract-provider tests from actual
external-provider execution. See [local operation](local-development.md) and the
repository scripts for their supported interfaces.

## Release transition and browser acceptance

Confirm the SPA landing and deep-link HTML has `Cache-Control: no-store, max-age=0` and the current
content-hashed assets are served. An already-open old client may need an explicit reload after an
upgrade. Route failures must retain navigation, explain recovery in EN/ES and warn about unsaved
edits; never silently reload or expose raw private exception content.

Use a disposable isolated seeker, not the owner's password or production career records, to verify
the actual HTTPS UI through clicks. Check EN/ES, light/dark, desktop and phone layouts, keyboard
navigation, internal scrolling and all changed panels. Record actual failures rather than
substituting successful route fetches for rendered verification.

For job discovery, search all three documented public sources in a combined battery, inspect independent
coverage, partial failures, source attribution and restrictions,
save only into the disposable workspace, repeat import and assert duplicate prevention, verify
workspace-bound ticket denial and private named queries. No search implicitly applies for a job.
Verify authenticated plain-text source access, `no-store`/`nosniff` and foreign-workspace denial.

`scripts/discovery-gate.mjs` exercises real combined search, private battery save/delete, labelled
career strategy and employer-versus-benchmark comparisons, EN/ES and desktop/phone in both themes.
Supply `CAREERTWIN_GATE_BASE`, `CAREERTWIN_GATE_EMAIL`, `CAREERTWIN_GATE_PASSWORD` and
`CAREERTWIN_GATE_DISPOSABLE=1` only for an isolated test account. Optional
`CAREERTWIN_GATE_PLAYWRIGHT` selects an installed Playwright resolution anchor and
`CAREERTWIN_GATE_BROWSER_CHANNEL` selects an installed browser channel. Screenshots go to ignored
`.run/discovery-gate/` by default; `CAREERTWIN_GATE_OUTPUT_DIR` selects external storage.
Purge only the disposable account afterward; never point this mutating gate
at the owner's career workspace. Passing this gate does not replace the remaining release checks.

For analytical workbenches, `scripts/ui-ux-gate.mjs` verifies real pointer/wheel reachability,
complete expanded tables, linked role selection, graph alternatives, keyboard dialogs and
WCAG checks across EN/ES, both themes and short-height viewports. It uses the same disposable
credential variables. Set `CAREERTWIN_GATE_OUTPUT_DIR` to an external artifact directory
(for example `E:/_Temp/careertwin-ui-acceptance`) rather than storing screenshots in the checkout.
Filtered/quick runs are diagnostic only; release acceptance requires the complete matrix.
Async panels must finish loading before measurement/capture. Populate the disposable fixture
with both known and missing salary bands, confirmed and proposed evidence, a processed source
and generated artifacts, so a passing layout is not merely an empty-state or spinner check.
Set `CAREERTWIN_VITE_CACHE_DIR` and `CAREERTWIN_BUILD_DIR` to external cache/build directories
when running Vite or frontend tests locally. These overrides do not change deployed assets or
the default CI build contract. Never place private profile exports in frontend build output.
For isolated Python checks, `CAREERTWIN_TEST_DATABASE_URL` selects a disposable test database;
also set `BLOB_ROOT`, `COVERAGE_FILE`, pytest's `--basetemp`, and cache controls to private external
locations. Never point that variable at a seeker database: tests recreate its schema.

Quality's manual `validation_scope=frontend` runs frontend contracts/build plus the guards,
without provisioning PostgreSQL or rerunning backend contracts. Use it only when the corresponding
backend baseline and any changed backend contracts have independently valid evidence. Normal
trunk pushes and default manual runs retain the full checks. Record the reused revision and
targeted evidence explicitly; a frontend-only result is not a backend acceptance result.
The backend CI job is static verification only. Native pre-promotion verification retains
readiness, collation, migration, database contracts, evaluations, coverage and representative load;
the release container job retains empty-volume initialization and persistence verification.
Hosted runners reuse Engine 29's native BuildKit/containerd image store for GHA caching;
there is no redundant builder-daemon pull. The Docker driver requires Engine 28+ and the
containerd image store for that cache backend; do not silently disable cache on older runners.
Manual `validation_scope=backend` symmetrically runs backend/guards while reusing independently
verified, unchanged frontend evidence. Neither scoped mode replaces the dependency/secret or
final-image security gates. Record all reused revisions and source-tree identities.

### Changed-component CI budget

`scripts/ci_scope.py` routes cheap static/web checks on develop and only the affected image
scans on main. Promotion reuses reviewed develop source evidence; it does not rerun the web
build/unit job or CodeQL for the same promoted code. Main still runs repository guards, secret
scanning and fresh dependency audits for runtime image changes. Image scans and SBOM generation
retain the HIGH threshold, database initialization/persistence checks and existing BuildKit cache.
No PostgreSQL image is built in the backend static-check job. Full backend contracts, migrations,
collation, evaluations, representative load and coverage remain **native pre-promotion requirements**,
run through `scripts/verify.*`; their removal from CI does not waive them (ADR-0074).

Documentation-only changes skip heavy jobs but never skip secret scanning. Dependency audits
run independently when their lock inputs change, and both refresh for a real runtime release.
Unknown inputs, missing/zero/unreachable push bases conservatively enable all relevant checks.
Renames/deletions use Git's changed paths. Manual scope defaults remain `all`; narrow modes reuse
separately recorded evidence, never imply acceptance of an untested image. Container concurrency
cancels superseded work for the same ref rather than allowing overlapping all/app/database builds.
Frontend artifacts expire after seven days; npm, pip and image-layer caches are reused.

CI-only corrections validated on the device merge to develop with `[skip ci]` and reach main with
the next actual release, not a workflow-only deployment. The targeted scope regressions run with
`python tests/test_ci_scope.py`; no paid workflow dispatch is needed to test path classification.

Exercise malware-scanned upload through the durable worker, matching with evidence/unknown
semantics, recommendations, artifact generation and application/calendar operations. Remove only
the test account and its own fixtures, then assert the owner's records and statuses are preserved.
Respect the proxy's request shaping; pace bulk tests rather than relaxing production rate limits.

## External activation and recovery

Real agent and voice acceptance requires a dedicated configured provider and explicit microphone
permission. Missing credentials mean unconfigured, never simulated completion. ESCO import requires
the consented official archive; private GitHub review requires a separately granted read-only token.

Before mutation, create private database/blob backups, restore SQL into an isolated database and
verify recipient-encrypted copies off-host against original digests. The decryption identity must
not be on the server or in Git. Preserve persistent volumes and unrelated applications. After all
checks, follow [bounded image retention](image-retention.md); retained candidates do not by
themselves establish that a live database downgrade was rehearsed.

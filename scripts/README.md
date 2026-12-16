# Operator scripts

PowerShell and POSIX entrypoints resolve the repository root and keep local dependencies/data inside
ignored paths.

## Native lifecycle

- `setup.*`: verify Python 3.11+, create `.venv`, install Python dependencies, verify Node 24/npm 11, run lockfile-only `npm ci` into `frontend/node_modules`, and migrate SQLite.
- `bootstrap-superuser.*`: create the first private account with a non-echoed password.
- `dev.*`: start native FastAPI, database-backed worker, and Vite. Docker runs only with explicit `-Docker`/`--docker`.
- `stop.*`: stop only recorded repo-native PIDs, or the explicit Docker profile.
- `career.*`: credential-safe harness for repository skills and scripts.
- `test.*` and `verify.*`: static, unit/integration, evaluation, accessibility, i18n, build, volume, and live gates.

The harness supports `doctor`, `get`, generic JSON `request`, multipart `upload`, `profile-graph`,
`profile-upload`, `claim-decision`, `opportunity-url`, `opportunity-file`, `opportunity-graph`,
`match`, `recommend`, `github-review`, and durable external-provider `chat`. It never accepts a
password argument or an absolute URL.

## Hosted operations

`verify-postgres-image.sh IMAGE` verifies fresh initialization, password rejection, privilege
dropping, vector/collation contracts and persisted restart on an isolated container/volume.
It publishes no port and removes only its own disposable resources in an exit trap.

`vps-images.py` is a POSIX server-only, standard-library retention operator. It provides `preflight`,
`checkpoint`, `plan`, and explicit `clean --apply`; the default is non-destructive. It retains the
running release and two reviewed rollback pairs, protects container references, never deletes
persistent data, and writes owner-only ignored journals. `finish-vps-release.sh --apply` is the
mandatory explicit acceptance/retention step after verified deployments, not a scheduled job.
See [bounded VPS rollback](../docs/runbooks/image-retention.md) for initial pins and rollback gates.

Backup/restore and superuser scripts retain explicit Compose switches because Compose is a supported
optional VPS packaging profile. Those scripts are not required for local use. The hosted topology
contains PostgreSQL, app, database worker, encrypted blobs, and malware scanning, no Redis, Ollama,
Docling, embedding service, or model volume.

`release-smoke.py` runs a synthetic self-cleaning live journey. Supply disposable credentials only
through `CAREERTWIN_SMOKE_*` process environment. It never prints them and purges the temporary seeker.

`workbench-gate.mjs` measures the Today, Opportunities, Matches, Profile and Pipeline workbenches against
ADR-0071 on a live deployment, at 1280x800, 1600x900 and 2560x1440 in both themes.
`CAREERTWIN_GATE_OUTPUT_DIR` directs screenshots to external storage. On every view
it checks document scroll, controls cut off the bar and text under 12px; per page it reads what is
drawn against the API: each role's fit on first paint and requirements clipped by the brief; the
cross-role matrix; the skill map's totals and rows that fall outside it; and on the pipeline the
stage strip's counts, each journey's stage, fit, reached stages and time segments, each detail
pane's history and compensation band, the calendar's items per day, the people list, and that
Open role lands on the same role; on Today the key figures, and every role on the fit and pay map
read back through the drawn axes. `CAREERTWIN_GATE_ONLY=pipeline` (or a comma list of
`opportunities`, `matches`, `profile`, `pipeline`, `today`) runs a subset. Credentials come only from
`CAREERTWIN_GATE_*` process environment. Playwright is not a project dependency; the file header
gives the install line. Screenshots go to the ignored `.run/workbench-gate/`.

`representative-load.py` uses an ephemeral synthetic database for exact cardinality/latency checks;
it cannot target configured personal or production data.

Secrets and generated runtime files belong only in ignored `.env`, `.venv`, `frontend/node_modules`,
`data/`, `.run/`, and `backups/private/` paths. Never add them to Git.

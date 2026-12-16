# 0035: Exclude the vulnerable JSON serializer from the installed agent stack

Status: accepted, 2026-12-16. Release security issue #303.

## Context

The release dependency audit reports PYSEC-2026-4403, 4404, 4405 and 4406 against
orjson 3.13.0. No upstream fixed release is available. CareerTwin's own canonical JSON
and HTTP responses use standard-library/Pydantic serialization; there are no application
imports of orjson. The PostgreSQL checkpoint package nevertheless required it transitively.

## Decision

- Remove the direct orjson pin. Do not downgrade, suppress advisories or install an import shim.
- Pin the PostgreSQL checkpoint package and associated SDK/telemetry dependency to releases
  that declare meteorjson instead. Pin the patched serializer explicitly.
- Keep canonical profile, matching digests, tenancy rules and database migrations unchanged.
  The database-backed worker does not initialize an additional checkpoint schema.
- Require the installed environment to contain neither the orjson distribution nor an
  importable orjson module. Test the published collision key against the patched serializer
  and compare decoded keys with standard-library JSON. Run full backend contracts and audits.
- Treat meteorjson as a temporary compatibility dependency, not an indefinite maintenance
  commitment. Review/migrate this path before its announced 2027-05-31 maintenance deadline.

## References

- [Disclosure and migration guidance](https://blog.trailofbits.com/2026/12/10/unpatched-critical-vulnerabilities-in-orjson/).
- [OSV serializer advisory](https://osv.dev/vulnerability/PYSEC-2026-4404).
- [Patched serializer](https://github.com/trailofbits/meteorjson).

This decision is not evidence that a live system was exploited or that all future versions
are safe. Dependency and final-image gates remain mandatory and fail closed.

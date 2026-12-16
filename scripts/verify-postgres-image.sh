#!/usr/bin/env bash
# Exercise the actual image, including a fresh cluster and restart, without publishing a port.
set -Eeuo pipefail
image="${1:?Usage: verify-postgres-image.sh IMAGE}"
name="careertwin-postgres-contract-$$"
volume="$name"
created_volume=false
created_container=false
cleanup() {
  if "$created_container"; then docker rm -f "$name" >/dev/null; fi
  if "$created_volume"; then docker volume rm "$volume" >/dev/null; fi
}
trap cleanup EXIT
test -z "$(docker ps -aq --filter "name=^$name$")"
test -z "$(docker volume ls -q --filter "name=^$volume$")"
test "$(docker run --rm --entrypoint gosu "$image" postgres id -u)" = 70
test "$(docker run --rm --entrypoint gosu "$image" postgres:postgres id -g)" = 70
docker volume create --label careertwin.disposable=image-contract "$volume" >/dev/null
created_volume=true
docker run -d --name "$name" --memory 640m \
  --env POSTGRES_USER=careertwin --env POSTGRES_DB=careertwin_image_test \
  --env POSTGRES_PASSWORD=image-contract-only-not-production \
  --env 'POSTGRES_INITDB_ARGS=--locale-provider=builtin --builtin-locale=C.UTF-8' \
  --mount "type=volume,src=$volume,dst=/var/lib/postgresql/data" "$image" >/dev/null
created_container=true
for attempt in $(seq 1 60); do
  if docker logs "$name" 2>&1 | grep -q 'PostgreSQL init process complete; ready for start up.' \
    && docker exec "$name" pg_isready -U careertwin -d careertwin_image_test >/dev/null 2>&1; then break; fi
  if test "$attempt" = 60; then echo 'Fresh PostgreSQL initialization failed' >&2; exit 1; fi
  sleep 1
done
sql() { docker exec "$name" psql -v ON_ERROR_STOP=1 -U careertwin -d careertwin_image_test -Atc "$1"; }
test "$(sql 'SHOW server_version;')" = 17.12
sql 'CREATE EXTENSION vector; CREATE TABLE release_contract (id integer primary key); INSERT INTO release_contract VALUES (1);' >/dev/null
test "$(sql "SELECT extversion FROM pg_extension WHERE extname='vector';")" = 0.8.6
test "$(sql "SELECT ('[1,2,3]'::vector <-> '[3,2,1]'::vector) > 2;")" = t
test "$(sql 'SELECT datcollversion IS NOT DISTINCT FROM pg_database_collation_actual_version(oid) FROM pg_database WHERE datname=current_database();')" = t
# initdb intentionally trusts local-loopback maintenance; test the same non-loopback
# host rule used by app/worker instead, proving correct credentials before rejection.
address="$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$name")"
test -n "$address"
test "$(docker exec -e PGPASSWORD=image-contract-only-not-production "$name" psql -h "$address" -U careertwin -d careertwin_image_test -Atc 'SELECT 1;')" = 1
if docker exec -e PGPASSWORD=wrong-contract-password "$name" psql -h "$address" -U careertwin -d careertwin_image_test -c 'SELECT 1;' >/dev/null 2>&1; then
  echo 'PostgreSQL incorrectly accepted an invalid password' >&2; exit 1
fi
docker restart "$name" >/dev/null
for attempt in $(seq 1 30); do
  if test "$(sql 'SELECT count(*) FROM release_contract;' 2>/dev/null || true)" = 1; then
    echo 'PostgreSQL image contract passed: fresh init, credentials, UID/GID, vector, collation and persisted restart.'
    exit 0
  fi
  sleep 1
done
echo 'PostgreSQL restart persistence failed' >&2
exit 1

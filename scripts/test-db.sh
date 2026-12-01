#!/usr/bin/env bash
# Draait de databasetests tegen een lokale Postgres (16+).
# Gebruik: PGHOST=... PGPORT=... PGUSER=postgres scripts/test-db.sh
set -euo pipefail
cd "$(dirname "$0")/.."
P="psql -q -v ON_ERROR_STOP=1"
$P -c "drop database if exists lms_test" -c "create database lms_test"
for f in test/supabase_stub.sql supabase/migrations/*.sql; do $P -d lms_test -f "$f" >/dev/null 2>&1 || { echo "Migratie mislukt: $f"; $P -d lms_test -f "$f"; exit 1; }; done
for t in test/test_events.sql test/test_academy.sql test/test_beheer.sql test/test_toetsen.sql test/test_community.sql test/test_moodboard.sql test/test_toegangsperiode.sql test/test_onboarding.sql test/test_inlogpagina.sql; do $P -d lms_test -f "$t" | grep -q "ALLE TESTS GESLAAGD" || { echo "Mislukt: $t"; $P -d lms_test -f "$t"; exit 1; }; done
echo "Databasetests geslaagd"

#!/bin/bash
# Spielt Schema + Migration in eine frische lokale Datenbank ein und prüft die Zugriffsregeln.
set -e
D="$(cd "$(dirname "$0")" && pwd)"; R="$D/../.."
PSQL="psql -h ${PGHOST:-/tmp/pg} -p ${PGPORT:-5433} -U postgres -v ON_ERROR_STOP=1 -q"
$PSQL -c "drop database if exists fztest" -c "create database fztest"
for r in anon authenticated; do $PSQL -c "do \$\$begin if not exists(select 1 from pg_roles where rolname='$r') then execute 'create role $r nologin'; end if; end\$\$"; done
sed '/^create role/d' "$D/supabase-stub.sql" | $PSQL -d fztest
$PSQL -d fztest -f "$R/supabase/schema.sql" -f "$R/supabase/kalender.sql" -f "$D/testdaten.sql"
$PSQL -d fztest -f "$R/supabase/migrations/2026-12-18_phase1_berechtigungen.sql"
$PSQL -d fztest -f "$R/supabase/migrations/2026-12-18_phase1_berechtigungen.sql"   # zweiter Lauf: muss gefahrlos sein
$PSQL -d fztest -c "grant select on public.docs_verlauf to authenticated"
$PSQL -d fztest -f "$D/pruefungen.sql"
$PSQL -d fztest -f "$R/supabase/migrations/2026-12-18_phase2_aufgaben_dokumente.sql"
$PSQL -d fztest -f "$R/supabase/migrations/2026-12-18_phase2_aufgaben_dokumente.sql"
$PSQL -d fztest -f "$D/pruefungen2.sql"
$PSQL -d fztest -f "$R/supabase/migrations/2026-12-18_phase4_noten.sql"
$PSQL -d fztest -f "$R/supabase/migrations/2026-12-18_phase4_noten.sql"
$PSQL -d fztest -f "$D/pruefungen4.sql"
$PSQL -d fztest -f "$R/supabase/migrations/2026-12-18_phase6_dokumente.sql"
$PSQL -d fztest -f "$R/supabase/migrations/2026-12-18_phase6_dokumente.sql"
$PSQL -d fztest -f "$D/pruefungen6.sql"
$PSQL -d fztest -f "$R/supabase/migrations/2026-12-18_phase8_taschengeld.sql"
$PSQL -d fztest -f "$R/supabase/migrations/2026-12-18_phase8_taschengeld.sql"
$PSQL -d fztest -f "$D/pruefungen8.sql"
$PSQL -d fztest -f "$D/pruefungen9.sql"
$PSQL -d fztest -f "$R/supabase/migrations/2026-12-25_tv_fernsperre.sql"
$PSQL -d fztest -f "$R/supabase/migrations/2026-12-25_tv_fernsperre.sql"
$PSQL -d fztest -f "$D/pruefungen10.sql"

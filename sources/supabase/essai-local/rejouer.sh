#!/bin/bash
# =====================================================================
# PhysiquePro · copie de travail locale de la base (09/12/2026)
#
# Rejoue tous les scripts du dépôt, du 01 au dernier, dans une base
# PostgreSQL neuve sur la machine de travail. Sert à essayer un nouveau
# script et à relancer les tests 29, 30 et 51 sans toucher ni à la vraie
# base ni à la base d'essai de Supabase. Aucune donnée réelle : la copie
# ne contient que ce que les scripts créent.
#
# Usage :
#   sources/supabase/essai-local/rejouer.sh            base « pp_local », scripts seulement
#   sources/supabase/essai-local/rejouer.sh --tests    puis les tests 29, 30 et 51
#   sources/supabase/essai-local/rejouer.sh --tests-seuls   tests sur la base déjà rejouée
#   PP_BASE=autre_nom …                                autre nom de base
# Avant : PostgreSQL démarré (conteneur de travail : pg_ctlcluster 16 main start).
# =====================================================================
ICI=$(cd "$(dirname "$0")" && pwd); D=$(dirname "$ICI"); B=${PP_BASE:-pp_local}; L=${PP_JOURNAL:-/tmp/pp-essai-local/$B}
SQL() { su postgres -c "psql -X -q -d $B $*"; }
TESTS="29-test-intrusion 30-test-fichiers 51-test-chat"

tests() {
  local echecs=0
  for t in $TESTS; do
    cp "$D/$t.sql" "$L/$t.sql"; chmod 644 "$L/$t.sql"
    SQL "-f $L/$t.sql" > "$L/$t.log" 2>&1
    # les trois tests finissent exprès par une erreur « RESULTAT… » qui annule tout : c'est elle qu'on lit
    if grep -q "^XX " "$L/$t.log"; then echecs=$((echecs + 1)); echo "$t : ÉCHEC"; grep "^XX " "$L/$t.log" | cut -c1-220
    elif grep -q "BILAN : " "$L/$t.log"; then echo "$t : $(grep 'BILAN : ' "$L/$t.log" | head -1)"
    elif grep -q "RESULTATS (tout annulé)" "$L/$t.log"; then
      # test de la Discussion : une situation par « |n … » ; « FAILLE » ou « REFUS » = non conforme, et « x (attendu y) » doit donner x = y
      mauvais=$(grep "RESULTATS (tout annulé)" "$L/$t.log" | tr '|' '\n' | grep -n "" | awk -F: '{ l = $0; sub(/^[0-9]+:/, "", l);
        if (l ~ /FAILLE|REFUS /) print l;
        else if (match(l, /[0-9]+ \(attendu [0-9]+\)/)) { m = substr(l, RSTART, RLENGTH); split(m, a, /[ ()]+/); if (a[1] != a[3]) print l }
        else if (match(l, /[0-9]+ [^0-9(]*\(attendu [0-9]+\)/)) { m = substr(l, RSTART, RLENGTH); x = m; sub(/ .*/, "", x); y = m; sub(/.*attendu /, "", y); sub(/\)/, "", y); if (x != y) print l } }')
      n=$(grep "RESULTATS (tout annulé)" "$L/$t.log" | tr '|' '\n' | grep -c "^[0-9][0-9]* ")
      if [ -n "$mauvais" ]; then echecs=$((echecs + 1)); echo "$t : ÉCHEC"; echo "$mauvais" | cut -c1-220; else echo "$t : $n / $n situations conformes"; fi
    else echecs=$((echecs + 1)); echo "$t : pas de résultat"; grep ERROR "$L/$t.log" | head -3 | cut -c1-220; fi
  done
  return $echecs
}

if [ "$1" = "--tests-seuls" ]; then mkdir -p "$L"; chmod 777 "$L"; tests; exit $?; fi

rm -rf "$L"; mkdir -p "$L"; chmod 777 "$L"
su postgres -c "psql -X -qAt -c 'drop database if exists $B' -c 'create database $B'" > /dev/null 2>&1 || { echo "PostgreSQL ne répond pas : pg_ctlcluster 16 main start"; exit 1; }
cp "$ICI/00-bouchons-supabase.sql" "$L/"; chmod 644 "$L/00-bouchons-supabase.sql"
SQL "-v ON_ERROR_STOP=1 -f $L/00-bouchons-supabase.sql" > "$L/00.log" 2>&1 || { echo "bouchons : ÉCHEC"; tail -5 "$L/00.log"; exit 1; }
erreurs=0
for f in $(ls "$D"/[0-9]*.sql | sort); do
  n=$(basename "$f" .sql)
  # exemples (02, 03) et tests (29, 30, 51-test) : pas rejoués ici
  case $n in 02-exemples|03-retirer-exemples|*-test-*) continue;; esac
  # pg_net et pg_cron n'existent pas ici : les bouchons les remplacent
  grep -v '^create extension if not exists pg_\(net\|cron\)' "$f" > "$L/$n.sql"; chmod 644 "$L/$n.sql"
  SQL "-f $L/$n.sql" > "$L/$n.log" 2>&1
  e=$(grep -c "ERROR" "$L/$n.log")
  if [ "$e" != "0" ]; then erreurs=$((erreurs + e)); echo "$n : $e erreur(s) : $(grep ERROR "$L/$n.log" | head -3 | cut -c1-200 | tr '\n' '|')"; fi
done
echo "rejeu fini : $(SQL "-At -c \"select count(*) from pg_tables where schemaname = 'public'\"") tables dans public, $(SQL "-At -c \"select count(*) from pg_policies\"") règles, $erreurs erreur(s) ; journaux dans $L"
[ "$1" = "--tests" ] && { tests; exit $?; }
exit 0

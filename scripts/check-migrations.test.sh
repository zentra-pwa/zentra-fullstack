#!/usr/bin/env bash
# Tests for scripts/check-migrations.sh. Run: bash scripts/check-migrations.test.sh
# Most cases feed fake CLI JSON through --from-file - or a stub `supabase`, so
# no database is touched. The last block uses the real CLI against the local
# Supabase stack (127.0.0.1:54322) and is skipped when it is not running.
set -uo pipefail

script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
check="$script_dir/check-migrations.sh"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

passed=0
failed=0

# Creates $work/mig with one empty migration file per version.
make_repo() {
  rm -rf "$work/mig"
  mkdir -p "$work/mig"
  local v
  for v in "$@"; do : > "$work/mig/${v}_test_migration.sql"; done
}

# Builds CLI-like JSON. "V" = applied in both, "-V" = only in the repo,
# "+V" = only in the remote database.
cli_json() {
  local out='{"migrations":[' sep="" v local_v remote_v
  for v in "$@"; do
    case "$v" in
      -*) local_v=${v#-}; remote_v="" ;;
      +*) local_v=""; remote_v=${v#+} ;;
      *) local_v=$v; remote_v=$v ;;
    esac
    out+="$sep{\"local\":\"$local_v\",\"remote\":\"$remote_v\",\"time\":\"x\"}"
    sep=,
  done
  printf '%s]}' "$out"
}

run_stdin() {
  local json=$1
  shift
  printf '%s' "$json" | bash "$check" --migrations-dir "$work/mig" --from-file - "$@" 2>&1
}

expect() {
  local name=$1 want=$2 got=$3 out=$4 pattern=${5:-}
  if [[ "$got" -eq "$want" && ( -z "$pattern" || "$out" == *"$pattern"* ) ]]; then
    passed=$((passed + 1))
    echo "ok   - $name"
  else
    failed=$((failed + 1))
    echo "FAIL - $name (exit $got, esperado $want; patrón: '$pattern')"
    echo "$out" | sed 's/^/       | /'
  fi
}

expect_absent() {
  local name=$1 out=$2 secret=$3
  if [[ "$out" == *"$secret"* ]]; then
    failed=$((failed + 1))
    echo "FAIL - $name: la salida contiene '$secret'"
  else
    passed=$((passed + 1))
    echo "ok   - $name"
  fi
}

A=20261201000000 B=20261202000000 C=20261203000000 D=20261204000000

make_repo $A $B $C
out=$(run_stdin "$(cli_json $A $B $C)"); expect "listas iguales" 0 $? "$out" "OK:"

out=$(run_stdin "$(cli_json $A $B)"); expect "falta una en la base remota (a)" 1 $? "$out" "DESAJUSTE (a)"
expect "(a) lista el archivo pendiente" 1 1 "$out" "${C}_test_migration.sql"

out=$(run_stdin "$(cli_json $A $B $C +$D)"); expect "sobra una en la base remota (b)" 2 $? "$out" "DESAJUSTE (b)"
expect "(b) lista la versión sobrante" 2 2 "$out" "$D"

out=$(run_stdin "$(cli_json $A $B +$D)"); rc=$?
expect "ambos desajustes a la vez" 3 $rc "$out" "DESAJUSTE (a)"
expect "ambos desajustes: también (b)" 3 $rc "$out" "DESAJUSTE (b)"

out=$(run_stdin "$(cli_json -$A -$B -$C)"); expect "historial remoto vacío (todo pendiente)" 4 $? "$out" "está vacía"
out=$(run_stdin '{"migrations":[]}'); expect "lista de migraciones vacía" 4 $? "$out" "está vacía"
out=$(run_stdin 'esto no es json'); expect "salida que no es JSON" 4 $? "$out" "formato esperado"
out=$(run_stdin '{"otra":1}'); expect "JSON sin 'migrations'" 4 $? "$out" "formato esperado"
out=$(run_stdin '{"migrations":[{"local":"1","remote":"abc"}]}'); expect "versión remota no numérica" 4 $? "$out" "formato esperado"
out=$(run_stdin ''); expect "entrada vacía" 4 $? "$out" "formato esperado"

secret=SECRETPW123
out=$(run_stdin '{"_tag":"Error","error":{"code":"DbConnectError","message":"password '$secret' rejected"}}')
expect "la CLI informa un error en el JSON" 4 $? "$out" "DbConnectError"
expect_absent "el mensaje de error de la CLI no se imprime" "$out" "$secret"

make_repo $A $B bad_name.sql
: > "$work/mig/no_version.sql"
out=$(run_stdin "$(cli_json $A $B)"); expect "archivo que no sigue el patrón" 5 $? "$out" "no_version.sql"

make_repo $A $B
: > "$work/mig/${A}_otra_con_misma_version.sql"
out=$(run_stdin "$(cli_json $A $B)"); expect "versión duplicada en el repo" 5 $? "$out" "$A"

make_repo $A
out=$(bash "$check" --migrations-dir "$work/mig" 2>&1 < /dev/null); expect "sin URL ni --from-file" 5 $? "$out" "MIGRATIONS_DB_URL"
out=$(bash "$check" --migrations-dir "$work/no-existe" --from-file - 2>&1 < /dev/null); expect "directorio inexistente" 5 $? "$out" "no existe"
out=$(bash "$check" --url "postgresql://u:$secret@h/db" 2>&1 < /dev/null)
expect "argumento desconocido" 5 $? "$out" "argumento desconocido"
expect_absent "un argumento desconocido no se imprime" "$out" "$secret"

# Stub `supabase` binaries: failures that echo the URL and password everywhere.
mkdir -p "$work/stub-fail" "$work/stub-ok" "$work/stub-junk"
cat > "$work/stub-fail/supabase" <<EOF
#!/usr/bin/env bash
echo "failed to connect using \$*" >&2
echo "{\"_tag\":\"Error\",\"error\":{\"code\":\"DbConnectError\",\"message\":\"\$*\"}}"
exit 1
EOF
cat > "$work/stub-ok/supabase" <<EOF
#!/usr/bin/env bash
echo "\$*" > "$work/stub-args"
printf '%s' '$(cli_json $A)'
EOF
cat > "$work/stub-junk/supabase" <<'EOF'
#!/usr/bin/env bash
echo "algo inesperado"
EOF
chmod +x "$work"/stub-*/supabase

url="postgresql://tester:$secret@db.example.invalid:5432/postgres"
make_repo $A

out=$(PATH="$work/stub-fail:$PATH" MIGRATIONS_DB_URL="$url" bash "$check" --migrations-dir "$work/mig" 2>&1)
expect "CLI falla: sale con 4 y el código de la CLI" 4 $? "$out" "código de salida 1"
expect_absent "CLI falla: la contraseña no se imprime" "$out" "$secret"
expect_absent "CLI falla: el host no se imprime" "$out" "db.example.invalid"

out=$(PATH="$work/stub-junk:$PATH" MIGRATIONS_DB_URL="$url" bash "$check" --migrations-dir "$work/mig" 2>&1)
expect "CLI con salida basura" 4 $? "$out" "formato esperado"

out=$(PATH="$work/stub-ok:$PATH" MIGRATIONS_DB_URL="$url" bash "$check" --migrations-dir "$work/mig" 2>&1)
expect "CLI correcta: sincronizado" 0 $? "$out" "OK:"
expect_absent "CLI correcta: la contraseña no se imprime" "$out" "$secret"
args=$(cat "$work/stub-args")
expect "la CLI recibe --remote=<url> y --output-format json" 0 0 "$args" "--remote=$url --output-format json"

# Real CLI against the local Supabase stack, only when it is reachable.
if command -v supabase > /dev/null && (exec 3<> /dev/tcp/127.0.0.1/54322) 2> /dev/null; then
  bad="postgresql://postgres:WrongPw987@127.0.0.1:54322/postgres"
  out=$(MIGRATIONS_DB_URL="$bad" bash "$check" 2>&1)
  expect "CLI real, contraseña errónea" 4 $? "$out" "credenciales rechazadas"
  expect_absent "CLI real: la contraseña errónea no se imprime" "$out" "WrongPw987"
  out=$(MIGRATIONS_DB_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres" bash "$check" 2>&1)
  rc=$?
  if ((rc <= 3)); then
    passed=$((passed + 1))
    echo "ok   - CLI real, conexión correcta (exit $rc: 0 si el stack tiene todas las migraciones)"
  else
    failed=$((failed + 1))
    echo "FAIL - CLI real, conexión correcta (exit $rc)"
    echo "$out" | sed 's/^/       | /'
  fi
else
  echo "skip - CLI real contra el stack local (no está corriendo)"
fi

echo
echo "$passed correctas, $failed fallidas"
((failed == 0))

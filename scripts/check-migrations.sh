#!/usr/bin/env bash
# Read-only check: compares the migration versions in supabase/migrations with
# the ones recorded in a remote database, and fails when they differ.
#
# Remote versions come from `supabase migration list --remote=<url>` using its
# JSON output (--output-format json), parsed with node. The connection URL is
# read from MIGRATIONS_DB_URL and is never printed: the CLI output is captured
# and only classified, never echoed.
#
# NOTE: the parsing depends on the JSON format of Supabase CLI 3.5.0
# (`migrations[].remote` and the `_tag`/`error.code` error shape). If the CLI
# version is updated, repeat scripts/check-migrations.test.sh, including the
# real-CLI cases.
#
# Usage:
#   MIGRATIONS_DB_URL=postgresql://... scripts/check-migrations.sh
#   scripts/check-migrations.sh --from-file <file|->   # CLI JSON, for tests
#   --migrations-dir <dir>                             # default: supabase/migrations
#
# Exit codes:
#   0  in sync
#   1  the repo has versions that the remote database does not
#   2  the remote database has versions that the repo does not
#   3  both 1 and 2
#   4  the remote history could not be read (connection, unexpected output or
#      empty list); never treated as in sync
#   5  invalid input (bad migration file name, duplicate version, usage)
set -euo pipefail

out_file=""
err_file=""
trap 'rm -f "$out_file" "$err_file"' EXIT

die_input() {
  echo "ERROR: $*" >&2
  exit 5
}

fail_remote() {
  echo "ERROR: no se pudo leer el historial de migraciones de la base remota: $*" >&2
  echo "Un historial remoto ilegible o vacío nunca se da por sincronizado." >&2
  exit 4
}

usage() {
  sed -n '2,/^set -euo/p' "${BASH_SOURCE[0]}" | sed '$d' | sed 's/^# \{0,1\}//'
}

script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
repo_root=$(cd "$script_dir/.." && pwd)
migrations_dir="$repo_root/supabase/migrations"
from_file=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --from-file)
      [[ $# -ge 2 ]] || die_input "--from-file requiere una ruta o -"
      from_file=$2
      shift 2
      ;;
    --migrations-dir)
      [[ $# -ge 2 ]] || die_input "--migrations-dir requiere una ruta"
      migrations_dir=$2
      shift 2
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      die_input "argumento desconocido (usa --help)"
      ;;
  esac
done

# --- Versions in the repo -------------------------------------------------
[[ -d "$migrations_dir" ]] || die_input "no existe el directorio de migraciones: $migrations_dir"

declare -A file_of_version=()
invalid=()
duplicated=()
shopt -s nullglob
for path in "$migrations_dir"/*; do
  name=${path##*/}
  if [[ -f "$path" && "$name" =~ ^([0-9]{14})_.+\.sql$ ]]; then
    version=${BASH_REMATCH[1]}
    if [[ -n "${file_of_version[$version]:-}" ]]; then
      duplicated+=("$version")
    else
      file_of_version[$version]=$name
    fi
  else
    invalid+=("$name")
  fi
done
shopt -u nullglob

if ((${#invalid[@]} > 0)); then
  echo "ERROR: entradas en $migrations_dir que no siguen el patrón <14 dígitos>_<nombre>.sql:" >&2
  printf '  - %s\n' "${invalid[@]}" >&2
  exit 5
fi
if ((${#duplicated[@]} > 0)); then
  echo "ERROR: versiones de migración repetidas en el repo:" >&2
  printf '  - %s\n' "${duplicated[@]}" >&2
  exit 5
fi
((${#file_of_version[@]} > 0)) || die_input "no hay migraciones en $migrations_dir"

# --- Versions in the remote database --------------------------------------
cli_status=0
remote_json=""
if [[ -n "$from_file" ]]; then
  if [[ "$from_file" == "-" ]]; then
    remote_json=$(cat)
  else
    [[ -r "$from_file" ]] || die_input "no se puede leer el archivo indicado en --from-file"
    remote_json=$(cat -- "$from_file")
  fi
else
  [[ -n "${MIGRATIONS_DB_URL:-}" ]] || die_input "define MIGRATIONS_DB_URL o usa --from-file"
  command -v supabase > /dev/null || fail_remote "la CLI de Supabase no está en el PATH"
  out_file=$(mktemp)
  err_file=$(mktemp)
  if supabase migration list --workdir "$repo_root" --remote="$MIGRATIONS_DB_URL" \
    --output-format json > "$out_file" 2> "$err_file"; then
    cli_status=0
  else
    cli_status=$?
  fi
  remote_json=$(cat "$out_file")
fi

command -v node > /dev/null || fail_remote "node no está en el PATH"

# Prints "E <code>" when the CLI reported an error, or "V <version>" for each
# version applied in the remote database. Exits 3 on anything unexpected.
parse_remote='
const raw = require("fs").readFileSync(0, "utf8");
let data;
try {
  data = JSON.parse(raw);
} catch {
  const line = raw.split(/\r?\n/).reverse().find((l) => l.trim().startsWith("{"));
  try { data = JSON.parse(line); } catch { process.exit(3); }
}
if (data && data._tag === "Error") {
  const code = String((data.error && data.error.code) || "");
  console.log("E " + (/^[A-Za-z0-9_]{1,64}$/.test(code) ? code : "desconocido"));
  process.exit(0);
}
if (!data || !Array.isArray(data.migrations)) process.exit(3);
for (const m of data.migrations) {
  if (!m || typeof m.remote !== "string") process.exit(3);
  if (m.remote === "") continue;
  if (!/^[0-9]+$/.test(m.remote)) process.exit(3);
  console.log("V " + m.remote);
}
'

parse_status=0
parsed=$(printf '%s' "$remote_json" | node -e "$parse_remote") || parse_status=$?

remote_error=$(grep '^E ' <<< "$parsed" || true)

if ((cli_status != 0)); then
  detail="la CLI terminó con código de salida $cli_status"
  [[ -z "$remote_error" ]] || detail="$detail (${remote_error#E })"
  text=$(cat "$out_file" "$err_file" 2> /dev/null | tr '[:upper:]' '[:lower:]' || true)
  case "$text" in
    *"password authentication failed"* | *"sqlstate 28p01"*) detail="$detail; credenciales rechazadas" ;;
    *"no such host"* | *"connection refused"* | *"timeout"* | *"unreachable"*) detail="$detail; servidor inalcanzable" ;;
  esac
  fail_remote "$detail"
fi
((parse_status == 0)) || fail_remote "la salida no tiene el formato esperado"
[[ -z "$remote_error" ]] || fail_remote "la CLI informó un error (${remote_error#E })"

remote_versions=$(grep '^V ' <<< "$parsed" | cut -c3- | LC_ALL=C sort -u || true)
[[ -n "$remote_versions" ]] || fail_remote "la lista remota está vacía"

# --- Compare ----------------------------------------------------------------
declare -A remote_set=()
sorted_remote=()
while IFS= read -r version; do
  remote_set[$version]=1
  sorted_remote+=("$version")
done <<< "$remote_versions"

missing_remote=()
while IFS= read -r version; do
  [[ -n "${remote_set[$version]:-}" ]] || missing_remote+=("$version")
done < <(printf '%s\n' "${!file_of_version[@]}" | LC_ALL=C sort)

extra_remote=()
for version in "${sorted_remote[@]}"; do
  [[ -n "${file_of_version[$version]:-}" ]] || extra_remote+=("$version")
done

status=0
if ((${#missing_remote[@]} > 0)); then
  status=$((status | 1))
  echo "DESAJUSTE (a): migraciones del repo que NO constan en la base remota; aplícalas antes de desplegar:" >&2
  for version in "${missing_remote[@]}"; do
    echo "  - ${file_of_version[$version]}" >&2
  done
fi
if ((${#extra_remote[@]} > 0)); then
  status=$((status | 2))
  echo "DESAJUSTE (b): versiones aplicadas en la base remota que el repo NO tiene (¿rama desactualizada o cambio manual?):" >&2
  printf '  - %s\n' "${extra_remote[@]}" >&2
fi

if ((status == 0)); then
  echo "OK: las ${#file_of_version[@]} migraciones del repo coinciden con las de la base remota."
fi
exit "$status"

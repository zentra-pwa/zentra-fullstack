# Integration tests on a temporary local stack: whatever this script starts, it also shuts down,
# even if the tests fail or you press Ctrl+C. A stack or Docker Desktop already running is left alone.
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
Set-Location (Join-Path $PSScriptRoot '../..')

$exclude = 'gotrue,realtime,storage-api,imgproxy,kong,mailpit,postgrest,postgres-meta,studio,edge-runtime,logflare,vector,supavisor'
$startedDocker = $false
$startedStack = $false
$code = 1

try {
    docker info *> $null
    if ($LASTEXITCODE -ne 0) {
        $startedDocker = $true
        docker desktop start --timeout 180
        if ($LASTEXITCODE -ne 0) { throw 'Docker Desktop did not start.' }
    }

    if (-not (docker ps -q --filter 'name=^supabase_db_zentra-fullstack$')) {
        $startedStack = $true
        supabase start --exclude $exclude
        if ($LASTEXITCODE -ne 0) { throw 'supabase start failed.' }
        # The local volume is kept between runs, so apply migrations added since the last one.
        supabase migration up --local
        if ($LASTEXITCODE -ne 0) { throw 'supabase migration up failed.' }
    }

    npm --prefix backend run test:integration
    $code = $LASTEXITCODE
}
finally {
    # No --no-backup: the local database volume survives (disk only, no RAM).
    if ($startedStack) { supabase stop }
    if ($startedDocker) { docker desktop stop --timeout 60 }
}

exit $code

$ErrorActionPreference = 'Stop'
$env:PYTHONUTF8 = '1'
Set-Location -LiteralPath $PSScriptRoot
$env:PYTHONUTF8 = '1'
$bin = 'C:\Program Files\PostgreSQL\18\bin'
$private = Join-Path (Split-Path $PSScriptRoot) '.pg-local'
$data = Join-Path $private 'quiz'
if (!(Test-Path $private)) { New-Item -ItemType Directory -Path $private | Out-Null }
if (!(Test-Path "$private\password")) {
    if (Test-Path $data) { throw 'Existing database requires the original password file.' }
    python -c "import secrets,pathlib; pathlib.Path('../.pg-local/password').write_text(secrets.token_urlsafe(32))"
}
if (!(Test-Path "$data\PG_VERSION")) {
    & "$bin\initdb.exe" -D $data -U mung_owner --auth=scram-sha-256 --encoding=UTF8 --locale=C "--pwfile=$private\password"
    if ($LASTEXITCODE) { throw 'initdb failed' }
}
& "$bin\pg_ctl.exe" -D $data -l "$private\quiz.log" -o '-h 127.0.0.1 -p 55433' -w start
if ($LASTEXITCODE) { throw 'PostgreSQL start failed. See .pg-local/quiz.log' }
try {
    if ($args -contains '-Check') {
        python app.py --setup
        if ($LASTEXITCODE) { throw 'Schema setup failed' }
        python test_pg.py
        if ($LASTEXITCODE) { throw 'Database checks failed' }
    } else {
        python app.py
    }
} finally {
    & "$bin\pg_ctl.exe" -D $data -w stop
}

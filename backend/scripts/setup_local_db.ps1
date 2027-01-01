# RoadShield Local PostgreSQL 16 + PostGIS Setup Script
# Run this locally in PowerShell so your password is NEVER shared in chat or logs.
#
# Safe & idempotent:
#   - Preserves existing `roadshield` database and all existing records.
#   - Safely handles empty (0-row) psql query results without null-method errors.
#   - Creates or updates `roadshield_app` with a strong URL-safe random password.
#   - Verifies live SQLAlchemy connectivity as `roadshield_app` BEFORE running Alembic.
#   - Updates ONLY DATABASE_URL in backend\.env, preserving every other variable.

$ErrorActionPreference = "Stop"

$BackendDir = Split-Path -Parent $PSScriptRoot
$EnvPath = Join-Path $BackendDir ".env"
$PythonExe = Join-Path $BackendDir ".venv\Scripts\python.exe"
$PsqlExe = "C:\Program Files\PostgreSQL\16\bin\psql.exe"
$DbHost = "127.0.0.1"
$DbPort = "5432"
$DbName = "roadshield"
$AppRole = "roadshield_app"

if (-not (Test-Path -LiteralPath $PsqlExe)) {
    throw "psql.exe not found at $PsqlExe. Verify PostgreSQL 16 is installed."
}
if (-not (Test-Path -LiteralPath $EnvPath)) {
    throw ".env file not found at $EnvPath."
}
if (-not (Test-Path -LiteralPath $PythonExe)) {
    throw "Backend virtual environment Python not found at $PythonExe."
}

function Invoke-PsqlScalar {
    param(
        [Parameter(Mandatory = $true)][string]$User,
        [Parameter(Mandatory = $true)][string]$Database,
        [Parameter(Mandatory = $true)][string]$Query
    )
    $raw = & $PsqlExe -h $DbHost -p $DbPort -U $User -d $Database -v ON_ERROR_STOP=1 -tAc $Query
    if ($LASTEXITCODE -ne 0) {
        throw "psql query failed against database '$Database' (exit code $LASTEXITCODE)."
    }
    if ($null -eq $raw) {
        return ""
    }
    if ($raw -is [System.Array]) {
        return (($raw -join "`n").Trim())
    }
    return ([string]$raw).Trim()
}

function Invoke-PsqlExec {
    param(
        [Parameter(Mandatory = $true)][string]$User,
        [Parameter(Mandatory = $true)][string]$Database,
        [Parameter(Mandatory = $true)][string]$Sql
    )
    & $PsqlExe -h $DbHost -p $DbPort -U $User -d $Database -v ON_ERROR_STOP=1 -c $Sql | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw "psql command failed against database '$Database' (exit code $LASTEXITCODE)."
    }
}

$PgUser = Read-Host "Enter PostgreSQL superuser name [postgres]"
if ([string]::IsNullOrWhiteSpace($PgUser)) { $PgUser = "postgres" }

$SecurePw = Read-Host "Enter password for '$PgUser' (input hidden)" -AsSecureString
$Bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($SecurePw)
try {
    $PgPassword = [Runtime.InteropServices.Marshal]::PtrToStringAuto($Bstr)
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($Bstr)
}

# Generate a strong URL-safe password for roadshield_app (no special characters needing encoding)
$rawAppPw = & $PythonExe -c "import secrets; print(secrets.token_urlsafe(24))"
if ($LASTEXITCODE -ne 0 -or $null -eq $rawAppPw) {
    throw "Failed to generate application database password."
}
$AppPassword = ([string]($rawAppPw -join "")).Trim()
if ([string]::IsNullOrWhiteSpace($AppPassword)) {
    throw "Generated application database password was empty."
}
# Defensive SQL literal escaping
$AppPasswordSql = $AppPassword.Replace("'", "''")

$env:PGPASSWORD = $PgPassword
try {
    Write-Host "`n1. Checking connectivity to PostgreSQL 16..."
    $dbExists = Invoke-PsqlScalar -User $PgUser -Database "postgres" -Query "SELECT 1 FROM pg_database WHERE datname = '$DbName';"

    if ($dbExists -ne "1") {
        Write-Host "2. Creating database '$DbName'..."
        Invoke-PsqlExec -User $PgUser -Database "postgres" -Sql "CREATE DATABASE $DbName;"
    } else {
        Write-Host "2. Database '$DbName' already exists (preserving existing data)."
    }

    Write-Host "3. Ensuring PostGIS extension is enabled in '$DbName'..."
    Invoke-PsqlExec -User $PgUser -Database $DbName -Sql "CREATE EXTENSION IF NOT EXISTS postgis;"
    $postgisVer = Invoke-PsqlScalar -User $PgUser -Database $DbName -Query "SELECT extversion FROM pg_extension WHERE extname = 'postgis';"
    if ([string]::IsNullOrWhiteSpace($postgisVer)) {
        throw "PostGIS extension could not be verified in database '$DbName'."
    }
    Write-Host "   PostGIS active version: $postgisVer"

    Write-Host "4. Configuring dedicated application role '$AppRole'..."
    $roleExists = Invoke-PsqlScalar -User $PgUser -Database "postgres" -Query "SELECT 1 FROM pg_roles WHERE rolname = '$AppRole';"
    if ($roleExists -ne "1") {
        Write-Host "   Creating role '$AppRole'..."
        Invoke-PsqlExec -User $PgUser -Database "postgres" -Sql "CREATE ROLE $AppRole WITH LOGIN PASSWORD '$AppPasswordSql';"
    } else {
        Write-Host "   Role '$AppRole' already exists; updating login password..."
        Invoke-PsqlExec -User $PgUser -Database "postgres" -Sql "ALTER ROLE $AppRole WITH LOGIN PASSWORD '$AppPasswordSql';"
    }

    $grantSql = @"
GRANT ALL PRIVILEGES ON DATABASE $DbName TO $AppRole;
GRANT USAGE, CREATE ON SCHEMA public TO $AppRole;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO $AppRole;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO $AppRole;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO $AppRole;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO $AppRole;
GRANT SELECT ON spatial_ref_sys TO $AppRole;
"@
    Invoke-PsqlExec -User $PgUser -Database $DbName -Sql $grantSql
    Write-Host "   Privileges configured for '$AppRole' on '$DbName'."
} finally {
    Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
    $PgPassword = $null
    $AppPasswordSql = $null
}

Write-Host "5. Updating DATABASE_URL in backend\.env (preserving all other keys)..."
$NewDbUrl = "postgresql+psycopg://${AppRole}:${AppPassword}@${DbHost}:${DbPort}/${DbName}"
$Lines = Get-Content -LiteralPath $EnvPath
$Found = $false
$UpdatedLines = foreach ($Line in $Lines) {
    if ($Line -match "^DATABASE_URL=") {
        $Found = $true
        "DATABASE_URL=$NewDbUrl"
    } else {
        $Line
    }
}
if (-not $Found) {
    $UpdatedLines = @($UpdatedLines) + "DATABASE_URL=$NewDbUrl"
}
[IO.File]::WriteAllLines($EnvPath, [string[]]$UpdatedLines, [Text.UTF8Encoding]::new($false))
$AppPassword = $null
$NewDbUrl = $null

Write-Host "6. Verifying SQLAlchemy connection as '$AppRole' before running migrations..."
Push-Location $BackendDir
try {
    $connCheckCode = @'
from sqlalchemy import create_engine, text
from app.core.config import get_settings

get_settings.cache_clear()
settings = get_settings()
eng = create_engine(settings.database_url, connect_args={"connect_timeout": 5})
with eng.connect() as conn:
    conn.execute(text("SELECT 1"))
    ext = conn.execute(text("SELECT extversion FROM pg_extension WHERE extname = 'postgis'")).scalar()
    print(f"   Connection OK. PostGIS version visible to app role: {ext}")
'@
    $connCheckCode | & $PythonExe -
    if ($LASTEXITCODE -ne 0) {
        throw "Application SQLAlchemy connection check failed. Skipping Alembic migrations."
    }

    Write-Host "7. Running Alembic migrations (upgrade head)..."
    & $PythonExe -m alembic upgrade head
    if ($LASTEXITCODE -ne 0) { throw "Alembic migration failed." }
    & $PythonExe -m alembic current
} finally {
    Pop-Location
}

Write-Host "`nDone! PostgreSQL + PostGIS and all RoadShield migrations are configured."
Write-Host "You can now return to chat and say 'done' so I can run the full live verification audit."

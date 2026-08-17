<#
============================================================
 migrate-fictif.ps1 - Gestion des données démo (fictives)
------------------------------------------------------------
 Usage:
   .\migrate-fictif.ps1 clean             Efface les données
                                           patients/fictives MAINTENANT
                                           (garde users, roles, ressources, symptômes)
   .\migrate-fictif.ps1 seed              Ré-importe les données démo réalistes
                                           demain / quand nécessaire
                                           (011 clear + 012 data + 013 users + 014 beds)
   .\migrate-fictif.ps1                   Affiche cette aide

 Options:
   -Force          Skip la confirmation avant une action destructive.
============================================================
#>

param(
    [Parameter(Position = 0)]
    [ValidateSet('clean', 'seed')]
    [string]$Command = '',

    [switch]$Force
)

$ErrorActionPreference = 'Stop'
$ScriptDir = $PSScriptRoot

function Show-Help {
    Write-Host "`n==============================" -ForegroundColor Cyan
    Write-Host "  migrate-fictif.ps1 - Aide" -ForegroundColor Cyan
    Write-Host "==============================" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "  .\migrate-fictif.ps1 clean    Efface les données patients/fictives" -ForegroundColor Green
    Write-Host "                               (garde users, roles, ressources, symptomes)" -ForegroundColor Green
    Write-Host ""
    Write-Host "  .\migrate-fictif.ps1 seed     Re-importe les donnees demo realistes" -ForegroundColor Green
    Write-Host "                               (011 clear + 012 data + 013 users/staff + 014 beds)" -ForegroundColor Green
    Write-Host ""
    Write-Host "  Options:" -ForegroundColor Yellow
    Write-Host "    -Force   Evite la confirmation avant une action destructive" -ForegroundColor Yellow
    Write-Host ""
}

if (-not $Command) {
    Show-Help
    exit 0
}

# ── 1. Charger .env (sans afficher les secrets) ─────────────────────
$envFile = Join-Path $ScriptDir '.env'
if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$') {
            $value = $matches[2].Trim().Trim('"').Trim("'")
            Set-Item "env:$($matches[1])" $value
        }
    }
}

$DB_USER     = if ($env:DB_USER)     { $env:DB_USER }     else { 'basir' }
$DB_HOST     = if ($env:DB_HOST)     { $env:DB_HOST }     else { 'localhost' }
$DB_NAME     = if ($env:DB_NAME)     { $env:DB_NAME }     else { 'urgence' }
$DB_PASSWORD = if ($env:DB_PASSWORD) { $env:DB_PASSWORD } else { '' }
$DB_PORT     = if ($env:DB_PORT)     { $env:DB_PORT }     else { '5432' }

# ── 2. Trouver psql ─────────────────────────────────────────────────
function Find-Psql {
    $cmd = Get-Command psql -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $candidates = @(
        "$env:ProgramFiles\PostgreSQL\*\bin\psql.exe",
        "$env:LOCALAPPDATA\Programs\PostgreSQL\*\bin\psql.exe"
    )
    foreach ($c in $candidates) {
        $found = Get-Item $c -ErrorAction SilentlyContinue | Sort-Object FullName -Descending | Select-Object -First 1
        if ($found) { return $found.FullName }
    }
    return $null
}

$PSQL = Find-Psql
if (-not $PSQL) {
    Write-Host "ERREUR : psql.exe introuvable. Installez PostgreSQL ou ajoutez psql au PATH." -ForegroundColor Red
    exit 1
}

function Invoke-SqlFile {
    param([string]$FileName)
    $fullPath = Join-Path (Join-Path $ScriptDir 'migrations') $FileName
    if (-not (Test-Path $fullPath)) {
        throw "Fichier introuvable : $fullPath"
    }
    Write-Host "`n==> Running $FileName ..." -ForegroundColor Cyan
    $env:PGPASSWORD = $DB_PASSWORD
    & $PSQL -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -v ON_ERROR_STOP=1 -f $fullPath
    if ($LASTEXITCODE -ne 0) {
        throw "Migration $FileName échouée (code $LASTEXITCODE)"
    }
    Write-Host "    $(Split-Path $FileName -Leaf) OK" -ForegroundColor Green
}

function Confirm-Destructive {
    param([string]$Message)
    if ($Force) { return $true }
    $answer = Read-Host "$Message (o/N)"
    return $answer -match '^(o|O|y|Y|oui)$'
}

# ── SQL "clean" : vide les données patients/fictives en gardant     ──
#    users, roles, zones, ressources et symptômes                     ──
$CLEAN_SQL = @'
BEGIN;

DELETE FROM prescription_items;
DELETE FROM prescriptions;
DELETE FROM consultations;
DELETE FROM queue;
DELETE FROM resource_assignments;
DELETE FROM room_doctor_assignments;
DELETE FROM ai_triage;
DELETE FROM nurse_triage;
DELETE FROM visit_symptoms;
DELETE FROM patient_event_logs;
DELETE FROM notifications;
DELETE FROM emergency_visits;
DELETE FROM patients;
DELETE FROM audit_logs;

SELECT setval('prescription_items_id_seq', 1, false);
SELECT setval('prescriptions_id_seq', 1, false);
SELECT setval('consultations_id_seq', 1, false);
SELECT setval('queue_id_seq', 1, false);
SELECT setval('resource_assignments_id_seq', 1, false);
SELECT setval('room_doctor_assignments_id_seq', 1, false);
SELECT setval('ai_triage_id_seq', 1, false);
SELECT setval('nurse_triage_id_seq', 1, false);
SELECT setval('emergency_visits_id_seq', 1, false);
SELECT setval('patients_id_seq', 1, false);
SELECT setval('audit_logs_id_seq', 1, false);
SELECT setval('patient_event_logs_id_seq', 1, false);
SELECT setval('notifications_id_seq', 1, false);

COMMIT;
'@

function Invoke-Clean {
    Write-Host "Cible : $DB_USER@$DB_HOST/$DB_NAME (port $DB_PORT)" -ForegroundColor Yellow
    if (-not (Confirm-Destructive "Vider les données patients/fictives de '$DB_NAME' ?")) {
        Write-Host "Annulé." -ForegroundColor Magenta
        return
    }
    $env:PGPASSWORD = $DB_PASSWORD
    & $PSQL -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -v ON_ERROR_STOP=1 -c $CLEAN_SQL
    if ($LASTEXITCODE -ne 0) { throw "Clean échoué (code $LASTEXITCODE)" }
    Write-Host "`n[OK] Données fictives effacées. DB prête" -ForegroundColor Green
}

function Invoke-Seed {
    Write-Host "Cible : $DB_USER@$DB_HOST/$DB_NAME (port $DB_PORT)" -ForegroundColor Yellow
    if (-not (Confirm-Destructive "Ré-importer les données démo réalistes dans '$DB_NAME' ?")) {
        Write-Host "Annulé." -ForegroundColor Magenta
        return
    }
    Invoke-SqlFile '011_clear_demo_data.sql'
    Invoke-SqlFile '012_realistic_demo_data.sql'
    Invoke-SqlFile '013_fix_users_and_staff.sql'
    Invoke-SqlFile '014_add_beds_to_rooms.sql'
    Write-Host "`n[OK] Données démo ré-importées (011 -> 014)" -ForegroundColor Green
}

switch ($Command) {
    'clean' { Invoke-Clean }
    'seed'  { Invoke-Seed }
}
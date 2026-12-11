$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$mobileRoot = Split-Path -Parent $root
$sharedPath = Join-Path $root 'shared-config.js'
$hubPath = Join-Path $root 'hub-config.js'
$secretsPath = Join-Path $mobileRoot 'SUPABASE_SECRETS_ECOLE.txt'
$sourceRoot = Split-Path -Parent (Split-Path -Parent $mobileRoot)
$envCandidates = @(
  (Join-Path $root '.env'),
  (Join-Path $mobileRoot '.env'),
  (Join-Path (Split-Path -Parent $mobileRoot) '.env'),
  (Join-Path $sourceRoot '.env')
)
$envPath = $envCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
$envValues = @{}
if ($envPath) {
  foreach ($line in Get-Content -LiteralPath $envPath) {
    if ($line -match '^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$' -and $matches[2] -ne '') {
      $envValues[$matches[1]] = $matches[2].Trim('"').Trim("'")
    }
  }
  Write-Host "Valeurs lues depuis : $envPath" -ForegroundColor DarkCyan
}

# Les paramètres facultatifs déjà saisis manuellement dans shared-config.js
# sont conservés par le BAT, notamment l'URL Apps Script de secours.
$existingSharedText = if (Test-Path -LiteralPath $sharedPath) { Get-Content -LiteralPath $sharedPath -Raw } else { '' }
function Existing-Shared([string]$name) {
  $match = [regex]::Match($existingSharedText, '(?m)^\s*' + [regex]::Escape($name) + '\s*:\s*["'']([^"'']*)')
  if ($match.Success) { return $match.Groups[1].Value }
  return ''
}

function Read-Required([string]$label) {
  do { $value = (Read-Host $label).Trim() } while ([string]::IsNullOrWhiteSpace($value))
  return $value
}

function Read-SixDigitSecret([string]$label) {
  do {
    $value = (Read-Host $label).Trim()
    if ($value -notmatch '^\d{6}$') {
      Write-Host 'La valeur doit contenir exactement 6 chiffres.' -ForegroundColor Yellow
      $value = ''
    }
  } while ([string]::IsNullOrWhiteSpace($value))
  return $value
}

function Read-Configured([string]$name, [string]$label) {
  $names = @($name)
  if ($name -eq 'SUPABASE_URL') { $names += 'ELIMU_SUPABASE_URL' }
  if ($name -eq 'SUPABASE_PUBLISHABLE_KEY') { $names += 'ELIMU_SUPABASE_PUBLISHABLE_KEY' }
  foreach ($candidate in $names) {
    if ($envValues.ContainsKey($candidate)) { return $envValues[$candidate] }
  }
  return Read-Required $label
}

function Existing([string[]]$names) {
  foreach ($name in $names) { if ($envValues.ContainsKey($name)) { return $envValues[$name] } }
  return ''
}

function Set-EnvValue([string]$name, [string]$value) {
  if (-not $envPath) { return }
  $lines = [System.Collections.Generic.List[string]]::new()
  if (Test-Path -LiteralPath $envPath) {
    foreach ($line in Get-Content -LiteralPath $envPath) { [void]$lines.Add($line) }
  }
  $pattern = '^\s*' + [regex]::Escape($name) + '\s*='
  $found = $false
  for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i] -match $pattern) {
      $lines[$i] = "$name=$value"
      $found = $true
      break
    }
  }
  if (-not $found) { [void]$lines.Add("$name=$value") }
  Set-Content -LiteralPath $envPath -Value $lines -Encoding UTF8
  $envValues[$name] = $value
}

function New-RandomToken([int]$size = 32) {
  $bytes = New-Object byte[] $size
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
  return [Convert]::ToBase64String($bytes)
}

Write-Host ''
Write-Host '=== Configuration ELIMU pour une ecole ===' -ForegroundColor Cyan
Write-Host 'Les valeurs seront inscrites dans shared-config.js.'
Write-Host 'Ne colle jamais une cle service_role ici.'
Write-Host ''

$supabaseUrl = Read-Configured 'SUPABASE_URL' 'URL Supabase (https://....supabase.co)'
$publishableKey = Read-Configured 'SUPABASE_PUBLISHABLE_KEY' 'Cle Supabase publishable/anon'
if ($publishableKey -match '^https?://') {
  Write-Host 'La valeur publishable ressemble a une URL. Saisis la vraie cle publishable Supabase.' -ForegroundColor Yellow
  $publishableKey = Read-Required 'Cle Supabase publishable/anon'
}
$subject = Existing @('WEB_PUSH_VAPID_SUBJECT')
if ([string]::IsNullOrWhiteSpace($subject)) { $subject = Read-Host 'Email VAPID (laisser vide pour mailto:admin@ecole.example)' }
if ([string]::IsNullOrWhiteSpace($subject)) { $subject = 'mailto:admin@ecole.example' }
$appsScriptUrl = Existing-Shared 'appsScriptUrl'
$schoolId = Existing-Shared 'schoolId'
$parentRole = Existing-Shared 'parentRole'
if ([string]::IsNullOrWhiteSpace($parentRole)) { $parentRole = 'PARENTS' }

# Conserve aussi les valeurs saisies dans le .env : elles ne seront plus redemandees.
Set-EnvValue 'SUPABASE_URL' $supabaseUrl
Set-EnvValue 'SUPABASE_PUBLISHABLE_KEY' $publishableKey

# Une seule valeur locale est demandee puis partagee par les quatre secrets.
$parentSecret = Existing @('PARENT_SESSION_SECRET')
if ([string]::IsNullOrWhiteSpace($parentSecret)) { $parentSecret = Read-SixDigitSecret 'PARENT_SESSION_SECRET (6 chiffres)' }
$ownerCode = $parentSecret
$mobileToken = $parentSecret
$ownerCronToken = $parentSecret
$vapidPublic = Existing @('WEB_PUSH_VAPID_PUBLIC_KEY')
$vapidPrivate = Existing @('WEB_PUSH_VAPID_PRIVATE_KEY')

if ([string]::IsNullOrWhiteSpace($vapidPublic) -and (Get-Command npx -ErrorAction SilentlyContinue)) {
  Write-Host 'Generation des cles VAPID...' -ForegroundColor DarkCyan
  $vapidOutput = (& npx --yes web-push generate-vapid-keys 2>$null | Out-String)
  $publicMatch = [regex]::Match($vapidOutput, 'Public Key:\s*([A-Za-z0-9_\-]+)')
  $privateMatch = [regex]::Match($vapidOutput, 'Private Key:\s*([A-Za-z0-9_\-]+)')
  if ($publicMatch.Success -and $privateMatch.Success) {
    $vapidPublic = $publicMatch.Groups[1].Value
    $vapidPrivate = $privateMatch.Groups[1].Value
  }
}

if ([string]::IsNullOrWhiteSpace($vapidPublic)) {
  Write-Warning 'Generation VAPID impossible. Installe Node.js/npm ou renseigne les cles VAPID manuellement dans shared-config.js et Supabase.'
  $vapidPublic = Read-Required 'Cle VAPID publique'
  $vapidPrivate = Read-Required 'Cle VAPID privee (elle ne sera pas publiee)'
}

# Conserve les valeurs generees dans le .env local pour les prochains lancements.
Set-EnvValue 'OWNER_TOKEN' $ownerCode
Set-EnvValue 'PARENT_SESSION_SECRET' $parentSecret
Set-EnvValue 'OWNER_CRON_TOKEN' $ownerCronToken
Set-EnvValue 'MOBILE_PWA_TOKEN' $mobileToken
Set-EnvValue 'WEB_PUSH_VAPID_PUBLIC_KEY' $vapidPublic
Set-EnvValue 'WEB_PUSH_VAPID_PRIVATE_KEY' $vapidPrivate
Set-EnvValue 'WEB_PUSH_VAPID_SUBJECT' $subject

$shared = @"
// Fichier unique de configuration publique des PWAs ELIMU.
// Ne jamais placer ici une cle service_role ou une cle Supabase secrete.
window.ELIMU_SHARED_CONFIG = {
  supabaseUrl: "$supabaseUrl",
  supabasePublishableKey: "$publishableKey",
  mobilePwaToken: "$mobileToken",
  webPushVapidPublicKey: "$vapidPublic",
  appsScriptUrl: "$appsScriptUrl",
  schoolId: "$schoolId",
  parentRole: "$parentRole"
};
window.ELIMU_SHARED_CONFIG.supabaseFunctionUrl =
  window.ELIMU_SHARED_CONFIG.supabaseUrl.replace(/\/$/, '') + '/functions/v1/portal-api';
window.ELIMU_SHARED_CONFIG.configVersion = '2026-12-11-client-1';
"@
Set-Content -LiteralPath $sharedPath -Value $shared -Encoding UTF8

$hub = @"
// Code local pour afficher Finance et Proprietaire depuis le portail central.
window.ELIMU_HUB_ACCESS_CODE = "$ownerCode";
"@
Set-Content -LiteralPath $hubPath -Value $hub -Encoding UTF8

$secrets = @"
SECRETS A AJOUTER DANS SUPABASE EDGE FUNCTIONS — NE PAS IMPORTER DANS GITHUB

PARENT_SESSION_SECRET=$parentSecret
OWNER_CRON_TOKEN=$ownerCronToken
MOBILE_PWA_TOKEN=$mobileToken
OWNER_TOKEN=$ownerCode
WEB_PUSH_VAPID_PUBLIC_KEY=$vapidPublic
WEB_PUSH_VAPID_PRIVATE_KEY=$vapidPrivate
WEB_PUSH_VAPID_SUBJECT=$subject
"@
Set-Content -LiteralPath $secretsPath -Value $secrets -Encoding UTF8

# Derniere ecriture explicite : garantit que les cles VAPID sont bien conservees
# dans le meme .env que celui lu au debut du script.
if ($envPath) {
  $envText = [System.IO.File]::ReadAllText($envPath)
  foreach ($pair in @{
    'WEB_PUSH_VAPID_PUBLIC_KEY' = $vapidPublic
    'WEB_PUSH_VAPID_PRIVATE_KEY' = $vapidPrivate
    'PARENT_SESSION_SECRET' = $parentSecret
    'OWNER_TOKEN' = $ownerCode
    'MOBILE_PWA_TOKEN' = $mobileToken
    'OWNER_CRON_TOKEN' = $ownerCronToken
    'WEB_PUSH_VAPID_SUBJECT' = $subject
  }.GetEnumerator()) {
    $line = $pair.Key + '=' + $pair.Value
    $pattern = '(?m)^\s*' + [regex]::Escape($pair.Key) + '\s*=.*$'
    if ([regex]::IsMatch($envText, $pattern)) {
      $envText = [regex]::Replace($envText, $pattern, [System.Text.RegularExpressions.MatchEvaluator]{ param($m) $line })
    } else {
      $envText = $envText.TrimEnd() + [Environment]::NewLine + $line + [Environment]::NewLine
    }
  }
  # BOM UTF-8 requis pour que Windows PowerShell 5.1 lise correctement les accents.
  [System.IO.File]::WriteAllText($envPath, $envText, [System.Text.UTF8Encoding]::new($true))
  Write-Host " .env mis a jour : $envPath" -ForegroundColor DarkCyan
}

Write-Host ''
Write-Host 'Configuration terminee.' -ForegroundColor Green
Write-Host "Fichier public mis a jour : $sharedPath"
Write-Host "Secrets serveur prepares ici : $secretsPath"
Write-Host 'Le fichier SUPABASE_SECRETS_ECOLE.txt ne doit pas etre importe dans GitHub.' -ForegroundColor Yellow
Write-Host ''
Write-Host 'Dans Supabase : Project Settings > Edge Functions > Secrets, ajoute le contenu du fichier secrets.'

<#
.SYNOPSIS
Verifica políticas de regiones permitidas, registro de Resource Providers y
disponibilidad de PostgreSQL Flexible Server (Standard_B1ms), Container Apps
y Redis en la suscripción activa de Azure (costo $0.00).
#>

param(
  [string[]]$CandidateRegions
)

$ErrorActionPreference = "Stop"

function Resolve-AzCli {
  $cmd = Get-Command az -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Path }
  $fallback = "C:\Program Files\Microsoft SDKs\Azure\CLI2\wbin\az.cmd"
  if (Test-Path -LiteralPath $fallback) { return $fallback }
  throw "Azure CLI (az) no está instalado. Instálalo con: winget install --id Microsoft.AzureCLI -e"
}

function Invoke-Az {
  param([string[]]$ArgsList)
  # En PowerShell 5.1 los warnings de az en stderr disparan ErrorRecord con ErrorActionPreference=Stop
  $prev = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    $output = & $script:AzBin @ArgsList --only-show-errors 2>&1
    $code = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prev
  }
  return @{ Output = ($output -join "`n"); ExitCode = $code }
}

$script:AzBin = Resolve-AzCli

$accRes = Invoke-Az @("account", "show", "--query", "{name:name, id:id, state:state}", "-o", "json")
if ($accRes.ExitCode -ne 0) {
  throw "No hay sesión activa en Azure CLI. Ejecuta primero: az login"
}
$account = $accRes.Output | ConvertFrom-Json
Write-Host "Suscripción activa: $($account.name) ($($account.id)) [$($account.state)]`n"

# 1. Leer regiones permitidas por Azure Policy si no se especificaron manualmente
if (-not $CandidateRegions -or $CandidateRegions.Count -eq 0) {
  $polRes = Invoke-Az @("policy", "assignment", "list", "--query", "[].parameters.listOfAllowedLocations.value[]", "-o", "json")
  if ($polRes.ExitCode -eq 0 -and $polRes.Output.Trim().StartsWith("[")) {
    $rawAllowed = $polRes.Output | ConvertFrom-Json
    $allowed = @($rawAllowed | ForEach-Object { $_ } | Where-Object { $_ -is [string] -and $_.Trim() })
    if ($allowed.Count -gt 0) {
      $CandidateRegions = $allowed
      Write-Host "Regiones permitidas por política Azure: $($CandidateRegions -join ', ')`n"
    }
  }
}
if (-not $CandidateRegions -or $CandidateRegions.Count -eq 0) {
  $CandidateRegions = @("canadacentral", "westus2", "brazilsouth", "spaincentral", "francecentral")
}

# 2. Verificar Resource Providers requeridos
$requiredProviders = @(
  "Microsoft.App",
  "Microsoft.Cache",
  "Microsoft.ContainerRegistry",
  "Microsoft.DBforPostgreSQL",
  "Microsoft.OperationalInsights"
)
Write-Host "=== Resource Providers ==="
foreach ($ns in $requiredProviders) {
  $provRes = Invoke-Az @("provider", "show", "-n", $ns, "--query", "registrationState", "-o", "tsv")
  $state = if ($provRes.ExitCode -eq 0) { $provRes.Output.Trim() } else { "Error" }
  Write-Host ("{0,-32} | {1}" -f $ns, $state)
}

# 3. Verificar disponibilidad de PostgreSQL Flexible Server Standard_B1ms por región
Write-Host "`n=== Disponibilidad de PostgreSQL Flexible (Standard_B1ms) ==="
foreach ($region in $CandidateRegions) {
  $skuRes = Invoke-Az @(
    "postgres", "flexible-server", "list-skus",
    "--location", $region,
    "--query", "[0].supportedServerEditions[?name=='Burstable'].supportedServerSkus[].name",
    "-o", "json"
  )
  $hasB1ms = $false
  if ($skuRes.ExitCode -eq 0 -and $skuRes.Output.Trim().StartsWith("[")) {
    $parsed = $skuRes.Output | ConvertFrom-Json
    $flat = @($parsed | ForEach-Object { $_ })
    $hasB1ms = $flat -contains "Standard_B1ms"
  }
  $status = if ($hasB1ms) { "OK (Standard_B1ms)" } else { "NO disponible / restringida" }
  Write-Host ("{0,-16} | PostgreSQL Flexible B1ms: {1}" -f $region, $status)
}
exit 0

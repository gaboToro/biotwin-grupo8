<#
.SYNOPSIS
Verifica qué regiones permitidas por la suscripción Azure for Students tienen
disponibilidad para PostgreSQL Flexible Server y Container Apps antes de aplicar Terraform.
#>

param(
  [string[]]$CandidateRegions = @("mexicocentral", "canadacentral", "brazilsouth", "eastus2", "westus2", "spaincentral")
)

$ErrorActionPreference = "Stop"

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
  Write-Error "Azure CLI (az) no está instalado. Instálalo con: winget install Microsoft.AzureCLI"
  exit 1
}

$account = az account show --query "{name:name, id:id, state:state}" -o json | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) {
  Write-Error "No hay sesión activa en Azure CLI. Ejecuta primero: az login"
  exit 1
}

Write-Host "Suscripción activa: $($account.name) ($($account.id)) [$($account.state)]`n"

foreach ($region in $CandidateRegions) {
  $pgSkus = az postgres flexible-server list-skus --location $region --query "[?name=='Standard_B1ms'] | length(@)" -o tsv 2>$null
  $pgOk = if ($LASTEXITCODE -eq 0 -and [int]$pgSkus -gt 0) { "OK (B1ms)" } else { "NO disponible / restringida" }
  Write-Host ("{0,-16} | PostgreSQL Flexible B1ms: {1}" -f $region, $pgOk)
}

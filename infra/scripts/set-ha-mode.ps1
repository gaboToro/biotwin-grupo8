<#
.SYNOPSIS
Conmuta Azure Container Apps entre modo ahorro estudiantil (minReplicas=0)
y modo Alta Disponibilidad para defensa (minReplicas=2) según ADR-05.
#>

param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("dev", "defense")]
  [string]$Mode,

  [string]$ResourceGroup = "rg-biotwin-dev",
  [string]$CoreAppName = "ca-biotwin-dev-core",
  [string]$AiRagAppName = "ca-biotwin-dev-ai-rag"
)

$ErrorActionPreference = "Stop"

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
  Write-Error "Azure CLI (az) no está instalado. Instálalo con: winget install Microsoft.AzureCLI"
  exit 1
}

$minReplicas = if ($Mode -eq "defense") { 2 } else { 0 }
$maxReplicas = if ($Mode -eq "defense") { 4 } else { 3 }

Write-Host "Aplicando modo '$Mode' (minReplicas=$minReplicas, maxReplicas=$maxReplicas) según ADR-05..."

az containerapp update --name $AiRagAppName --resource-group $ResourceGroup --min-replicas $minReplicas --max-replicas $maxReplicas --output none
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

az containerapp update --name $CoreAppName --resource-group $ResourceGroup --min-replicas $minReplicas --max-replicas $maxReplicas --output none
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Escala aplicada correctamente en $AiRagAppName y $CoreAppName."

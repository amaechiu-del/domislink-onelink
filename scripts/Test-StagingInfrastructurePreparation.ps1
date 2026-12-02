$ErrorActionPreference = 'Stop'
$path = [IO.Path]::GetTempFileName()
try {
  $inventory = @{
    accountId = '03713ca2567633c4ab85e5ab8ef47cde'
    environment = 'staging'
    execute = $false
    paid = $false
    completeInventory = $true
    observedAt = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    databases = @(@{name='domislink-sso-registry-staging-db';uuid='a9fbade6-42b8-45b8-9afd-0c6558a4261d'})
    workers = @()
  }
  $inventory | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $path -Encoding UTF8
  $plan = (& "$PSScriptRoot/Prepare-StagingInfrastructure.ps1" -InventoryPath $path | Out-String) | ConvertFrom-Json
  if ($plan.executionAuthorized -ne $false -or $plan.quotaVerified -ne $false -or $plan.templates.Count -ne 2) { throw 'Unsafe plan' }
  foreach ($template in $plan.templates) {
    if ($template.deployable -ne $false -or $null -ne $template.wranglerPreview.d1_databases[0].database_id -or $template.wranglerPreview.workers_dev -ne $false) { throw 'Unsafe template' }
  }
  $inventory.execute = $true
  $inventory | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $path -Encoding UTF8
  $rejected = $false
  try { & "$PSScriptRoot/Prepare-StagingInfrastructure.ps1" -InventoryPath $path | Out-Null } catch { $rejected = $true }
  if (-not $rejected) { throw 'Execution request accepted' }
  # The expected negative native invocation leaves LASTEXITCODE nonzero.
  # Explicit success only after every assertion above has passed.
  Write-Output 'PASS synthetic PowerShell preparation and execution rejection'
  $global:LASTEXITCODE = 0
} finally { Remove-Item -LiteralPath $path -Force }

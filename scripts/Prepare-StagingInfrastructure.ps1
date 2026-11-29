param([Parameter(Mandatory=$true)][string]$InventoryPath)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
  $envPath = (Resolve-Path -LiteralPath $InventoryPath -ErrorAction Stop).Path
  & node --input-type=module -e "import {readFileSync} from 'node:fs'; import {templates} from './shared/onelink/prepare-staging-infrastructure.mjs'; console.log(JSON.stringify(templates(JSON.parse(readFileSync(process.argv[1],'utf8').replace(/^\uFEFF/,''))),null,2));" $envPath
  if ($LASTEXITCODE -ne 0) { throw 'Plan validation failed' }
} finally { Pop-Location }

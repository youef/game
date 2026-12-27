param([string]$SourceRoot=(Join-Path (Split-Path -Parent $PSScriptRoot) 'model free'),
      [string]$Blender='C:\Program Files\Blender Foundation\Blender 5.3\blender.exe')
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$output=Join-Path $root 'assets/district'
New-Item -ItemType Directory -Force -Path $output | Out-Null
$inputFile=Join-Path $SourceRoot 'tree/tree_low_poly_lowpoly.glb'
$outFile=Join-Path $output 'district-tree.glb'
$arguments='--background --factory-startup --python-exit-code 1 --python "'+(Join-Path $PSScriptRoot 'optimize-free-model.py')+'" -- "'+$inputFile+'" "'+$outFile+'" 6'
$process=Start-Process -FilePath $Blender -ArgumentList $arguments -WindowStyle Hidden -Wait -PassThru
if($process.ExitCode -ne 0 -or !(Test-Path -LiteralPath $outFile)){throw 'Export failed district-tree'}
& node (Join-Path $root 'tools/build-mobile-models.cjs') $output (Join-Path $root 'assets/district-mobile')
if($LASTEXITCODE -ne 0){throw 'Mobile texture conversion failed'}

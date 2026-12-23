param([string]$SourceRoot=(Join-Path (Split-Path -Parent $PSScriptRoot) 'model free'),
      [string]$Blender='C:\Program Files\Blender Foundation\Blender 5.3\blender.exe')
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$output=Join-Path $root 'assets/district'
New-Item -ItemType Directory -Force -Path $output | Out-Null
$items=@(
 @('tree/tree_low_poly_lowpoly.glb','district-tree',6),
 @('tree/gravel_rally_tree_pack_27_trees_3_seasons.glb','district-grove',30),
 @('tree/pine_forest_at_sunset.glb','district-pines',42),
 @('لوحات/saudi_roads_sign_pixel.glb','saudi-road-sign',2.4)
)
foreach($item in $items){
 $inputFile=Join-Path $SourceRoot $item[0];$outFile=Join-Path $output ($item[1]+'.glb')
 $stride=if($item[1] -eq 'district-pines'){' 45000 768 4'}else{''}
 $arguments='--background --factory-startup --python-exit-code 1 --python "'+(Join-Path $PSScriptRoot 'optimize-free-model.py')+'" -- "'+$inputFile+'" "'+$outFile+'" '+$item[2]+$stride
 $process=Start-Process -FilePath $Blender -ArgumentList $arguments -WindowStyle Hidden -Wait -PassThru
 if($process.ExitCode -ne 0 -or !(Test-Path -LiteralPath $outFile)){throw ('Export failed '+$item[1])}
}
& node (Join-Path $root 'tools/build-mobile-models.cjs') $output (Join-Path $root 'assets/district-mobile')
if($LASTEXITCODE -ne 0){throw 'Mobile texture conversion failed'}
foreach($item in @($items[1],$items[2])){
 $inputFile=Join-Path $SourceRoot $item[0];$outFile=Join-Path $root ('assets/district-mobile/'+$item[1]+'.glb')
 $stride=if($item[1] -eq 'district-pines'){' 16'}else{''}
 $arguments='--background --factory-startup --python-exit-code 1 --python "'+(Join-Path $PSScriptRoot 'optimize-free-model.py')+'" -- "'+$inputFile+'" "'+$outFile+'" '+$item[2]+' 8000 256'+$stride
 $process=Start-Process -FilePath $Blender -ArgumentList $arguments -WindowStyle Hidden -Wait -PassThru
 if($process.ExitCode -ne 0){throw ('Mobile export failed '+$item[1])}
}

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$blender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
$items = @(
    @('1978_chevrolet_blazer_k5_cheyenne.glb', 'blazer', 4.8),
    @('2019_chevrolet_corvette_c8_stingray.glb', 'corvette', 4.7),
    @('big_banyan_tree_3d_model_free.glb', 'banyan', 13),
    @('building_buildify_nyc.glb', 'buildify', 23),
    @('chevrolet_kodiak_c70.glb', 'kodiak', 8),
    @('dead_oak_tree_3d_model_free.glb', 'dead-oak', 8),
    @('dirty_stones_pile.glb', 'stones', 3),
    @('free_porsche_911_carrera_4s.glb', 'porsche', 4.5),
    @('low_poly_coconut_palm_tree_3d_model_free.glb', 'palm', 9),
    @('modern_parking_area.glb', 'parking', 22),
    @('office_building.glb', 'office', 20),
    @('supermarket.glb', 'supermarket', 24),
    @('tree_broken_mossy_branch_pbr_photogrammetry_free.glb', 'mossy-tree', 8)
)
$log = Join-Path $root 'blender/model-import.log'
foreach ($item in $items) {
    $src = Join-Path (Join-Path $root 'model free') $item[0]
    $dst = Join-Path (Join-Path $root 'assets/models') ($item[1] + '.glb')
    if (Test-Path -LiteralPath $dst) { Write-Output "Existing $($item[1])"; continue }
    & $blender --background --factory-startup --python-exit-code 1 --python (Join-Path $PSScriptRoot 'optimize-free-model.py') -- $src $dst $item[2] *> $log
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $dst)) {
        Get-Content -LiteralPath $log -Tail 30
        throw "Import failed: $($item[1])"
    }
    Write-Output "Exported $($item[1])"
}
Remove-Item -LiteralPath $log

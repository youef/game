$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$blender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
$items = @(
    @('1978_chevrolet_blazer_k5_cheyenne.glb', 'blazer', 4.8),
    @('2019_chevrolet_corvette_c8_stingray.glb', 'corvette', 4.7),
    @('chevrolet_kodiak_c70.glb', 'kodiak', 8),
    @('free_porsche_911_carrera_4s.glb', 'porsche', 4.5)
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

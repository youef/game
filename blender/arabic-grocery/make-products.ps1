$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$items = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'products.json') -Encoding UTF8 -Raw | ConvertFrom-Json
$signs = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'signs.json') -Encoding UTF8 -Raw | ConvertFrom-Json
$brand = ($signs | Where-Object { $_.id -eq 'store' }).text
foreach ($item in $items) {
    $bitmap = New-Object System.Drawing.Bitmap 512, 640
    $g = [System.Drawing.Graphics]::FromImage($bitmap)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $color = [System.Drawing.ColorTranslator]::FromHtml($item.color)
    $g.Clear($color)
    $cream = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 237, 199))
    $ink = New-Object System.Drawing.SolidBrush $color
    $g.FillRectangle($cream, 28, 154, 456, 310)
    $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 237, 199)), 6
    $g.DrawRectangle($pen, 16, 16, 479, 607)
    $g.DrawLine($pen, 40, 510, 472, 510)
    $g.DrawLine($pen, 40, 536, 472, 536)
    $format = New-Object System.Drawing.StringFormat
    $format.Alignment = [System.Drawing.StringAlignment]::Center
    $format.LineAlignment = [System.Drawing.StringAlignment]::Center
    $format.FormatFlags = [System.Drawing.StringFormatFlags]::DirectionRightToLeft
    $font = New-Object System.Drawing.Font 'Tahoma', 66, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
    $small = New-Object System.Drawing.Font 'Tahoma', 35, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
    $rect = New-Object System.Drawing.RectangleF 35, 176, 442, 260
    $g.DrawString([string]$item.text, $font, $ink, $rect, $format)
    $rect = New-Object System.Drawing.RectangleF 30, 32, 452, 90
    $g.DrawString([string]$brand, $small, $cream, $rect, $format)
    $bitmap.Save((Join-Path $PSScriptRoot ('pack-' + $item.id + '.png')), [System.Drawing.Imaging.ImageFormat]::Png)
    $small.Dispose(); $font.Dispose(); $format.Dispose(); $pen.Dispose()
    $ink.Dispose(); $cream.Dispose(); $g.Dispose(); $bitmap.Dispose()
}

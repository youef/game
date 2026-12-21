$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$items = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'signs.json') -Encoding UTF8 -Raw | ConvertFrom-Json
foreach ($item in $items) {
    $width = 2048
    $height = if ($item.id -eq 'store') { 280 } else { 400 }
    $bitmap = New-Object System.Drawing.Bitmap $width, $height
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $graphics.Clear([System.Drawing.Color]::FromArgb(13, 68, 57))
    $gold = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(220, 179, 100)), 5
    $graphics.DrawRectangle($gold, 14, 14, ($width - 29), ($height - 29))
    $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 235, 189))
    $format = New-Object System.Drawing.StringFormat
    $format.Alignment = [System.Drawing.StringAlignment]::Center
    $format.LineAlignment = [System.Drawing.StringAlignment]::Center
    $format.FormatFlags = [System.Drawing.StringFormatFlags]::DirectionRightToLeft
    $fontSize = if ($item.id -eq 'store') { 148 } else { 190 }
    $font = New-Object System.Drawing.Font 'Tahoma', $fontSize, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
    $mainHeight = if ($item.sub) { 178 } else { $height - 32 }
    $rect = New-Object System.Drawing.RectangleF 50, 12, ($width - 100), $mainHeight
    $graphics.DrawString([string]$item.text, $font, $brush, $rect, $format)
    if ($item.sub) {
        $small = New-Object System.Drawing.Font 'Tahoma', 49, ([System.Drawing.FontStyle]::Regular), ([System.Drawing.GraphicsUnit]::Pixel)
        $subRect = New-Object System.Drawing.RectangleF 50, 181, ($width - 100), 74
        $graphics.DrawString([string]$item.sub, $small, $brush, $subRect, $format)
        $small.Dispose()
    }
    $bitmap.Save((Join-Path $PSScriptRoot ($item.id + '.png')), [System.Drawing.Imaging.ImageFormat]::Png)
    $font.Dispose()
    $format.Dispose()
    $brush.Dispose()
    $gold.Dispose()
    $graphics.Dispose()
    $bitmap.Dispose()
}

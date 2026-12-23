param([Parameter(Mandatory=$true)][string]$Folder)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
foreach ($file in Get-ChildItem -LiteralPath $Folder -File -Filter '*.image') {
  $inputImage=[System.Drawing.Image]::FromFile($file.FullName)
  try {
    $scale=[Math]::Min(1.0,512.0/[Math]::Max($inputImage.Width,$inputImage.Height))
    $w=[Math]::Max(1,[int]($inputImage.Width*$scale))
    $h=[Math]::Max(1,[int]($inputImage.Height*$scale))
    $bitmap=New-Object System.Drawing.Bitmap $w,$h,([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    try {
      $graphics=[System.Drawing.Graphics]::FromImage($bitmap)
      try {
        $graphics.CompositingMode=[System.Drawing.Drawing2D.CompositingMode]::SourceCopy
        $graphics.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.DrawImage($inputImage,0,0,$w,$h)
      } finally {$graphics.Dispose()}
      $bitmap.Save(($file.FullName+'.png'),[System.Drawing.Imaging.ImageFormat]::Png)
    } finally {$bitmap.Dispose()}
  } finally {$inputImage.Dispose()}
}

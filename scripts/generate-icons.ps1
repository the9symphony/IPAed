# Original geometric mark; no font files or glyph outlines.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$dir = Join-Path (Split-Path -Parent $PSScriptRoot) 'icons'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
foreach ($size in @(16, 32, 48, 128, 512)) {
  $scale = 4
  $bmp = [System.Drawing.Bitmap]::new($size * $scale, $size * $scale)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.ScaleTransform([single]($size * $scale / 128), [single]($size * $scale / 128))
  $dark = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#303236'))
  $red = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#D62828'))
  $g.FillEllipse($dark, 16, 16, 96, 96)
  $g.FillRectangle($red, 59, 38, 10, 52)
  $g.FillRectangle([System.Drawing.Brushes]::White, 38, 49, 10, 30)
  $g.FillRectangle([System.Drawing.Brushes]::White, 80, 49, 10, 30)
  $g.Dispose(); $dark.Dispose(); $red.Dispose()
  $final = [System.Drawing.Bitmap]::new($size, $size)
  $draw = [System.Drawing.Graphics]::FromImage($final)
  $draw.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $draw.DrawImage($bmp, 0, 0, $size, $size)
  $draw.Dispose(); $bmp.Dispose()
  $final.Save((Join-Path $dir "icon$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $final.Dispose()
}

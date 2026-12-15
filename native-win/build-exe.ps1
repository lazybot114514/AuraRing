$ErrorActionPreference = "Stop"

$root = "D:\antigravity\aura-ring"
$sdkDir = Join-Path $root "native-win\sdk"
$releaseDir = Join-Path $root "release\AuraRing"
$zipOut = Join-Path $root "release\AuraRing-Windows-x64.zip"
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"

if (-not (Test-Path $csc)) {
    throw "csc.exe not found at $csc"
}

Write-Host "[1/4] Building production frontend..."
Push-Location $root
npm run build
if ($LASTEXITCODE -ne 0) { throw "Frontend build failed" }
Pop-Location

Write-Host "[2/4] Preparing release directory..."
if (Test-Path $releaseDir) { Remove-Item -Recurse -Force $releaseDir }
New-Item -ItemType Directory -Force -Path $releaseDir | Out-Null

$coreDll = Join-Path $sdkDir "lib\net462\Microsoft.Web.WebView2.Core.dll"
$winFormsDll = Join-Path $sdkDir "lib\net462\Microsoft.Web.WebView2.WinForms.dll"
$loaderDll = Join-Path $sdkDir "runtimes\win-x64\native\WebView2Loader.dll"

if (-not (Test-Path $coreDll)) {
    Write-Host "[1.5/4] Downloading Microsoft.Web.WebView2 SDK..."
    New-Item -ItemType Directory -Force -Path $sdkDir | Out-Null
    $nupkg = Join-Path $sdkDir "webview2.zip"
    Invoke-WebRequest -Uri "https://www.nuget.org/api/v2/package/Microsoft.Web.WebView2/1.0.2903.40" -OutFile $nupkg -UseBasicParsing
    Expand-Archive -Path $nupkg -DestinationPath $sdkDir -Force
}

Copy-Item $coreDll $releaseDir
Copy-Item $winFormsDll $releaseDir
Copy-Item $loaderDll $releaseDir
Copy-Item -Recurse (Join-Path $root "dist") (Join-Path $releaseDir "dist")

Write-Host "[3/4] Compiling AuraRing.exe (x64, .NET 4.8 + WebView2)..."
$exePath = Join-Path $releaseDir "AuraRing.exe"
$csFile = Join-Path $root "native-win\AuraRingHost.cs"

& $csc `
    /nologo `
    /target:winexe `
    /platform:x64 `
    /optimize+ `
    /out:$exePath `
    /r:System.dll `
    /r:System.Core.dll `
    /r:System.Drawing.dll `
    /r:System.Windows.Forms.dll `
    /r:System.Web.Extensions.dll `
    /r:$coreDll `
    /r:$winFormsDll `
    $csFile

if ($LASTEXITCODE -ne 0) { throw "csc.exe compilation failed" }

Write-Host "[4/4] Packaging portable ZIP..."
if (Test-Path $zipOut) { Remove-Item -Force $zipOut }
Compress-Archive -Path (Join-Path $releaseDir "*") -DestinationPath $zipOut -CompressionLevel Optimal

$totalBytes = (Get-ChildItem -Path $releaseDir -Recurse -File | Measure-Object -Property Length -Sum).Sum
$zipBytes = (Get-Item $zipOut).Length
$exeBytes = (Get-Item $exePath).Length

Write-Host ""
Write-Host "=== BUILD SUCCEEDED ==="
Write-Host ("EXE Size:    {0:N1} KB  ({1})" -f ($exeBytes / 1KB), $exePath)
Write-Host ("Folder Size: {0:N2} MB  ({1})" -f ($totalBytes / 1MB), $releaseDir)
Write-Host ("ZIP Size:    {0:N2} MB  ({1})" -f ($zipBytes / 1MB), $zipOut)

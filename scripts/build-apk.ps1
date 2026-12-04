<#
.SYNOPSIS
    One-click script to scaffold Capacitor + Android and build LyricsBox app-debug.apk.
.DESCRIPTION
    Checks prerequisites (Node.js/npm, JDK 17+, Android SDK), scaffolds a Capacitor
    Android WebView project pointing to http://lyricsbox.local/?profile=phone with
    cleartext HTTP enabled, and builds app-debug.apk via Gradle.
.PARAMETER ServerUrl
    Target LyricsBox URL loaded by the Android WebView.
    Defaults to "http://lyricsbox.local/?profile=phone".
    For older Android devices without mDNS (.local), pass your PC's LAN IP, e.g.:
    .\scripts\build-apk.ps1 -ServerUrl "http://192.168.1.100/?profile=phone"
.PARAMETER ProjectDir
    Directory where the Capacitor Android project will be created.
    Defaults to "<repo-root>\lyricsbox-apk".
.PARAMETER ScaffoldOnly
    Scaffold the Capacitor project and config without requiring Android SDK/JDK or building the APK.
#>
[CmdletBinding()]
param(
    [string]$ServerUrl = "http://lyricsbox.local/?profile=phone",
    [string]$ProjectDir = "",
    [switch]$ScaffoldOnly
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($ProjectDir)) {
    $ProjectDir = Join-Path $RepoRoot "lyricsbox-apk"
}

function Find-JavaHome {
    if ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME "bin\javac.exe"))) {
        return $env:JAVA_HOME
    }

    $candidates = @(
        "C:\Program Files\Android\Android Studio\jbr",
        "C:\Program Files\Eclipse Adoptium\jdk-17*",
        "C:\Program Files\Eclipse Adoptium\jdk-21*",
        "C:\Program Files\Microsoft\jdk-17*",
        "C:\Program Files\Microsoft\jdk-21*",
        "C:\Program Files\Java\jdk-17*",
        "C:\Program Files\Java\jdk-21*"
    )

    foreach ($pattern in $candidates) {
        $found = Get-Item -Path $pattern -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
        if ($found -and (Test-Path (Join-Path $found.FullName "bin\javac.exe"))) {
            return $found.FullName
        }
    }

    return $null
}

function Find-AndroidSdk {
    $candidates = @(
        $env:ANDROID_HOME,
        $env:ANDROID_SDK_ROOT,
        (Join-Path $env:LOCALAPPDATA "Android\Sdk"),
        "C:\Android\Sdk"
    ) | Where-Object { -not [string]::IsNullOrWhiteSpace($_) }

    foreach ($dir in $candidates) {
        if (Test-Path (Join-Path $dir "platforms")) {
            return $dir
        }
        if (Test-Path $dir) {
            return $dir
        }
    }

    return $null
}

Write-Host "=== LyricsBox APK Builder ===" -ForegroundColor Cyan

# 1. Check Node.js & npm
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
$npmCmd = Get-Command npm -ErrorAction SilentlyContinue
if (-not $nodeCmd -or -not $npmCmd) {
    Write-Host "[MISSING] Node.js / npm not found. Install Node.js 18+: winget install OpenJS.NodeJS.LTS" -ForegroundColor Red
    exit 1
}
$nodeVer = (& node -v)
Write-Host "[OK] Node.js $nodeVer" -ForegroundColor Green

# 2. Check JDK 17+ & Android SDK
$detectedJava = Find-JavaHome
$detectedSdk = Find-AndroidSdk
$missing = @()

if ($detectedJava) {
    $env:JAVA_HOME = $detectedJava
    $env:PATH = "$(Join-Path $detectedJava 'bin');$env:PATH"
    Write-Host "[OK] JDK found: $detectedJava" -ForegroundColor Green
} else {
    Write-Host "[MISSING] JDK 17+ not found (JAVA_HOME unset; only JRE or no JDK). Install: winget install EclipseAdoptium.Temurin.17.JDK" -ForegroundColor Yellow
    $missing += "JDK 17+"
}

if ($detectedSdk) {
    $env:ANDROID_HOME = $detectedSdk
    $env:ANDROID_SDK_ROOT = $detectedSdk
    Write-Host "[OK] Android SDK found: $detectedSdk" -ForegroundColor Green
} else {
    Write-Host "[MISSING] Android SDK not found in ANDROID_HOME, %LOCALAPPDATA%\Android\Sdk, or C:\Android\Sdk. Install Android Studio or Android SDK Command-line Tools." -ForegroundColor Yellow
    $missing += "Android SDK"
}

if ($missing.Count -gt 0 -and -not $ScaffoldOnly) {
    Write-Host "[BLOCKED] Cannot build APK — missing: $($missing -join ', '). Install them and re-run, or pass -ScaffoldOnly to generate the Capacitor project." -ForegroundColor Red
    exit 1
}

# 3. Scaffold Capacitor project
if (-not (Test-Path $ProjectDir)) {
    New-Item -ItemType Directory -Path $ProjectDir -Force | Out-Null
}

$wwwDir = Join-Path $ProjectDir "www"
if (-not (Test-Path $wwwDir)) {
    New-Item -ItemType Directory -Path $wwwDir -Force | Out-Null
}

$indexHtml = Join-Path $wwwDir "index.html"
if (-not (Test-Path $indexHtml)) {
    @"
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>LyricsBox</title>
  <style>
    body { margin: 0; background: #0b0b10; color: #fff; font-family: sans-serif; display: grid; place-items: center; height: 100vh; text-align: center; }
    a { color: #1db954; }
  </style>
</head>
<body>
  <div>
    <h2>LyricsBox</h2>
    <p>Connecting to <a href="$ServerUrl">$ServerUrl</a>...</p>
  </div>
</body>
</html>
"@ | Set-Content -Path $indexHtml -Encoding UTF8
}

Push-Location $ProjectDir
try {
    if (-not (Test-Path (Join-Path $ProjectDir "package.json"))) {
        Write-Host "Initializing npm project in $ProjectDir..." -ForegroundColor Cyan
        & npm init -y | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "npm init failed" }
    }

    if (-not (Test-Path (Join-Path $ProjectDir "node_modules\@capacitor\android"))) {
        Write-Host "Installing @capacitor/core, @capacitor/cli, @capacitor/android..." -ForegroundColor Cyan
        & npm install @capacitor/core @capacitor/cli @capacitor/android
        if ($LASTEXITCODE -ne 0) { throw "npm install @capacitor packages failed" }
    }

    $capConfigPath = Join-Path $ProjectDir "capacitor.config.json"
    $capConfig = [ordered]@{
        appId   = "com.lyricbox.app"
        appName = "LyricsBox"
        webDir  = "www"
        server  = [ordered]@{
            url       = $ServerUrl
            cleartext = $true
        }
        android = [ordered]@{
            allowMixedContent = $true
        }
    }
    $capConfig | ConvertTo-Json -Depth 4 | Set-Content -Path $capConfigPath -Encoding UTF8
    Write-Host "[OK] Wrote capacitor.config.json -> $ServerUrl (cleartext: true)" -ForegroundColor Green

    $androidDir = Join-Path $ProjectDir "android"
    if (-not (Test-Path $androidDir)) {
        Write-Host "Adding Android platform..." -ForegroundColor Cyan
        & npx cap add android
        if ($LASTEXITCODE -ne 0) { throw "npx cap add android failed" }
    }

    # Ensure cleartext HTTP traffic is permitted in AndroidManifest.xml
    $manifestPath = Join-Path $androidDir "app\src\main\AndroidManifest.xml"
    if (Test-Path $manifestPath) {
        $manifest = Get-Content -Path $manifestPath -Raw -Encoding UTF8
        if ($manifest -notmatch "usesCleartextTraffic") {
            $manifest = $manifest -replace "<application(\s+)", "<application`r`n        android:usesCleartextTraffic=`"true`"`$1"
            Set-Content -Path $manifestPath -Value $manifest -Encoding UTF8 -NoNewline
            Write-Host "[OK] Enabled android:usesCleartextTraffic=`"true`" in AndroidManifest.xml" -ForegroundColor Green
        }
    }

    if ($ScaffoldOnly) {
        Write-Host "[DONE] Capacitor Android project scaffolded at: $ProjectDir" -ForegroundColor Green
        exit 0
    }

    Write-Host "Syncing Capacitor Android project..." -ForegroundColor Cyan
    & npx cap sync android
    if ($LASTEXITCODE -ne 0) { throw "npx cap sync android failed" }

    # Write local.properties so Gradle finds the Android SDK reliably
    $localPropsPath = Join-Path $androidDir "local.properties"
    $escapedSdk = $detectedSdk -replace "\\", "/"
    "sdk.dir=$escapedSdk" | Set-Content -Path $localPropsPath -Encoding ASCII

    Write-Host "Building app-debug.apk with Gradle..." -ForegroundColor Cyan
    Push-Location $androidDir
    try {
        & .\gradlew.bat assembleDebug
        if ($LASTEXITCODE -ne 0) { throw "gradlew assembleDebug failed" }
    } finally {
        Pop-Location
    }

    $apkPath = Join-Path $androidDir "app\build\outputs\apk\debug\app-debug.apk"
    if (Test-Path $apkPath) {
        Write-Host "[DONE] APK built successfully: $apkPath" -ForegroundColor Green
    } else {
        throw "Build finished but app-debug.apk was not found at $apkPath"
    }
} finally {
    Pop-Location
}

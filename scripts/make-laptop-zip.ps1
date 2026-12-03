# Builds a self-contained Windows zip you can copy to another PC / USB stick.
# Includes: app code, node_modules, built UI, offline Balatro pack, start-hub.bat
# Optionally bundles portable Node if present.

$ErrorActionPreference = "Stop"
$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $root

$nodeDir = "C:\Users\leosh\AppData\Local\node-portable\node-v22.20.0-win-x64"
if (Test-Path "$nodeDir\node.exe") {
  $env:Path = "$nodeDir;" + $env:Path
}

Write-Host "Ensuring deps + UI build..."
if (-not (Test-Path "node_modules")) { npm install --ignore-scripts }
if (-not (Test-Path "client\node_modules")) { Push-Location client; npm install; Pop-Location }
if (-not (Test-Path "public\index.html")) { npm run build --prefix client }

if (-not (Test-Path "data\balatro\play.html")) {
  Write-Host "Packing offline Balatro..."
  node scripts\pack-balatro.mjs
}

$stamp = Get-Date -Format "yyyyMMdd-HHmm"
$outDir = Join-Path $env:USERPROFILE "Desktop\school-game-hub-laptop-$stamp"
$zipPath = "$outDir.zip"
if (Test-Path $outDir) { Remove-Item -Recurse -Force $outDir }
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

Write-Host "Copying project (this can take a minute)..."
$exclude = @(
  "\.git\\",
  "\\data\\pglite\\",
  "\\data\\school-hub\.sqlite",
  "\\data\\gate\.secret",
  "\\data\\passwords\.txt",
  "\\client\\dist\\",
  "\\node_modules\\@turbowarp\\packager\\\.packager-cache\\",
  "\\agent-transcripts\\",
  "\\terminals\\"
)

function ShouldSkip($full) {
  $n = $full.Replace("/", "\")
  foreach ($e in $exclude) {
    if ($n -match $e) { return $true }
  }
  return $false
}

$files = Get-ChildItem -Path $root -Recurse -File -Force | Where-Object {
  -not (ShouldSkip $_.FullName)
}

foreach ($f in $files) {
  $rel = $f.FullName.Substring($root.Path.Length).TrimStart("\")
  $dest = Join-Path $outDir $rel
  $destParent = Split-Path $dest -Parent
  if (-not (Test-Path $destParent)) { New-Item -ItemType Directory -Force -Path $destParent | Out-Null }
  Copy-Item -LiteralPath $f.FullName -Destination $dest -Force
}

# Bundle portable Node if available so the other laptop needs zero installs.
$portableSrc = $null
if (Test-Path (Join-Path $root "portable-node\node.exe")) {
  $portableSrc = Join-Path $root "portable-node"
} elseif (Test-Path "$nodeDir\node.exe") {
  $portableSrc = $nodeDir
}
if ($portableSrc) {
  Write-Host "Bundling portable Node from $portableSrc ..."
  $portableDest = Join-Path $outDir "portable-node"
  New-Item -ItemType Directory -Force -Path $portableDest | Out-Null
  Copy-Item -Path (Join-Path $portableSrc "*") -Destination $portableDest -Recurse -Force
}

Copy-Item (Join-Path $root "HOST.bat") (Join-Path $outDir "HOST.bat") -Force
Copy-Item (Join-Path $root "HOST-PUBLIC.bat") (Join-Path $outDir "HOST-PUBLIC.bat") -Force
Copy-Item (Join-Path $root "start-hub.bat") (Join-Path $outDir "start-hub.bat") -Force
Copy-Item (Join-Path $root "LAPTOP-HOST.md") (Join-Path $outDir "READ-ME-FIRST.txt") -Force -ErrorAction SilentlyContinue

$book = Join-Path $outDir "passwords-usernames"
New-Item -ItemType Directory -Force -Path $book | Out-Null
@(
  "HOST ONLY — passwords appear here as people create accounts / log in on this laptop.",
  "Open accounts.txt after someone signs up.",
  "",
  "username | password",
  "-------------------",
  ""
) | Set-Content -Path (Join-Path $book "accounts.txt") -Encoding UTF8
"Open accounts.txt for username | password pairs." | Set-Content -Path (Join-Path $book "README.txt") -Encoding UTF8
"{}" | Set-Content -Path (Join-Path $book "accounts.json") -Encoding UTF8

Write-Host "Zipping to $zipPath ..."
if (Test-Path $zipPath) { Remove-Item -Force $zipPath }
Compress-Archive -Path (Join-Path $outDir "*") -DestinationPath $zipPath -CompressionLevel Optimal
Write-Host "Done."
Write-Host "Folder: $outDir"
Write-Host "Zip:    $zipPath"

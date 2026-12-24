$ErrorActionPreference = "Stop"

$SdkDir = Join-Path $env:LOCALAPPDATA "Android\Sdk"
$PlatformJar = Join-Path $SdkDir "platforms\android-37.0\android.jar"
$BuildToolsDir = Join-Path $SdkDir "build-tools\36.0.0"
if (-not (Test-Path $BuildToolsDir)) {
  $BuildToolsDir = Join-Path $SdkDir "build-tools\37.0.0"
}

$Aapt2 = Join-Path $BuildToolsDir "aapt2.exe"
$D8 = Join-Path $BuildToolsDir "d8.bat"
$ZipAlign = Join-Path $BuildToolsDir "zipalign.exe"
$ApkSigner = Join-Path $BuildToolsDir "apksigner.bat"

$JdkBin = "C:\Program Files\Java\jdk-21.0.10\bin"
$Javac = Join-Path $JdkBin "javac.exe"
$Keytool = Join-Path $JdkBin "keytool.exe"

$ProjectDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$AssetsDir = Join-Path $ProjectDir "assets"
$BuildDir = Join-Path $ProjectDir "build"
$CompiledRes = Join-Path $BuildDir "res_compiled"
$GenDir = Join-Path $BuildDir "gen"
$ClassesDir = Join-Path $BuildDir "classes"
$DexDir = Join-Path $BuildDir "dex"
$KeystorePath = Join-Path $ProjectDir "rwn-release.jks"
$KeystorePropsPath = Join-Path $ProjectDir "keystore.properties"
if ($env:RWN_KEYSTORE_PASS) {
  $KeystorePass = $env:RWN_KEYSTORE_PASS
} elseif (Test-Path $KeystorePropsPath) {
  $KeystorePass = (Get-Content $KeystorePropsPath | Where-Object { $_ -like "storePass=*" } | Select-Object -First 1) -replace "^storePass=", ""
} else {
  $Bytes = New-Object byte[] 18
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($Bytes)
  $KeystorePass = [Convert]::ToBase64String($Bytes) -replace "[^a-zA-Z0-9]", "x"
  "storePass=$KeystorePass" | Out-File -FilePath $KeystorePropsPath -Encoding ascii
}
$KeyAlias = "rwnkey"

# Clean build directory
if (Test-Path $BuildDir) { Remove-Item -Recurse -Force $BuildDir }
New-Item -ItemType Directory -Force -Path $CompiledRes, $GenDir, $ClassesDir, $DexDir | Out-Null

Write-Host "1/6 Compiling Android resources (aapt2 compile)..."
& $Aapt2 compile --dir (Join-Path $ProjectDir "res") -o (Join-Path $CompiledRes "resources.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Write-Host "2/6 Linking resources, bundling assets, and generating R.java (aapt2 link)..."
$UnalignedApk = Join-Path $BuildDir "app-unaligned.apk"
& $Aapt2 link `
  -I $PlatformJar `
  --manifest (Join-Path $ProjectDir "AndroidManifest.xml") `
  -A $AssetsDir `
  -o $UnalignedApk `
  --java $GenDir `
  --auto-add-overlay `
  (Join-Path $CompiledRes "resources.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host "3/6 Compiling Java source files (javac)..."
$JavaFiles = @()
$JavaFiles += Get-ChildItem -Recurse -Filter "*.java" -Path $GenDir | Select-Object -ExpandProperty FullName
$JavaFiles += Get-ChildItem -Recurse -Filter "*.java" -Path (Join-Path $ProjectDir "src") | Select-Object -ExpandProperty FullName

& $Javac -encoding UTF-8 -source 17 -target 17 -classpath $PlatformJar -d $ClassesDir $JavaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Host "4/6 Converting bytecode to DEX (d8)..."
$ClassFiles = Get-ChildItem -Recurse -Filter "*.class" -Path $ClassesDir | Select-Object -ExpandProperty FullName
& $D8 --lib $PlatformJar --min-api 24 --output $DexDir $ClassFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

# Add classes.dex to the APK archive using .NET ZipFile
Write-Host "5/6 Packaging classes.dex and aligning APK (zipalign)..."
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$Zip = [System.IO.Compression.ZipFile]::Open($UnalignedApk, [System.IO.Compression.ZipArchiveMode]::Update)
[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($Zip, (Join-Path $DexDir "classes.dex"), "classes.dex", [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
$Zip.Dispose()

$AlignedApk = Join-Path $BuildDir "app-aligned.apk"
& $ZipAlign -f -p 4 $UnalignedApk $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

# Generate signing keystore once (keep locally for future updates with same signature)
if (-not (Test-Path $KeystorePath)) {
  Write-Host "Generating release signing keystore..."
  & $Keytool -genkeypair `
    -keystore $KeystorePath `
    -storepass $KeystorePass `
    -keypass $KeystorePass `
    -alias $KeyAlias `
    -keyalg RSA `
    -keysize 2048 `
    -validity 10000 `
    -dname "CN=RWN Tech, OU=Mobile, O=RWN Tech, L=Cairo, S=Cairo, C=EG"
  if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

$RepoRoot = Split-Path -Parent $ProjectDir
$FinalApk = Join-Path $RepoRoot "RWN-Teacher-OS.apk"
$PublicDownloadsDir = Join-Path $RepoRoot "public\downloads"
$PublicApk = Join-Path $PublicDownloadsDir "RWN-Teacher-OS.apk"

Write-Host "6/6 Signing and verifying APK (apksigner)..."
& $ApkSigner sign `
  --ks $KeystorePath `
  --ks-pass "pass:$KeystorePass" `
  --key-pass "pass:$KeystorePass" `
  --ks-key-alias $KeyAlias `
  --v1-signing-enabled true `
  --v2-signing-enabled true `
  --v3-signing-enabled true `
  --out $FinalApk `
  $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed" }

& $ApkSigner verify --verbose $FinalApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }

New-Item -ItemType Directory -Force -Path $PublicDownloadsDir | Out-Null
Copy-Item -Force $FinalApk $PublicApk

$Info = Get-Item $FinalApk
Write-Host "SUCCESS: Built signed APK at $FinalApk and copied to $PublicApk ($([math]::Round($Info.Length / 1KB, 1)) KB)"

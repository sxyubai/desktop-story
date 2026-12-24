# Run from any location with PowerShell 7. Only the build needs the WebView2 SDK.
[CmdletBinding()]
param([switch] $Engine, [switch] $ExportLogo)
$ErrorActionPreference='Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$out = Join-Path $root 'film/out/studio/xm-build'
$bin = Join-Path $root 'film/tools/bin/Xingmang'
$null=New-Item -ItemType Directory -Path $out,$bin -Force
$zip = Join-Path $out 'sdk.zip'
if (-not (Test-Path -LiteralPath $zip)) {
    Invoke-WebRequest -Uri 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2365.46/microsoft.web.webview2.1.0.2365.46.nupkg' -OutFile $zip
}
if ((Get-FileHash -LiteralPath $zip).Hash -ne '1B0146D842344B8462520FB38AD8EFF46E52031C19B955376C227BEC619FAEFD') {
    throw 'SDK checksum mismatch'
}
Expand-Archive -LiteralPath $zip -DestinationPath "$out/sdk" -Force
$libs = @('lib/net45/Microsoft.Web.WebView2.Core.dll','lib/net45/Microsoft.Web.WebView2.WinForms.dll',
          'runtimes/win-x64/native/WebView2Loader.dll','LICENSE.txt','NOTICE.txt')
foreach ($file in $libs) { Copy-Item -LiteralPath "$out/sdk/$file" -Destination $bin -Force }

# Export the actual workbench mark. Ordinary builds use the checked-in multi-size ICO.
$brand = Join-Path $root 'film/engine/brand'
if ($ExportLogo -or !(Test-Path -LiteralPath "$brand/星茫.ico")) {
    $driver = Join-Path $bin 'engine/_internal/playwright/driver'
    if (!(Test-Path -LiteralPath "$driver/node.exe")) {
        $driver = python -c "from pathlib import Path; import playwright; print(Path(playwright.__file__).parent / 'driver')"
    }
    & "$driver/node.exe" "$PSScriptRoot/workbench/export_logo.cjs" "$driver/package" $brand $out
    if ($LASTEXITCODE) { throw 'Logo export failed' }
}
Copy-Item -LiteralPath "$brand/星茫.ico" -Destination "$out/Xingmang.ico" -Force
$compiler = "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe"
# Keep the picker and its host views together in the native release. --source
# still reads the working tree so designers can iterate without compiling.
$views = foreach ($view in 'gpt_view','codex_view','codex_effort') {
    foreach ($ext in 'js','css') {
        "/resource:$root\film\site\ping\$view.$ext,view.$view.$ext"
    }
}
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 "/win32icon:$out\Xingmang.ico" "/out:$root\星茫桌面引擎.exe" @views /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll "/reference:$bin\Microsoft.Web.WebView2.Core.dll" "/reference:$bin\Microsoft.Web.WebView2.WinForms.dll" "$PSScriptRoot\workbench\Window.cs"
if ($LASTEXITCODE) { throw 'WinForms build failed' }
if ($Engine) {
    python -m PyInstaller --clean --noconfirm --log-level WARN --name engine --distpath $bin --workpath "$out/freeze" --specpath $out --onedir --console --exclude-module tkinter --exclude-module matplotlib --exclude-module pandas --exclude-module scipy --exclude-module IPython --exclude-module torch --exclude-module notebook --exclude-module PyQt5 --exclude-module PySide6 "$PSScriptRoot/workbench.py"
    if ($LASTEXITCODE) { throw 'Python runtime build failed' }
}
Write-Output "$root/星茫桌面引擎.exe"

$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
python bundle.py
if ($LASTEXITCODE) { throw 'Bundling failed' }
$compiler = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$lib = if ($env:WEBVIEW2_SDK) { $env:WEBVIEW2_SDK } else { 'C:\Program Files\Microsoft Office\root\Office16\ADDINS\Microsoft Power Query for Excel Integrated\bin' }
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /win32icon:build\mung.ico /out:build\Godsaengmung.exe /resource:build\assets\index.html,Quiz "/r:$lib\Microsoft.Web.WebView2.WinForms.dll" "/r:$lib\Microsoft.Web.WebView2.Core.dll" /r:Microsoft.CSharp.dll App.cs
if ($LASTEXITCODE) {throw 'Compilation failed'}

} finally { Pop-Location }

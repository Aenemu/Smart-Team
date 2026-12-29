param([string]$OutputPath="Smart-Team-1.5.14.exe")
$ErrorActionPreference="Stop"
$out=$ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputPath)
$oldPath=$env:Path
$oldFlags=$env:CARGO_ENCODED_RUSTFLAGS
Push-Location $PSScriptRoot
try {
    if (!(Get-Command rc.exe -ErrorAction SilentlyContinue)) {
        $rc=Get-Item "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\rc.exe" | Sort-Object FullName -Descending | Select-Object -First 1
        if(!$rc){throw "Install Windows SDK (rc.exe)"}
        $env:Path=$rc.DirectoryName+";"+$env:Path
    }
    $homeDir=if($env:CARGO_HOME){$env:CARGO_HOME}else{Join-Path $HOME '.cargo'}
    $env:CARGO_ENCODED_RUSTFLAGS=@('-C','target-feature=+crt-static',"--remap-path-prefix=$homeDir=/cargo","--remap-path-prefix=$PSScriptRoot=/smart-team","--remap-path-prefix=$HOME=/user") -join [char]31
    cargo build --locked --release
    if ($LASTEXITCODE){throw "Rust build failed"}
    $target=if($env:CARGO_TARGET_DIR){$env:CARGO_TARGET_DIR}else{'target'}
    Copy-Item -LiteralPath (Join-Path $target 'release\smart-team.exe') -Destination $out
} finally {
    $env:Path=$oldPath
    $env:CARGO_ENCODED_RUSTFLAGS=$oldFlags
    Pop-Location
}

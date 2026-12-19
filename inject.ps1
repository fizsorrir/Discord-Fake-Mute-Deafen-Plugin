$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'Discord Fake Mute/Deafen Plugin Injector'

$ScriptDir = if ($env:FV_INJECTOR_DIR) { $env:FV_INJECTOR_DIR.TrimEnd('\') } else { Split-Path -Parent $MyInvocation.MyCommand.Path }
$PluginsSource = @(Get-ChildItem -LiteralPath $ScriptDir -Filter '*.plugin.js' -File -ErrorAction SilentlyContinue | Sort-Object Name)

function Write-Banner {
    Clear-Host
    Write-Host ''
    Write-Host '  ================================================' -ForegroundColor DarkCyan
    Write-Host '   Discord Fake Mute/Deafen Plugin Injector' -ForegroundColor Cyan
    Write-Host '   by btc' -ForegroundColor DarkGray
    Write-Host '  ================================================' -ForegroundColor DarkCyan
    Write-Host ''
    Write-Host '  Installs BetterDiscord plugins for Discord desktop builds.' -ForegroundColor Gray
    Write-Host '  Supports Stable, Canary, PTB, Development, Portable,' -ForegroundColor Gray
    Write-Host '  and newer Discord desktop builds (including Rust-based builds).' -ForegroundColor Gray
    Write-Host ''
}

function Get-DiscordTargets {
    $local = $env:LOCALAPPDATA
    $roaming = $env:APPDATA
    $bdPlugins = Join-Path $roaming 'BetterDiscord\plugins'

    return @(
        [pscustomobject]@{
            Key         = 'stable'
            Name        = 'Discord Stable'
            InstallRoot = Join-Path $local 'Discord'
            ProcessName = 'Discord'
            BdPlugins   = $bdPlugins
        }
        [pscustomobject]@{
            Key         = 'canary'
            Name        = 'Discord Canary'
            InstallRoot = Join-Path $local 'DiscordCanary'
            ProcessName = 'DiscordCanary'
            BdPlugins   = $bdPlugins
        }
        [pscustomobject]@{
            Key         = 'ptb'
            Name        = 'Discord PTB'
            InstallRoot = Join-Path $local 'DiscordPTB'
            ProcessName = 'DiscordPTB'
            BdPlugins   = $bdPlugins
        }
        [pscustomobject]@{
            Key         = 'dev'
            Name        = 'Discord Development'
            InstallRoot = Join-Path $local 'DiscordDevelopment'
            ProcessName = 'DiscordDevelopment'
            BdPlugins   = $bdPlugins
        }
    )
}

function Test-DiscordInstall([string]$root) {
    if ([string]::IsNullOrWhiteSpace($root)) { return $false }
    if (-not (Test-Path -LiteralPath $root)) { return $false }

    $exe = Get-ChildItem -LiteralPath $root -Filter '*.exe' -File -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match '^Discord' } |
        Select-Object -First 1

    $app = Get-ChildItem -LiteralPath $root -Directory -Filter 'app-*' -ErrorAction SilentlyContinue |
        Select-Object -First 1

    return ($null -ne $exe -or $null -ne $app)
}

function Get-InstallStatus([object]$target) {
    if (Test-DiscordInstall $target.InstallRoot) {
        $app = Get-ChildItem -LiteralPath $target.InstallRoot -Directory -Filter 'app-*' -ErrorAction SilentlyContinue |
            Sort-Object Name -Descending |
            Select-Object -First 1
        if ($app) { return "found ($($app.Name))" }
        return 'found'
    }
    return 'not found'
}

function Ensure-Dir([string]$path) {
    if (-not (Test-Path -LiteralPath $path)) {
        New-Item -ItemType Directory -Path $path -Force | Out-Null
    }
}

function Get-BetterDiscordStatus([string]$bdPluginsPath) {
    $bdRoot = Split-Path -Parent $bdPluginsPath
    if (Test-Path -LiteralPath $bdRoot) { return 'BetterDiscord folder found' }
    return 'BetterDiscord folder not found (plugins will still be copied)'
}

function Install-Plugins([object[]]$targets) {
    if (-not $PluginsSource -or $PluginsSource.Count -eq 0) {
        Write-Host ''
        Write-Host '  [!] No .plugin.js files found next to this injector.' -ForegroundColor Yellow
        Write-Host "      Folder: $ScriptDir" -ForegroundColor DarkGray
        return
    }

    $bd = Join-Path $env:APPDATA 'BetterDiscord\plugins'
    Ensure-Dir $bd

    Write-Host ''
    Write-Host '  Plugins to install:' -ForegroundColor Cyan
    foreach ($p in $PluginsSource) {
        Write-Host "   - $($p.Name)" -ForegroundColor White
    }

    Write-Host ''
    Write-Host '  BetterDiscord plugins folder:' -ForegroundColor Cyan
    Write-Host "   $bd" -ForegroundColor DarkGray
    Write-Host "   $(Get-BetterDiscordStatus $bd)" -ForegroundColor DarkGray

    Write-Host ''
    foreach ($p in $PluginsSource) {
        $dest = Join-Path $bd $p.Name
        Copy-Item -LiteralPath $p.FullName -Destination $dest -Force
        Write-Host "  [+] Installed: $($p.Name)" -ForegroundColor Green
    }

    Write-Host ''
    Write-Host '  Selected Discord targets:' -ForegroundColor Cyan
    foreach ($t in $targets) {
        $status = Get-InstallStatus $t
        $color = if ($status -like 'found*') { 'Green' } else { 'Yellow' }
        Write-Host "   - $($t.Name): $status" -ForegroundColor $color
        if ($status -like 'found*') {
            Write-Host "     Install: $($t.InstallRoot)" -ForegroundColor DarkGray
        }
    }

    Write-Host ''
    Write-Host '  Done. BetterDiscord loads plugins from the shared plugins folder.' -ForegroundColor Green
    Write-Host '  If BetterDiscord is installed on the selected Discord build, restart Discord and enable the plugin.' -ForegroundColor Gray
}

function Install-ToPortable {
    Write-Host ''
    $path = Read-Host '  Enter Discord portable/custom path (folder or Discord.exe)'
    if ([string]::IsNullOrWhiteSpace($path)) { return }

    $path = $path.Trim('"').Trim()
    if (Test-Path -LiteralPath $path -PathType Leaf) {
        $path = Split-Path -Parent $path
    }

    if (-not (Test-Path -LiteralPath $path)) {
        Write-Host '  [!] Path not found.' -ForegroundColor Red
        return
    }

    $name = Split-Path -Leaf $path
    $proc = $null
    $exe = Get-ChildItem -LiteralPath $path -Filter '*.exe' -File -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match '^Discord' } |
        Select-Object -First 1
    if ($exe) { $proc = [System.IO.Path]::GetFileNameWithoutExtension($exe.Name) }

    $fake = [pscustomobject]@{
        Key         = 'portable'
        Name        = "Discord Portable/Custom ($name)"
        InstallRoot = $path
        ProcessName = $proc
        BdPlugins   = (Join-Path $env:APPDATA 'BetterDiscord\plugins')
    }

    Install-Plugins @($fake)
    Ask-Restart @($fake)
}

function Ask-Restart([object[]]$targets) {
    $running = @()
    foreach ($t in $targets) {
        if ([string]::IsNullOrWhiteSpace($t.ProcessName)) { continue }
        $p = Get-Process -Name $t.ProcessName -ErrorAction SilentlyContinue
        if ($p) { $running += $t }
    }

    if ($running.Count -eq 0) { return }

    Write-Host ''
    $ans = Read-Host '  Close selected running Discord now? (Y/N)'
    if ($ans -notmatch '^(y|yes)$') { return }

    foreach ($t in $running) {
        try {
            Get-Process -Name $t.ProcessName -ErrorAction SilentlyContinue |
                Stop-Process -Force -ErrorAction SilentlyContinue
            Write-Host "  [+] Closed: $($t.Name)" -ForegroundColor Green
        } catch {
            Write-Host "  [!] Could not close: $($t.Name)" -ForegroundColor Yellow
        }
    }

    Write-Host '  Reopen Discord manually to load the plugin.' -ForegroundColor Gray
}

function Pause-Continue {
    Write-Host ''
    Read-Host '  Press Enter to continue' | Out-Null
}

function Show-Menu {
    $targets = Get-DiscordTargets

    while ($true) {
        Write-Banner

        if ($PluginsSource -and $PluginsSource.Count -gt 0) {
            Write-Host "  Found $($PluginsSource.Count) plugin(s) in injector folder:" -ForegroundColor DarkGray
            foreach ($p in $PluginsSource) {
                Write-Host "   - $($p.Name)" -ForegroundColor DarkGray
            }
        } else {
            Write-Host '  No .plugin.js files found in injector folder.' -ForegroundColor Yellow
        }

        Write-Host ''
        Write-Host '  Select target:' -ForegroundColor White

        for ($i = 0; $i -lt $targets.Count; $i++) {
            $t = $targets[$i]
            $status = Get-InstallStatus $t
            $label = "  [$($i + 1)] $($t.Name) ($status)"
            if ($status -like 'found*') {
                Write-Host $label -ForegroundColor Gray
            } else {
                Write-Host $label -ForegroundColor DarkGray
            }
        }

        Write-Host '  [5] Discord Portable / Custom path' -ForegroundColor Gray
        Write-Host '  [6] All detected Discord installs' -ForegroundColor Gray
        Write-Host '  [0] Exit' -ForegroundColor Gray
        Write-Host ''

        $choice = Read-Host '  Choice'
        switch ($choice) {
            '1' {
                Install-Plugins @($targets[0])
                Ask-Restart @($targets[0])
                Pause-Continue
            }
            '2' {
                Install-Plugins @($targets[1])
                Ask-Restart @($targets[1])
                Pause-Continue
            }
            '3' {
                Install-Plugins @($targets[2])
                Ask-Restart @($targets[2])
                Pause-Continue
            }
            '4' {
                Install-Plugins @($targets[3])
                Ask-Restart @($targets[3])
                Pause-Continue
            }
            '5' {
                Install-ToPortable
                Pause-Continue
            }
            '6' {
                $found = @($targets | Where-Object { Test-DiscordInstall $_.InstallRoot })
                if ($found.Count -eq 0) {
                    Write-Host ''
                    Write-Host '  [!] No Discord installs detected. Use option 5 for a custom/portable path.' -ForegroundColor Yellow
                } else {
                    Install-Plugins $found
                    Ask-Restart $found
                }
                Pause-Continue
            }
            '0' { return }
            default { }
        }
    }
}

try {
    Show-Menu
} catch {
    Write-Host ''
    Write-Host "  [ERROR] $($_.Exception.Message)" -ForegroundColor Red
    Write-Host ''
    Read-Host '  Press Enter to exit' | Out-Null
}

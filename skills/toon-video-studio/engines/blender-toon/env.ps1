# Portable Windows PowerShell environment helper for Engine A (blender-toon).
# Sourced automatically by toon_look.ps1 / toon_pass.ps1 / toon_render_all.ps1.

# Verify ffmpeg on PATH (optional: set $env:TOON_FFMPEG_BIN to a custom bin directory)
if ($env:TOON_FFMPEG_BIN -and (Test-Path $env:TOON_FFMPEG_BIN) -and ($env:PATH -notlike "*$($env:TOON_FFMPEG_BIN)*")) {
    $env:PATH = "$($env:TOON_FFMPEG_BIN);" + $env:PATH
}

# Auto-detect Blender 5.x (set $env:TOON_BLENDER beforehand if you placed portable Blender elsewhere)
if (-not $env:TOON_BLENDER -or -not (Test-Path $env:TOON_BLENDER)) {
    $candidates = @(
        "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe",
        "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe",
        "C:\Program Files\Blender Foundation\Blender 5.0\blender.exe",
        "$env:LOCALAPPDATA\Programs\Blender Foundation\Blender 5.2\blender.exe"
    )
    $found = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $found) {
        $cmd = Get-Command blender -ErrorAction SilentlyContinue
        if ($cmd) { $found = $cmd.Source }
    }
    if ($found) { $env:TOON_BLENDER = $found }
}
"reel env ready"

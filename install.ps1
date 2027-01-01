<#
.SYNOPSIS
    Installs all 10 My-Skills packages globally so you can invoke them with slash commands (/).

.DESCRIPTION
    Copies all ten skill packages (/ytb-research, /youtube-agent, /rea-video, /style-short,
    /toon-video-studio, /hyperframes, /gsap-skills, /openmontage, /plan-critique, and
    /my-past-experiments) into your agent's global skills directory (Antigravity
    ~/.gemini/config/skills by default) and sets up isolated Python virtual environments for the
    measurement, audio DSP, and rater tools.

.PARAMETER Target
    Where to install the skills: antigravity (default), claude, cursor, agents, or all.

.PARAMETER SkipPython
    Install skill files only without creating Python virtual environments or running pip install.

.PARAMETER WithReaCli
    Also install the optional `rea-video` 11-class production forensics CLI from GitHub into rea-video/.venv.

.PARAMETER WithModels
    Pre-download local AI models (Whisper medium, AST, CLAP, Demucs, YuNet) via doctor.py --fetch-models.

.EXAMPLE
    .\install.ps1
.EXAMPLE
    .\install.ps1 -Target all -WithReaCli
.EXAMPLE
    .\install.ps1 -SkipPython
#>
[CmdletBinding()]
param(
    [ValidateSet("antigravity", "claude", "cursor", "agents", "all")]
    [string]$Target = "antigravity",
    [switch]$SkipPython,
    [switch]$WithReaCli,
    [switch]$WithModels
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$SkillsSrc = Join-Path $RepoRoot "skills"
$SkillNames = @(
    "roblox-aura-studio",
    "roblox-animations",
    "roblox-thumbnails",
    "intelfy-vfx",
    "rea-video",
    "style-short",
    "toon-video-studio",
    "3d-scene-life",
    "camera-choreography",
    "felt-chibi-characters",
    "felt-brick-diorama-lab",
    "threejs-scene-director",
    "ytb-research",
    "youtube-agent",
    "gsap-skills",
    "hyperframes",
    "openmontage",
    "plan-critique",
    "My Best Practice",
    "My Past Experiments"
)

function Write-Step($msg) {
    Write-Host "`n==> $msg" -ForegroundColor Cyan
}

function Write-Ok($msg) {
    Write-Host "  [OK] $msg" -ForegroundColor Green
}

function Write-Warn($msg) {
    Write-Host "  [WARN] $msg" -ForegroundColor Yellow
}

function Resolve-TargetDirs([string]$t) {
    $map = @{
        "antigravity" = Join-Path $HOME ".gemini\config\skills"
        "claude"      = Join-Path $HOME ".claude\skills"
        "cursor"      = Join-Path $HOME ".cursor\skills"
        "agents"      = Join-Path $HOME ".agents\skills"
    }
    if ($t -eq "all") {
        return @($map["antigravity"], $map["claude"], $map["cursor"], $map["agents"])
    }
    return @($map[$t])
}

Write-Step "Checking system prerequisites"
$pyCmd = Get-Command python -ErrorAction SilentlyContinue
if (-not $pyCmd) { $pyCmd = Get-Command py -ErrorAction SilentlyContinue }
if ($pyCmd) { Write-Ok "Python: $($pyCmd.Source)" } else { Write-Warn "Python 3.11/3.12 not found on PATH (needed for measurement, DSP audio & rater scripts)." }

$ffCmd = Get-Command ffmpeg -ErrorAction SilentlyContinue
if ($ffCmd) { Write-Ok "FFmpeg: $($ffCmd.Source)" } else { Write-Warn "FFmpeg not found on PATH. Install via: winget install Gyan.FFmpeg" }

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCmd) { Write-Ok "Node.js: $($nodeCmd.Source)" } else { Write-Warn "Node.js 18+ not found on PATH (needed for Remotion + Three.js rendering & Sculta)." }

$uvCmd = Get-Command uv -ErrorAction SilentlyContinue

$TargetDirs = Resolve-TargetDirs $Target
foreach ($destRoot in $TargetDirs) {
    Write-Step "Installing skills into $destRoot"
    New-Item -ItemType Directory -Force $destRoot | Out-Null
    foreach ($name in $SkillNames) {
        $srcDir = Join-Path $SkillsSrc $name
        $dstDir = Join-Path $destRoot $name
        New-Item -ItemType Directory -Force $dstDir | Out-Null
        # Mirror files while preserving any existing .venv or node_modules inside destination
        $null = robocopy $srcDir $dstDir /E /XD .venv node_modules __pycache__ .git out work /XF *.pyc
        if ($LASTEXITCODE -ge 8) {
            throw "Failed copying skill '$name' to '$dstDir' (robocopy exit code $LASTEXITCODE)."
        }
        Write-Ok "/$name -> $dstDir"
    }
}

$PrimaryRoot = $TargetDirs[0]

if (-not $SkipPython) {
    if (-not $pyCmd -and -not $uvCmd) {
        Write-Warn "Skipping Python venv setup because neither 'python' nor 'uv' is installed."
    } else {
        # 1. rea-video venv (shared by /rea-video, /style-short, and /ytb-research)
        $reaDir = Join-Path $PrimaryRoot "rea-video"
        $ytbDir = Join-Path $PrimaryRoot "ytb-research"
        $reaVenv = Join-Path $reaDir ".venv"
        $reaPy = Join-Path $reaVenv "Scripts\python.exe"
        Write-Step "Setting up shared Python venv for /rea-video, /style-short & /ytb-research"
        if (-not (Test-Path $reaPy)) {
            if ($uvCmd) {
                & uv venv --python 3.12 $reaVenv
            } else {
                & $pyCmd.Source -m venv $reaVenv
            }
        }
        $reqRea = Join-Path $reaDir "scripts\requirements.txt"
        $reqYtb = Join-Path $ytbDir "requirements.txt"
        if ($uvCmd) {
            & uv pip install --python $reaPy -r $reqRea
            & uv pip install --python $reaPy -r $reqYtb
            & uv pip install --python $reaPy --no-deps rapidocr_onnxruntime
        } else {
            & $reaPy -m pip install --upgrade pip
            & $reaPy -m pip install -r $reqRea
            & $reaPy -m pip install -r $reqYtb
            & $reaPy -m pip install --no-deps rapidocr_onnxruntime
        }
        if ($WithReaCli) {
            Write-Step "Installing optional rea-video 11-class forensics CLI"
            & $reaPy -m pip install "git+https://github.com/JuneYaooo/rea-video.git"
        }
        Write-Ok "rea-video Python environment ready: $reaPy"

        if ($WithModels) {
            Write-Step "Pre-downloading local AI models via doctor.py --fetch-models"
            & $reaPy -I (Join-Path $reaDir "scripts\doctor.py") --fetch-models
        }

        # 2. toon-video-studio venv
        $toonDir = Join-Path $PrimaryRoot "toon-video-studio"
        $toonVenv = Join-Path $toonDir ".venv"
        $toonPy = Join-Path $toonVenv "Scripts\python.exe"
        Write-Step "Setting up Python venv for /toon-video-studio"
        if (-not (Test-Path $toonPy)) {
            if ($uvCmd) {
                & uv venv --python 3.12 $toonVenv
            } else {
                & $pyCmd.Source -m venv $toonVenv
            }
        }
        $reqToon = Join-Path $toonDir "requirements.txt"
        if ($uvCmd) {
            & uv pip install --python $toonPy -r $reqToon
        } else {
            & $toonPy -m pip install --upgrade pip
            & $toonPy -m pip install -r $reqToon
        }
        Write-Ok "toon-video-studio Python environment ready: $toonPy"
    }
}

Write-Host "`n================================================================" -ForegroundColor Green
Write-Host "Installation complete! Restart or start a new chat and use:" -ForegroundColor Green
Write-Host "  /roblox-aura-studio  - V8.0 Windows Live 3D Cinema Roblox & Aura VFX Studio" -ForegroundColor White
Write-Host "  /roblox-animations   - 846 NAAG Studio R6/R15 & 21 rigged creature animations" -ForegroundColor White
Write-Host "  /roblox-thumbnails   - Top Roblox thumbnails niche research & cover design" -ForegroundColor White
Write-Host "  /intelfy-vfx         - 6,100 NAAG Studio Roblox VFX & 5,000 pure-3D flipbooks" -ForegroundColor White
Write-Host "  /ytb-research       - Discover YouTube/Reels outliers, build Hook rubrics & write scripts" -ForegroundColor White
Write-Host "  /youtube-agent      - 11 zero-API-key YouTube ops (hookscore, title lint, retention, EDL)" -ForegroundColor White
Write-Host "  /rea-video          - Reverse-engineer any video or channel" -ForegroundColor White
Write-Host "  /style-short        - Turn any video style into YOUR blueprint or rendered Short" -ForegroundColor White
Write-Host "  /toon-video-studio   - Produce 3D cartoon Shorts (Engine S Studio v2 / Blender / Remotion + Rater)" -ForegroundColor White
Write-Host "  /3d-scene-life       - Blender 5.2+ Z-up Tactile Diorama detailing, GPU instancing, Gobos & 50-85mm optics" -ForegroundColor White
Write-Host "  /camera-choreography - Evidence-backed living 2-Empty Blender camera rig, Bezier presets & micro-drift" -ForegroundColor White
Write-Host "  /hyperframes        - HTML/CSS/JS/GSAP deterministic video engine + Motion Doctrine" -ForegroundColor White
Write-Host "  /gsap-skills        - Official GreenSock GSAP 3 & free SplitText/MorphSVG/CustomEase" -ForegroundColor White
Write-Host "  /openmontage        - Studio director pipelines, Taste Direction, Ink Theater & Three.js craft" -ForegroundColor White
Write-Host "  /plan-critique      - Adversarial Plan -> Critique -> Cycle -> Execute -> Archive workflow" -ForegroundColor White
Write-Host "  /my-best-practice    - Biome-agnostic 3D Environment, World-Building & Tactile Cinema Graphics Workflow" -ForegroundColor White
Write-Host "  /my-past-experiments - Field-tested 3D Shorts, WebGL, lighting & Kokoro audio playbook" -ForegroundColor White
Write-Host "================================================================" -ForegroundColor Green

#!/usr/bin/env bash
# Installs all 10 My-Skills packages globally so you can invoke them with slash commands (/).
# Usage:
#   ./install.sh [--target antigravity|claude|cursor|agents|all] [--skip-python] [--with-rea-cli] [--with-models]

set -euo pipefail

TARGET="antigravity"
SKIP_PYTHON=0
WITH_REA_CLI=0
WITH_MODELS=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --target)      TARGET="${2:-antigravity}"; shift 2 ;;
    --skip-python) SKIP_PYTHON=1; shift ;;
    --with-rea-cli) WITH_REA_CLI=1; shift ;;
    --with-models) WITH_MODELS=1; shift ;;
    -h|--help)
      echo "Usage: ./install.sh [--target antigravity|claude|cursor|agents|all] [--skip-python] [--with-rea-cli] [--with-models]"
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 2
      ;;
  esac
done

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILLS_SRC="$REPO_ROOT/skills"
SKILL_NAMES=("roblox-aura-studio" "roblox-animations" "roblox-thumbnails" "intelfy-vfx" "rea-video" "style-short" "toon-video-studio" "3d-scene-life" "camera-choreography" "felt-chibi-characters" "felt-brick-diorama-lab" "threejs-scene-director" "ytb-research" "youtube-agent" "gsap-skills" "hyperframes" "openmontage" "plan-critique" "My Best Practice" "My Past Experiments")

step() { printf "\n==> %s\n" "$1"; }
ok()   { printf "  [OK] %s\n" "$1"; }
warn() { printf "  [WARN] %s\n" "$1"; }

step "Checking system prerequisites"
PY_BIN=""
for cand in python3.12 python3.11 python3 python; do
  if command -v "$cand" >/dev/null 2>&1; then
    PY_BIN="$(command -v "$cand")"
    break
  fi
done
[[ -n "$PY_BIN" ]] && ok "Python: $PY_BIN" || warn "Python 3.11/3.12 not found on PATH."
command -v ffmpeg >/dev/null 2>&1 && ok "FFmpeg: $(command -v ffmpeg)" || warn "FFmpeg not found on PATH (brew install ffmpeg / apt install ffmpeg)."
command -v node   >/dev/null 2>&1 && ok "Node.js: $(command -v node)"  || warn "Node.js 18+ not found on PATH (needed for Remotion + Three.js & Sculta)."

TARGET_DIRS=()
case "$TARGET" in
  antigravity) TARGET_DIRS=("$HOME/.gemini/config/skills") ;;
  claude)      TARGET_DIRS=("$HOME/.claude/skills") ;;
  cursor)      TARGET_DIRS=("$HOME/.cursor/skills") ;;
  agents)      TARGET_DIRS=("$HOME/.agents/skills") ;;
  all)         TARGET_DIRS=("$HOME/.gemini/config/skills" "$HOME/.claude/skills" "$HOME/.cursor/skills" "$HOME/.agents/skills") ;;
  *)           echo "Invalid --target: $TARGET" >&2; exit 2 ;;
esac

copy_skill() {
  local src="$1"
  local dst="$2"
  mkdir -p "$dst"
  if command -v rsync >/dev/null 2>&1; then
    rsync -a --exclude='.venv' --exclude='node_modules' --exclude='__pycache__' --exclude='.git' --exclude='out' --exclude='work' "$src/" "$dst/"
  else
    cp -R "$src/." "$dst/"
  fi
}

for dest_root in "${TARGET_DIRS[@]}"; do
  step "Installing skills into $dest_root"
  mkdir -p "$dest_root"
  for name in "${SKILL_NAMES[@]}"; do
    copy_skill "$SKILLS_SRC/$name" "$dest_root/$name"
    ok "/$name -> $dest_root/$name"
  done
done

PRIMARY_ROOT="${TARGET_DIRS[0]}"

if [[ "$SKIP_PYTHON" -eq 0 ]]; then
  if [[ -z "$PY_BIN" ]] && ! command -v uv >/dev/null 2>&1; then
    warn "Skipping Python venv setup because neither python3 nor uv was found."
  else
    # 1. rea-video venv (shared by /rea-video, /style-short, and /ytb-research)
    REA_DIR="$PRIMARY_ROOT/rea-video"
    YTB_DIR="$PRIMARY_ROOT/ytb-research"
    REA_VENV="$REA_DIR/.venv"
    REA_PY="$REA_VENV/bin/python"
    step "Setting up shared Python venv for /rea-video, /style-short & /ytb-research"
    if [[ ! -x "$REA_PY" ]]; then
      if command -v uv >/dev/null 2>&1; then
        uv venv --python 3.12 "$REA_VENV"
      else
        "$PY_BIN" -m venv "$REA_VENV"
      fi
    fi
    if command -v uv >/dev/null 2>&1; then
      uv pip install --python "$REA_PY" -r "$REA_DIR/scripts/requirements.txt"
      uv pip install --python "$REA_PY" -r "$YTB_DIR/requirements.txt"
      uv pip install --python "$REA_PY" --no-deps rapidocr_onnxruntime
    else
      "$REA_PY" -m pip install --upgrade pip
      "$REA_PY" -m pip install -r "$REA_DIR/scripts/requirements.txt"
      "$REA_PY" -m pip install -r "$YTB_DIR/requirements.txt"
      "$REA_PY" -m pip install --no-deps rapidocr_onnxruntime
    fi
    if [[ "$WITH_REA_CLI" -eq 1 ]]; then
      step "Installing optional rea-video 11-class forensics CLI"
      "$REA_PY" -m pip install "git+https://github.com/JuneYaooo/rea-video.git"
    fi
    ok "rea-video Python environment ready: $REA_PY"

    if [[ "$WITH_MODELS" -eq 1 ]]; then
      step "Pre-downloading local AI models via doctor.py --fetch-models"
      "$REA_PY" -I "$REA_DIR/scripts/doctor.py" --fetch-models
    fi

    # 2. toon-video-studio venv
    TOON_DIR="$PRIMARY_ROOT/toon-video-studio"
    TOON_VENV="$TOON_DIR/.venv"
    TOON_PY="$TOON_VENV/bin/python"
    step "Setting up Python venv for /toon-video-studio"
    if [[ ! -x "$TOON_PY" ]]; then
      if command -v uv >/dev/null 2>&1; then
        uv venv --python 3.12 "$TOON_VENV"
      else
        "$PY_BIN" -m venv "$TOON_VENV"
      fi
    fi
    if command -v uv >/dev/null 2>&1; then
      uv pip install --python "$TOON_PY" -r "$TOON_DIR/requirements.txt"
    else
      "$TOON_PY" -m pip install --upgrade pip
      "$TOON_PY" -m pip install -r "$TOON_DIR/requirements.txt"
    fi
    ok "toon-video-studio Python environment ready: $TOON_PY"
  fi
fi

cat <<'EOF'

================================================================
Installation complete! Start a new chat and use slash commands:
  /roblox-aura-studio  - V8.0 Windows Live 3D Cinema Roblox & Aura VFX Studio
  /roblox-animations   - 846 NAAG Studio R6/R15 & 21 rigged creature animations
  /roblox-thumbnails   - Top Roblox thumbnails niche research & cover design
  /intelfy-vfx         - 6,100 NAAG Studio Roblox VFX & 5,000 pure-3D flipbooks
  /ytb-research       - Discover YouTube/Reels outliers, build Hook rubrics & write scripts
  /youtube-agent      - 11 zero-API-key YouTube ops (hookscore, title lint, retention, EDL)
  /rea-video          - Reverse-engineer any video or channel
  /style-short        - Turn any video style into YOUR blueprint or rendered Short
  /toon-video-studio  - Produce 3D cartoon Shorts (Remotion / Blender / Stickman + Rater)
  /hyperframes        - HTML/CSS/JS/GSAP deterministic video engine + Motion Doctrine
  /gsap-skills        - Official GreenSock GSAP 3 & free SplitText/MorphSVG/CustomEase
  /openmontage        - Studio director pipelines, Taste Direction, Ink Theater & Three.js craft
  /plan-critique      - Adversarial Plan -> Critique -> Cycle -> Execute -> Archive workflow
  /my-best-practice   - Biome-agnostic 3D Environment, World-Building & Tactile Cinema Graphics Workflow
  /my-past-experiments - Field-tested 3D Shorts, WebGL, lighting & Kokoro audio playbook
================================================================
EOF

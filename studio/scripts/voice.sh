#!/usr/bin/env bash
# Usage: npm run voice -- <slug>   ->  public/stories/<slug>/{vo.wav,words.json}
set -euo pipefail
cd "$(dirname "$0")/.."
slug="${1:?usage: npm run voice -- <slug>}"
PY=.venv/bin/python; [ -x "$PY" ] || PY=.venv/Scripts/python.exe   # Windows venv layout
"$PY" scripts/voice.py "public/stories/$slug"

#!/usr/bin/env bash
# Usage: npm run make -- <slug>   voice -> contact sheet -> final mp4 (out/<slug>.mp4, -14 LUFS)
set -euo pipefail
cd "$(dirname "$0")/.."
slug="${1:?usage: npm run make -- <slug>}"
bash scripts/voice.sh "$slug"
node scripts/stills.mjs "$slug"
node scripts/render.mjs "$slug"

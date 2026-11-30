#!/usr/bin/env bash
set -euo pipefail
COMFY_ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd -- "$COMFY_ROOT"
COMFY_PYTHON="${COMFY_PYTHON:-$COMFY_ROOT/.venv/bin/python}"
if [[ ! -x "$COMFY_PYTHON" || ! -f main.py ]]; then
    printf '%s\n' 'ComfyUI or its Python environment was not found. See README.md.' >&2
    exit 1
fi
exec "$COMFY_PYTHON" main.py --listen 127.0.0.1 --port 8188 --reserve-vram 1 "$@"

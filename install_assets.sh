#!/usr/bin/env bash
set -euo pipefail
PACKAGE_ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
COMFY_ROOT="${1:-$HOME/AI/ComfyUI}"
if [[ ! -f "$COMFY_ROOT/main.py" ]]; then
    printf 'ComfyUI main.py not found in: %s\n' "$COMFY_ROOT" >&2
    exit 1
fi
COMFY_ROOT="$(cd -- "$COMFY_ROOT" && pwd)"
BACKUP_ROOT="$(mktemp -d "$PACKAGE_ROOT/backups-XXXXXXXX")"
copy_asset() {
    local relative="$1"
    if [[ -e "$COMFY_ROOT/$relative" ]]; then
        mkdir -p -- "$BACKUP_ROOT/$(dirname -- "$relative")"
        cp -a -- "$COMFY_ROOT/$relative" "$BACKUP_ROOT/$relative"
    fi
    mkdir -p -- "$COMFY_ROOT/$(dirname -- "$relative")"
    cp -- "$PACKAGE_ROOT/$relative" "$COMFY_ROOT/$relative"
}
copy_asset start_comfyui.sh
copy_asset MODEL_SHA256SUMS
copy_asset input/Qwen21_edit_example.png
copy_asset custom_nodes/ComfyUI-VRAM-Monitor-Local/__init__.py
copy_asset custom_nodes/ComfyUI-VRAM-Monitor-Local/web/vram_monitor.js
WORKFLOW_NAME=Qwen21_LoRA_Image_Edit_EN.json
WORKFLOW_DIR="$COMFY_ROOT/user/default/workflows"
mkdir -p -- "$WORKFLOW_DIR"
if [[ -e "$WORKFLOW_DIR/$WORKFLOW_NAME" ]]; then
    cp -a -- "$WORKFLOW_DIR/$WORKFLOW_NAME" "$BACKUP_ROOT/$WORKFLOW_NAME"
fi
cp -- "$PACKAGE_ROOT/$WORKFLOW_NAME" "$WORKFLOW_DIR/$WORKFLOW_NAME"
chmod +x -- "$COMFY_ROOT/start_comfyui.sh"
printf 'Assets installed in: %s\nBackups (if any): %s\nNo models were downloaded. No generation was started.\n' "$COMFY_ROOT" "$BACKUP_ROOT"

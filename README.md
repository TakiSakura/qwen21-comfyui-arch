# Qwen Image 2.1 Image Editing Setup — Arch Linux

Target hardware: Arch Linux, NVIDIA RTX 4060 Laptop with 8GB VRAM, and 32GB system RAM.

Edit a reference image with a text prompt using Qwen Image 2.1 and a compatible LoRA. Both the workflow and the VRAM monitor use English labels.

This repository provides the workflow, setup guide, and a lightweight VRAM monitor. Download or transfer model weights separately. Setup scripts never start image generation. Run the commands below in **Bash**.

Guide updated: 2026-11-30.

## Quick start

If ComfyUI is already installed and CUDA works:

```bash
git clone https://github.com/TakiSakura/qwen21-comfyui-arch.git
cd qwen21-comfyui-arch
bash install_assets.sh "$HOME/AI/ComfyUI"
```

This repository is private. Use a GitHub account with access when cloning or downloading it.

1. Place the [four weight files](#5-prepare-the-four-weight-files) in their model directories.
2. From the ComfyUI directory, run `sha256sum -c MODEL_SHA256SUMS`.
3. Start ComfyUI with `bash start_comfyui.sh`.
4. Open http://127.0.0.1:8188 and load `Qwen21_LoRA_Image_Edit_EN`.
5. Upload an image, enter an edit instruction, and click **Run** when ready.

For a fresh Arch installation, start at [the driver check](#3-check-the-nvidia-driver). For memory errors, see [memory troubleshooting](#10-handle-insufficient-vram-or-system-memory).

## 1. Resource requirements and testing status

- The base model remains Qwen Image 2.1. The diffusion model and text encoder already use INT8 ConvRot quantization; the VAE uses BF16. No additional conversion is required.
- The three base-model files and LoRA occupy approximately 16.25 GiB. Allow at least 40GB of free SSD space for these files, Python, PyTorch, caches, and outputs.
- An 8GB GPU needs model loading and offloading between stages. Speed depends on GPU memory, system RAM, SSD performance, and laptop power limits. Close other memory-heavy applications on a 32GB system.
- **This image-editing + LoRA configuration has not been tested on an actual RTX 4060 Laptop.** The original machine has a 16GB GPU, and its soft-budget test exceeded 8 GiB. That test does not establish reliable operation on an 8GB GPU.
- Start with one reference image and a resolution setting of 512. Try higher resolutions, multiple references, or batches only after a successful basic test.

## 2. Package contents

```text
qwen21-comfyui-arch/
├── README.md
├── Qwen21_LoRA_Image_Edit_EN.json
├── MODEL_SHA256SUMS
├── install_assets.sh
├── start_comfyui.sh
├── input/Qwen21_edit_example.png
└── custom_nodes/ComfyUI-VRAM-Monitor-Local/
    ├── __init__.py
    └── web/vram_monitor.js
```

The generation workflow uses built-in ComfyUI nodes. The included custom extension displays GPU and system memory usage; it does not participate in generation or require additional Python dependencies.

## 3. Check the NVIDIA driver

Run:

```bash
nvidia-smi
```

The output should identify the RTX 4060 Laptop and show its driver version and memory usage. If it works, keep your existing driver and continue.

If the command is unavailable or cannot communicate with the driver, follow the [ArchWiki NVIDIA guide](https://wiki.archlinux.org/title/NVIDIA) before proceeding. Match the driver package to your kernel. For example, the standard `linux` kernel can use `nvidia-open`; DKMS installations also require headers for the installed kernel. For `linux-lts`, `linux-zen`, or a custom kernel, use the appropriate package combination. See the [official Arch package page](https://archlinux.org/packages/extra/x86_64/nvidia-open-dkms/).

Reboot after updating the kernel or driver, then run `nvidia-smi` again. On a hybrid-graphics laptop, the NVIDIA GPU must also appear in the PyTorch check below.

## 4. Install ComfyUI and an isolated Python environment

If you already have a working recent ComfyUI installation, you can proceed to model placement. First confirm that it includes `TextEncodeQwenImage21`. Update ComfyUI and its dependencies if this node is missing.

For a new installation:

```bash
sudo pacman -Syu --needed git uv
mkdir -p "$HOME/AI"
cd "$HOME/AI"
git clone https://github.com/Comfy-Org/ComfyUI.git
cd ComfyUI
uv python install 3.12
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu130
uv pip install --python .venv/bin/python -r requirements.txt
```

An isolated Python 3.12 environment avoids coupling the installation to Arch's system Python upgrades. References: [uv Python management](https://docs.astral.sh/uv/guides/install-python/) and [uv virtual environments](https://docs.astral.sh/uv/pip/environments/).

The CUDA-enabled PyTorch setup follows the [official ComfyUI installation reference](https://github.com/Comfy-Org/ComfyUI/blob/master/docs/installation.md). This guide uses the stable cu130 wheel index; your NVIDIA driver must support that CUDA runtime.

Check the environment:

```bash
.venv/bin/python -c 'import torch; print("PyTorch:", torch.__version__); print("CUDA runtime:", torch.version.cuda); print("CUDA available:", torch.cuda.is_available()); print("GPU:", torch.cuda.get_device_name(0) if torch.cuda.is_available() else "NOT AVAILABLE")'
uv pip check --python .venv/bin/python
```

Continue when `CUDA available: True` appears and the GPU is the RTX 4060 Laptop. Initial installation requires substantial downloads. This workflow does not require a separate system CUDA Toolkit, FlashAttention, ReActor, or video nodes.

Reference ComfyUI commit: `a277b5bf213e8a44fa34817b7770b54f86ef4cea`. The instructions install the current official version by default; this reference identifies the source environment rather than a locked Linux dependency set. Create a fresh Python environment on Linux.

## 5. Prepare the four weight files

Place the files as shown below. **Linux paths and filenames are case-sensitive.**

```text
~/AI/ComfyUI/models/
├── diffusion_models/qwen_image_2.1_int8_convrot.safetensors
├── text_encoders/qwen3vl_8b_int8_convrot.safetensors
├── vae/qwen_image_2.1_vae_bf16.safetensors
└── loras/NSFW%20Qwen%20Lora.safetensors
```

The first three files come from the official [Comfy-Org/Qwen-Image-2.1 repository](https://huggingface.co/Comfy-Org/Qwen-Image-2.1). The folder structure follows its instructions.

| File | Approximate size | ComfyUI destination |
|---|---:|---|
| `qwen_image_2.1_int8_convrot.safetensors` | 6.76 GiB | `models/diffusion_models/` |
| `qwen3vl_8b_int8_convrot.safetensors` | 8.71 GiB | `models/text_encoders/` |
| `qwen_image_2.1_vae_bf16.safetensors` | 0.63 GiB | `models/vae/` |
| `NSFW%20Qwen%20Lora.safetensors` | 0.15 GiB | `models/loras/` |

If you already have these exact files, transfer them using an external drive or your local network to avoid downloading them again. **The characters `%20` are part of the existing LoRA's actual filename.** Keep that filename, or select the actual filename in the LoRA node if you rename it.

To download the three base-model files instead, run the following with curl installed:

```bash
cd "$HOME/AI/ComfyUI"
mkdir -p models/{diffusion_models,text_encoders,vae,loras}
curl -fL --retry 3 -C - -o models/diffusion_models/qwen_image_2.1_int8_convrot.safetensors 'https://huggingface.co/Comfy-Org/Qwen-Image-2.1/resolve/main/diffusion_models/qwen_image_2.1_int8_convrot.safetensors'
curl -fL --retry 3 -C - -o models/text_encoders/qwen3vl_8b_int8_convrot.safetensors 'https://huggingface.co/Comfy-Org/Qwen-Image-2.1/resolve/main/text_encoders/qwen3vl_8b_int8_convrot.safetensors'
curl -fL --retry 3 -C - -o models/vae/qwen_image_2.1_vae_bf16.safetensors 'https://huggingface.co/Comfy-Org/Qwen-Image-2.1/resolve/main/vae/qwen_image_2.1_vae_bf16.safetensors'
```

The included workflow selects the LoRA filename listed above. Its source is [f23gg/NSFW-LORA-Qwen-Image-2.1](https://huggingface.co/f23gg/NSFW-LORA-Qwen-Image-2.1). If downloading it again, choose the matching weight file and verify its hash.

Use the specified single-file weights rather than Diffusers shards. Keep the matching Qwen 2.1 VAE and text encoder; substituting Qwen 2512, Qwen Edit 2511, or FLUX components can cause incompatibilities.

## 6. Install the workflow and VRAM monitor

If you cloned the repository, run `install_assets.sh` from its root. Alternatively, download and extract the ZIP from GitHub, open the extracted directory, and run the same script. For example:

```bash
cd "$HOME/Downloads/qwen21-comfyui-arch"
bash install_assets.sh "$HOME/AI/ComfyUI"
```

The script copies the English workflow, monitor extension, example image, and launcher. Existing files with the same names are backed up inside a `backups-<random-suffix>/` directory in the extracted package. It does not download weights, install drivers, or start generation.

Verify the transferred weight files:

```bash
cd "$HOME/AI/ComfyUI"
sha256sum -c MODEL_SHA256SUMS
```

All four entries should report `OK`. For missing files, check the paths. For checksum failures, copy the affected file again.

## 7. Start ComfyUI on the actual 8GB GPU

```bash
cd "$HOME/AI/ComfyUI"
bash start_comfyui.sh
```

Wait for the server to start, then open **http://127.0.0.1:8188** in your browser.

The launcher uses dynamic VRAM management and reserves 1 GiB for the system:

```bash
.venv/bin/python main.py --listen 127.0.0.1 --port 8188 --reserve-vram 1
```

**Do not copy the original machine's `--reserve-vram 8` setting onto this 8GB GPU.** This value specifies memory reserved for the operating system and other applications. The original machine used it to attempt a smaller working budget on a 16GB card.

The reservation is a soft budget rather than an enforced cap. Observe actual usage with the monitor and `nvidia-smi`.

If your Python environment has a different location, specify its interpreter:

```bash
COMFY_PYTHON="$HOME/AI/ComfyUI/venv/bin/python" bash start_comfyui.sh
```

To stop the server, press `Ctrl+C` in its terminal.

## 8. Import and use the workflow

1. Open `Qwen21_LoRA_Image_Edit_EN` from the workflow list, or drag the included JSON file onto the canvas.
2. Select an image in **1. Upload Image to Edit**. For an initial test, use the included landscape example.
3. Enter your instructions in **2. Edit Instructions - Image and Text Guidance**. Refer to the uploaded image as `<image1>`.
4. Confirm that the base model, text encoder, VAE, and LoRA are selected. The encoder type must be `qwen_image`.
5. For the first test, retain **resolution 512, steps 16, CFG 1, Euler, simple, denoise 1, and LoRA strength 1.0**.
6. Click **Run** when ready. **3. Save Edited Image** writes results to `ComfyUI/output/`, unless your installation uses a custom output directory.

Example test prompt:

```text
Change the exterior walls of the wooden cabin in <image1> to red while preserving the wood grain. Keep the roof, lake, mountains, trees, composition, and lighting unchanged. Only change the color of the cabin walls.
```

512 is the node's resolution setting. Actual dimensions depend on the input aspect ratio and the node's sizing rules; output is not necessarily 512×512. Lowering the step count mainly reduces sampling time and usually does not fix out-of-memory errors caused by loading model weights.

## 9. Read the VRAM monitor

The **VRAM Monitor** panel at the lower left samples once per second:

| Label | Meaning |
|---|---|
| Total GPU Usage | Used / total memory for the entire GPU, including the desktop and other applications |
| Session Sampled Peak | Highest sampled usage since this page was opened |
| System RAM | Used / total system memory |
| PyTorch Reserved | PyTorch reserved memory reported by ComfyUI; this differs from total GPU usage |
| Reset Peak | Restart peak tracking from the current usage |

You can drag or collapse the panel. The 8 GiB marker is a reference line. An 8GB GPU can run out of usable memory before crossing it. One-second sampling can miss brief peaks, and sampling pauses while the page is in the background.

You can also monitor usage in a separate terminal:

```bash
watch -n 1 nvidia-smi
```

Restart ComfyUI after first installing the extension. For later changes to its text, save the workflow and hard-refresh the browser with `Ctrl+Shift+R`.

## 10. Handle insufficient VRAM or system memory

Before changing launch options, wait for any generation to finish, then stop the server with `Ctrl+C`. Run only one instance at a time.

The launcher reserves 1 GiB by default. This is a starting point rather than a proven optimal value for this laptop.

First use one image at resolution 512 and close other GPU applications. If CUDA out-of-memory errors persist, try these options in order.

**A. Run the VAE on the CPU (slower):**

```bash
bash start_comfyui.sh --cpu-vae
```

**B. Try the traditional low-VRAM loading strategy (potentially much slower):**

```bash
bash start_comfyui.sh --disable-dynamic-vram --lowvram --cpu-vae
```

In the current version, `--lowvram` alone has no effect while dynamic VRAM management is enabled. This command disables dynamic management as well. It is an alternative loading strategy, with no guarantee of better results than the default.

**C. If memory is still insufficient:** reduce resolution to 384 for a small test. You can also temporarily set LoRA strength to 0 to compare resource usage, then restore it after confirming that the base model works.

If the process exits with `Killed`, check system memory and kernel messages:

```bash
free -h
swapon --show
journalctl -k -b | tail -n 80
```

Swap can help prevent termination when system RAM is exhausted, but it slows processing and does not increase GPU VRAM. Swapfile setup differs between Btrfs and other filesystems; follow the appropriate instructions in [ArchWiki Swap](https://wiki.archlinux.org/title/Swap).

## 11. Troubleshooting

| Symptom | Action |
|---|---|
| Missing `TextEncodeQwenImage21` | Update ComfyUI and reinstall its requirements in the same environment. This is a core node; no third-party plugin with that name is needed. |
| Weight file absent from a dropdown | Check case-sensitive paths, file integrity, and the four model directories above. Restart and select the file again. |
| 64/128 channel mismatch | Use the matching Qwen 2.1 VAE and this workflow. Check for a substituted FLUX VAE or incompatible latent nodes from an older workflow. |
| `CUDA available: False` | Check `nvidia-smi`, driver compatibility, the `.venv/bin/python` interpreter, and whether PyTorch is CUDA-enabled. |
| Insufficient CUDA driver / driver incompatibility | Update the NVIDIA driver for your kernel, reboot, and repeat the CUDA check. |
| Missing Python module | From the ComfyUI directory, run `uv pip install --python .venv/bin/python -r requirements.txt`. |
| VRAM monitor absent | Check that the extension is directly inside `custom_nodes`, without an extra enclosing directory. Restart ComfyUI and hard-refresh the browser. |
| Port 8188 already in use | Stop the existing instance, or change the launcher's port and open the corresponding address. |
| First generation is slow | Check the terminal for loading or sampling progress. Model loading, CPU offloading, and swap can all add substantial time; do not estimate performance from the original 16GB desktop GPU. |

## 12. Update later

When no tasks are running, stop the server and run:

```bash
cd "$HOME/AI/ComfyUI"
git pull --ff-only
uv pip install --python .venv/bin/python -r requirements.txt
uv pip check --python .venv/bin/python
bash start_comfyui.sh
```

To deploy on another computer, transfer this package and the four weight files, then create a new Python environment on that machine. The Windows `.cmd`, `.ps1`, and virtual environment are not used on Arch Linux.


## Model licenses and sharing

Model weights are not included in Git. Check the model and LoRA repositories for their respective licenses and usage terms. `MODEL_SHA256SUMS` describes the exact files used by this workflow.

To share this private repository with your friend, grant their GitHub account access in the repository settings or send them a downloaded ZIP. Transfer or download model files separately.

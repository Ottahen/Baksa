# Baksa (Native Rust + Python + GTK4)

Minimalist, hardware-accelerated video player built in **Rust** with **libmpv2**, **GTK4 / libadwaita**, and **Python 3** subtitle & IPC tooling.

**Created by ℒ Ottahen**

## Architecture
- `src/main.rs` — CLI (`clap`) & GTK4/libadwaita application entry point
- `src/config.rs` — Atomic TOML configuration (`baksa.toml`)
- `src/engine/mpv_bridge.rs` — Hardware decoding (`vaapi`, `nvdec`, `vulkan`, `videotoolbox`, `vdpau`), zero-copy DMA-BUF, HDR tone mapping, dual subtitles, 10-band EQ, frame step, A–B loop, PNG screenshot
- `src/engine/playlist.rs` — Queue management, folder scan, M3U/M3U8 loader, repeat/shuffle
- `src/engine/subtitles.rs` — Native Rust SRT/VTT parser, timing shift, fuzzy sidecar discovery
- `src/engine/ipc.rs` — JSON-RPC command protocol for Python automation
- `src/ui/window.rs` — Minimalist GTK4 floating OSD window, drag-and-drop, shortcuts, About dialog
- `python/baksa_subtitles.py` — Standalone Python subtitle shifter & parser (SRT/VTT/ASS)
- `python/baksa_ipc.py` — Python Unix socket remote control client

## Install Dependencies

**Fedora**
```bash
sudo dnf install rust cargo gtk4-devel libadwaita-devel mpv-libs-devel python3
```

**Ubuntu / Debian**
```bash
sudo apt install cargo rustc libgtk-4-dev libadwaita-1-dev libmpv-dev python3
```

**Arch Linux**
```bash
sudo pacman -S rust gtk4 libadwaita mpv python
```

## Build & Install
```bash
cd baksa-native
bash scripts/install.sh
baksa /path/to/video.mkv
```

---
Licensed under GPL-3.0-or-later · Created by **ℒ Ottahen**

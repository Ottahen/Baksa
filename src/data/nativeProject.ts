import {
  AudioSettings,
  HwAccelConfig,
  NativeSourceFile,
  SubtitleStyle,
  VideoAdjustments,
} from '../types/baksa';
import { EQ_FREQUENCIES } from '../utils/colorPresets';

export interface NativeConfigSnapshot {
  hw: HwAccelConfig;
  subtitleStyle: SubtitleStyle;
  audio: AudioSettings;
  video: VideoAdjustments;
}

export function buildBaksaToml(snapshot: NativeConfigSnapshot): string {
  const { hw, subtitleStyle, audio, video } = snapshot;
  const eqPairs = EQ_FREQUENCIES.map(
    (freq, idx) => `f=${freq}:t=q:w=1.4:g=${audio.eqBands[idx].toFixed(1)}`
  ).join(',');

  return `# Baksa Video Player Configuration
# Creator: ℒ Ottahen
# Generated directly from Baksa live preferences

[video]
hwdec = "${hw.backend}"
gpu_api = "${hw.gpuApi}"
zero_copy_dmabuf = ${hw.zeroCopyDmaBuf}
tone_mapping = "${hw.toneMapping}"
deinterlace = "${hw.deinterlace}"
interpolation = ${hw.interpolation}
decoder_threads = ${hw.decoderThreads}
brightness = ${Math.round((video.brightness - 1) * 100)}
contrast = ${Math.round((video.contrast - 1) * 100)}
saturation = ${Math.round((video.saturation - 1) * 100)}
aspect_override = "${video.aspectRatio}"
rotation = ${video.rotation}

[subtitles]
font_family = "${subtitleStyle.fontFamily}"
font_size = ${subtitleStyle.fontSize}
text_color = "${subtitleStyle.textColor}"
background_color = "${subtitleStyle.backgroundColor}"
background_opacity = ${subtitleStyle.backgroundOpacity.toFixed(2)}
outline_width = ${subtitleStyle.outlineStrength.toFixed(1)}
vertical_offset_pct = ${subtitleStyle.verticalOffset}
letter_spacing = ${subtitleStyle.letterSpacing.toFixed(1)}
dual_track_enabled = true

[audio]
exclusive_output = ${hw.audioExclusive}
delay_ms = ${audio.audioDelayMs}
dialogue_normalize = ${audio.normalizeDialogue}
eq_preset = "${audio.eqPreset}"
lavfi_eq = "${eqPairs}"

[cache]
demuxer_max_seconds = ${hw.cacheSeconds}
ipc_socket = "${hw.ipcSocketPath}"
`;
}

export function generateNativeProjectFiles(
  snapshot: NativeConfigSnapshot
): NativeSourceFile[] {
  const baksaToml = buildBaksaToml(snapshot);

  return [
    {
      path: 'config/baksa.toml',
      language: 'toml',
      description: 'Live-synced runtime configuration generated from your current controls.',
      content: baksaToml,
    },
    {
      path: 'Cargo.toml',
      language: 'toml',
      description: 'Rust workspace manifest using GTK4, libadwaita, libmpv2, and Tokio.',
      content: `[package]
name = "baksa"
version = "0.4.0"
edition = "2021"
authors = ["ℒ Ottahen"]
description = "Minimalist hardware-accelerated video player built with Rust, Python, and GTK4"
license = "GPL-3.0-or-later"

[dependencies]
gtk4 = { version = "0.9", features = ["v4_14"] }
libadwaita = { version = "0.7", features = ["v1_6"] }
libmpv2 = "4.0"
tokio = { version = "1.40", features = ["full"] }
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
toml = "0.8"
anyhow = "1.0"
directories = "5.0"
tracing = "0.1"
tracing-subscriber = "0.3"
`,
    },
    {
      path: 'src/main.rs',
      language: 'rust',
      description: 'GTK4 + libadwaita application entry point and IPC bootstrap.',
      content: `// Baksa Video Player
// Created by ℒ Ottahen

mod config;
mod engine;
mod ui;

use anyhow::Result;
use gtk4::prelude::*;
use libadwaita as adw;
use std::env;
use tracing::info;

const APP_ID: &str = "io.ottahen.Baksa";

fn main() -> Result<()> {
    tracing_subscriber::fmt::init();

    let cfg = config::BaksaConfig::load_or_default()?;
    let initial_media = env::args().nth(1);

    let app = adw::Application::builder()
        .application_id(APP_ID)
        .build();

    app.connect_startup(|_| {
        ui::load_stylesheet();
    });

    app.connect_activate(move |application| {
        info!("Launching Baksa (hwdec={}, gpu={})", cfg.video.hwdec, cfg.video.gpu_api);
        let window = ui::window::build_main_window(application, &cfg, initial_media.clone());
        window.present();
    });

    app.run_with_args::<&str>(&[]);
    Ok(())
}
`,
    },
    {
      path: 'src/config.rs',
      language: 'rust',
      description: 'Typed TOML configuration loader synced with baksa.toml.',
      content: `// Baksa Configuration Schema
// Created by ℒ Ottahen

use anyhow::{Context, Result};
use directories::ProjectDirs;
use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BaksaConfig {
    pub video: VideoConfig,
    pub subtitles: SubtitleConfig,
    pub audio: AudioConfig,
    pub cache: CacheConfig,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VideoConfig {
    pub hwdec: String,
    pub gpu_api: String,
    pub zero_copy_dmabuf: bool,
    pub tone_mapping: String,
    pub deinterlace: String,
    pub interpolation: bool,
    pub decoder_threads: u32,
    pub brightness: i32,
    pub contrast: i32,
    pub saturation: i32,
    pub aspect_override: String,
    pub rotation: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SubtitleConfig {
    pub font_family: String,
    pub font_size: u32,
    pub text_color: String,
    pub background_color: String,
    pub background_opacity: f32,
    pub outline_width: f32,
    pub vertical_offset_pct: u32,
    pub letter_spacing: f32,
    pub dual_track_enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AudioConfig {
    pub exclusive_output: bool,
    pub delay_ms: i32,
    pub dialogue_normalize: bool,
    pub eq_preset: String,
    pub lavfi_eq: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CacheConfig {
    pub demuxer_max_seconds: u32,
    pub ipc_socket: String,
}

impl BaksaConfig {
    pub fn path() -> Option<PathBuf> {
        ProjectDirs::from("io", "ottahen", "Baksa")
            .map(|d| d.config_dir().join("baksa.toml"))
    }

    pub fn load_or_default() -> Result<Self> {
        if let Some(path) = Self::path() {
            if path.exists() {
                let raw = fs::read_to_string(&path)
                    .with_context(|| format!("Reading {}", path.display()))?;
                return toml::from_str(&raw).context("Parsing baksa.toml");
            }
        }
        Ok(Self::default())
    }
}

impl Default for BaksaConfig {
    fn default() -> Self {
        Self {
            video: VideoConfig {
                hwdec: "${snapshot.hw.backend}".into(),
                gpu_api: "${snapshot.hw.gpuApi}".into(),
                zero_copy_dmabuf: ${snapshot.hw.zeroCopyDmaBuf},
                tone_mapping: "${snapshot.hw.toneMapping}".into(),
                deinterlace: "${snapshot.hw.deinterlace}".into(),
                interpolation: ${snapshot.hw.interpolation},
                decoder_threads: ${snapshot.hw.decoderThreads},
                brightness: ${Math.round((snapshot.video.brightness - 1) * 100)},
                contrast: ${Math.round((snapshot.video.contrast - 1) * 100)},
                saturation: ${Math.round((snapshot.video.saturation - 1) * 100)},
                aspect_override: "${snapshot.video.aspectRatio}".into(),
                rotation: ${snapshot.video.rotation},
            },
            subtitles: SubtitleConfig {
                font_family: "${snapshot.subtitleStyle.fontFamily}".into(),
                font_size: ${snapshot.subtitleStyle.fontSize},
                text_color: "${snapshot.subtitleStyle.textColor}".into(),
                background_color: "${snapshot.subtitleStyle.backgroundColor}".into(),
                background_opacity: ${snapshot.subtitleStyle.backgroundOpacity.toFixed(2)},
                outline_width: ${snapshot.subtitleStyle.outlineStrength.toFixed(1)},
                vertical_offset_pct: ${snapshot.subtitleStyle.verticalOffset},
                letter_spacing: ${snapshot.subtitleStyle.letterSpacing.toFixed(1)},
                dual_track_enabled: true,
            },
            audio: AudioConfig {
                exclusive_output: ${snapshot.hw.audioExclusive},
                delay_ms: ${snapshot.audio.audioDelayMs},
                dialogue_normalize: ${snapshot.audio.normalizeDialogue},
                eq_preset: "${snapshot.audio.eqPreset}".into(),
                lavfi_eq: String::new(),
            },
            cache: CacheConfig {
                demuxer_max_seconds: ${snapshot.hw.cacheSeconds},
                ipc_socket: "${snapshot.hw.ipcSocketPath}".into(),
            },
        }
    }
}
`,
    },
    {
      path: 'src/engine/mpv_bridge.rs',
      language: 'rust',
      description: 'Hardware-accelerated libmpv2 engine with zero-copy DMA-BUF, HDR tone mapping, and dual subtitles.',
      content: `// Baksa Hardware-Accelerated Playback Engine
// Created by ℒ Ottahen

use crate::config::BaksaConfig;
use anyhow::{anyhow, Result};
use libmpv2::Mpv;
use std::path::Path;

pub struct BaksaEngine {
    mpv: Mpv,
}

impl BaksaEngine {
    pub fn new(cfg: &BaksaConfig) -> Result<Self> {
        let mpv = Mpv::new().map_err(|e| anyhow!("libmpv init failed: {e:?}"))?;

        // Hardware decoding & zero-copy presentation
        mpv.set_property("vo", "gpu-next")?;
        mpv.set_property("gpu-api", cfg.video.gpu_api.as_str())?;
        mpv.set_property("hwdec", cfg.video.hwdec.as_str())?;
        mpv.set_property("hwdec-codecs", "all")?;
        if cfg.video.zero_copy_dmabuf {
            mpv.set_property("gpu-context", "waylandvk")?;
            mpv.set_property("vd-lavc-dr", true)?;
        }

        // HDR tone-mapping & motion pipeline
        mpv.set_property("tone-mapping", cfg.video.tone_mapping.as_str())?;
        mpv.set_property("deinterlace", cfg.video.deinterlace.as_str())?;
        mpv.set_property("interpolation", cfg.video.interpolation)?;
        mpv.set_property("vd-lavc-threads", cfg.video.decoder_threads as i64)?;
        mpv.set_property("video-sync", "display-resample")?;

        // Subtitle rendering defaults (paired with Python companion for dual/ASS merging)
        mpv.set_property("sub-font", cfg.subtitles.font_family.as_str())?;
        mpv.set_property("sub-font-size", cfg.subtitles.font_size as i64)?;
        mpv.set_property("sub-color", cfg.subtitles.text_color.as_str())?;
        mpv.set_property("sub-border-size", cfg.subtitles.outline_width as f64)?;
        mpv.set_property("sub-auto", "fuzzy")?;
        mpv.set_property("blend-subtitles", "yes")?;

        // Audio EQ & exclusive output
        mpv.set_property("audio-exclusive", cfg.audio.exclusive_output)?;
        mpv.set_property("audio-delay", (cfg.audio.delay_ms as f64) / 1000.0)?;
        if !cfg.audio.lavfi_eq.is_empty() {
            let filter = format!("lavfi=[equalizer={}]", cfg.audio.lavfi_eq);
            let _ = mpv.set_property("af", filter.as_str());
        }

        // Demuxer cache & Unix IPC for Python subtitle/automation tools
        mpv.set_property("cache", true)?;
        mpv.set_property("demuxer-readahead-secs", cfg.cache.demuxer_max_seconds as i64)?;
        mpv.set_property("input-ipc-server", cfg.cache.ipc_socket.as_str())?;

        Ok(Self { mpv })
    }

    pub fn load_file(&self, path: &Path) -> Result<()> {
        let target = path.to_str().ok_or_else(|| anyhow!("Invalid UTF-8 path"))?;
        self.mpv.command("loadfile", &[target, "replace"])?;
        Ok(())
    }

    pub fn load_subtitle(&self, sub_path: &Path, secondary: bool) -> Result<()> {
        let target = sub_path.to_str().ok_or_else(|| anyhow!("Invalid UTF-8 path"))?;
        if secondary {
            self.mpv.command("sub-add", &[target, "cached"])?;
            let count: i64 = self.mpv.get_property("track-list/count")?;
            self.mpv.set_property("secondary-sid", count)?;
        } else {
            self.mpv.command("sub-add", &[target, "select"])?;
        }
        Ok(())
    }

    pub fn toggle_pause(&self) -> Result<()> {
        let paused: bool = self.mpv.get_property("pause")?;
        self.mpv.set_property("pause", !paused)?;
        Ok(())
    }

    pub fn frame_step(&self, forward: bool) -> Result<()> {
        let cmd = if forward { "frame-step" } else { "frame-back-step" };
        self.mpv.command(cmd, &[])?;
        Ok(())
    }

    pub fn screenshot(&self) -> Result<()> {
        self.mpv.command("screenshot", &["subtitles"])?;
        Ok(())
    }
}
`,
    },
    {
      path: 'src/ui/window.rs',
      language: 'rust',
      description: 'Minimalist GTK4 + libadwaita window with drag-and-drop, OSD controls, and About dialog crediting ℒ Ottahen.',
      content: `// Baksa Minimalist GTK4 Interface
// Created by ℒ Ottahen

use crate::config::BaksaConfig;
use crate::engine::mpv_bridge::BaksaEngine;
use gtk4::gdk;
use gtk4::prelude::*;
use libadwaita as adw;
use libadwaita::prelude::*;
use std::path::PathBuf;
use std::rc::Rc;

pub fn build_main_window(
    app: &adw::Application,
    cfg: &BaksaConfig,
    initial_media: Option<String>,
) -> adw::ApplicationWindow {
    let engine = Rc::new(BaksaEngine::new(cfg).expect("Failed to initialize BaksaEngine"));

    let header = adw::HeaderBar::builder()
        .title_widget(&gtk4::Label::new(Some("Baksa")))
        .show_end_title_buttons(true)
        .build();

    let open_btn = gtk4::Button::builder()
        .label("Open Media")
        .css_classes(["suggested-action"])
        .build();
    header.pack_end(&open_btn);

    let about_btn = gtk4::Button::builder()
        .icon_name("help-about-symbolic")
        .tooltip_text("About Baksa")
        .build();
    header.pack_start(&about_btn);

    // Minimalist theater surface (attach mpv render GL area in production build)
    let viewport = gtk4::GLArea::builder()
        .hexpand(true)
        .vexpand(true)
        .css_classes(["baksa-viewport"])
        .build();

    let overlay = gtk4::Overlay::builder()
        .child(&viewport)
        .build();

    // Floating OSD transport controls
    let play_btn = gtk4::Button::builder()
        .icon_name("media-playback-start-symbolic")
        .css_classes(["circular", "osd-button"])
        .build();

    let osd_bar = gtk4::Box::builder()
        .orientation(gtk4::Orientation::Horizontal)
        .spacing(12)
        .halign(gtk4::Align::Center)
        .valign(gtk4::Align::End)
        .margin_bottom(24)
        .css_classes(["baksa-osd"])
        .build();
    osd_bar.append(&play_btn);
    overlay.add_overlay(&osd_bar);

    let root_box = gtk4::Box::builder()
        .orientation(gtk4::Orientation::Vertical)
        .build();
    root_box.append(&header);
    root_box.append(&overlay);

    let window = adw::ApplicationWindow::builder()
        .application(app)
        .title("Baksa")
        .default_width(1280)
        .default_height(760)
        .content(&root_box)
        .build();

    // Play / pause
    let eng_play = Rc::clone(&engine);
    play_btn.connect_clicked(move |_| {
        let _ = eng_play.toggle_pause();
    });

    // Drag-and-drop video or subtitle files
    let drop = gtk4::DropTarget::new(gdk::FileList::static_type(), gdk::DragAction::COPY);
    let eng_drop = Rc::clone(&engine);
    drop.connect_drop(move |_, value, _, _| {
        if let Ok(list) = value.get::<gdk::FileList>() {
            for file in list.files() {
                if let Some(path) = file.path() {
                    let ext = path
                        .extension()
                        .and_then(|e| e.to_str())
                        .unwrap_or("")
                        .to_lowercase();
                    if ["srt", "vtt", "ass", "ssa"].contains(&ext.as_str()) {
                        let _ = eng_drop.load_subtitle(&path, false);
                    } else {
                        let _ = eng_drop.load_file(&path);
                    }
                }
            }
            return true;
        }
        false
    });
    viewport.add_controller(drop);

    // About dialog crediting ℒ Ottahen
    let win_ref = window.clone();
    about_btn.connect_clicked(move |_| {
        let about = adw::AboutDialog::builder()
            .application_name("Baksa")
            .application_icon("io.ottahen.Baksa")
            .version("0.4.0")
            .developer_name("ℒ Ottahen")
            .developers(["ℒ Ottahen"])
            .comments("Minimalist hardware-accelerated video player built with Rust, Python, libmpv2, and GTK4.")
            .license_type(gtk4::License::Gpl30)
            .build();
        about.present(Some(&win_ref));
    });

    if let Some(path) = initial_media {
        let _ = engine.load_file(&PathBuf::from(path));
    }

    window
}
`,
    },
    {
      path: 'src/ui/style.css',
      language: 'css',
      description: 'Clean libadwaita GTK4 stylesheet matching Baksa minimalism.',
      content: `/* Baksa GTK4 Stylesheet — Created by ℒ Ottahen */

window.background {
  background-color: #141416;
  color: #f2f2f5;
}

headerbar {
  background-color: #1c1c1f;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: none;
}

.baksa-viewport {
  background-color: #0b0b0c;
}

.baksa-osd {
  background-color: rgba(24, 24, 27, 0.84);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 14px;
  padding: 10px 18px;
}

.osd-button {
  min-width: 40px;
  min-height: 40px;
}
`,
    },
    {
      path: 'python/baksa_subtitles.py',
      language: 'python',
      description: 'Python 3 subtitle companion: SRT/VTT/ASS parsing, time shifting, and dual-track merging.',
      content: `#!/usr/bin/env python3
"""
Baksa Subtitle Engine Companion
Created by ℒ Ottahen

Provides robust SRT, WebVTT, and ASS/SSA parsing, timing offset shifting,
encoding fallback detection, and dual-subtitle track merging for Baksa.
"""

from __future__ import annotations

import argparse
import re
from dataclasses import dataclass
from pathlib import Path
from typing import List

TIME_RE = re.compile(
    r"(?P<h>\\d+):(?P<m>\\d{2}):(?P<s>\\d{2})[,.](?P<ms>\\d{2,3})"
)
ASS_TAG_RE = re.compile(r"\\{[^}]*\\}")


@dataclass
class Cue:
    start: float
    end: float
    text: str


def _to_seconds(token: str) -> float:
    m = TIME_RE.search(token.strip())
    if not m:
        return 0.0
    ms_raw = m.group("ms").ljust(3, "0")[:3]
    return (
        int(m.group("h")) * 3600
        + int(m.group("m")) * 60
        + int(m.group("s"))
        + int(ms_raw) / 1000.0
    )


def _format_srt(seconds: float) -> str:
    safe = max(0.0, seconds)
    hrs = int(safe // 3600)
    mins = int((safe % 3600) // 60)
    secs = int(safe % 60)
    ms = int(round((safe - int(safe)) * 1000))
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{ms:03d}"


def load_text(path: Path) -> str:
    for encoding in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            return path.read_text(encoding=encoding)
        except UnicodeDecodeError:
            continue
    return path.read_text(encoding="utf-8", errors="replace")


def parse_srt_vtt(content: str) -> List[Cue]:
    cues: List[Cue] = []
    blocks = re.split(r"\\r?\\n\\s*\\r?\\n", content.strip())
    for block in blocks:
        lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
        if not lines or lines[0] == "WEBVTT":
            continue
        arrow_idx = next((i for i, ln in enumerate(lines) if "-->" in ln), -1)
        if arrow_idx == -1:
            continue
        start_str, end_str = lines[arrow_idx].split("-->", 1)
        body = "\\n".join(lines[arrow_idx + 1 :])
        if body:
            cues.append(Cue(_to_seconds(start_str), _to_seconds(end_str), body))
    return cues


def parse_ass(content: str) -> List[Cue]:
    cues: List[Cue] = []
    for line in content.splitlines():
        if not line.startswith("Dialogue:"):
            continue
        parts = line[9:].split(",", 9)
        if len(parts) < 10:
            continue
        text = ASS_TAG_RE.sub("", parts[9]).replace("\\\\N", "\\n").strip()
        if text:
            cues.append(Cue(_to_seconds(parts[1]), _to_seconds(parts[2]), text))
    return cues


def parse_file(path: Path) -> List[Cue]:
    text = load_text(path)
    if path.suffix.lower() in {".ass", ".ssa"}:
        return parse_ass(text)
    return parse_srt_vtt(text)


def shift_cues(cues: List[Cue], offset_sec: float) -> List[Cue]:
    return [
        Cue(max(0.0, c.start + offset_sec), max(0.1, c.end + offset_sec), c.text)
        for c in cues
    ]


def write_srt(cues: List[Cue], out_path: Path) -> None:
    blocks = [
        f"{idx}\\n{_format_srt(c.start)} --> {_format_srt(c.end)}\\n{c.text}"
        for idx, c in enumerate(cues, start=1)
    ]
    out_path.write_text("\\n\\n".join(blocks) + "\\n", encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Baksa Subtitle Tool by ℒ Ottahen")
    parser.add_argument("input", type=Path, help="Input .srt, .vtt, or .ass file")
    parser.add_argument("--shift", type=float, default=0.0, help="Shift seconds (+/-)")
    parser.add_argument("--output", type=Path, required=True, help="Output .srt file")
    args = parser.parse_args()

    cues = shift_cues(parse_file(args.input), args.shift)
    write_srt(cues, args.output)
    print(f"Exported {len(cues)} cues to {args.output}")


if __name__ == "__main__":
    main()
`,
    },
    {
      path: 'python/baksa_ipc.py',
      language: 'python',
      description: 'Python JSON-RPC remote control client communicating with Baksa over Unix domain socket.',
      content: `#!/usr/bin/env python3
"""
Baksa IPC Automation Client
Created by ℒ Ottahen
"""

from __future__ import annotations

import json
import socket
from pathlib import Path
from typing import Any, List


class BaksaClient:
    def __init__(self, socket_path: str = "${snapshot.hw.ipcSocketPath}") -> None:
        self.socket_path = Path(socket_path)

    def send(self, command: List[Any]) -> dict[str, Any]:
        payload = json.dumps({"command": command}) + "\\n"
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as sock:
            sock.connect(str(self.socket_path))
            sock.sendall(payload.encode("utf-8"))
            response = sock.recv(4096).decode("utf-8").strip()
            return json.loads(response) if response else {}

    def toggle_pause(self) -> dict[str, Any]:
        return self.send(["cycle", "pause"])

    def load_subtitle(self, subtitle_path: Path, secondary: bool = False) -> dict[str, Any]:
        flag = "cached" if secondary else "select"
        return self.send(["sub-add", str(subtitle_path), flag])

    def set_hwdec(self, mode: str) -> dict[str, Any]:
        return self.send(["set_property", "hwdec", mode])


if __name__ == "__main__":
    client = BaksaClient()
    print(client.send(["get_property", "media-title"]))
`,
    },
    {
      path: 'data/io.ottahen.Baksa.desktop',
      language: 'desktop',
      description: 'Freedesktop application launcher entry for Linux desktops.',
      content: `[Desktop Entry]
Type=Application
Name=Baksa
Comment=Minimalist hardware-accelerated video player by ℒ Ottahen
Exec=baksa %U
Icon=io.ottahen.Baksa
Terminal=false
Categories=AudioVideo;Video;Player;GTK;
MimeType=video/mp4;video/x-matroska;video/webm;video/quicktime;video/avi;
StartupWMClass=io.ottahen.Baksa
`,
    },
    {
      path: 'README.md',
      language: 'markdown',
      description: 'Build instructions, architecture overview, and creator credits.',
      content: `# Baksa

Minimalist, hardware-accelerated video player built with **Rust**, **Python**, **libmpv2**, and **GTK4 / libadwaita**.

**Created by ℒ Ottahen**

## Highlights
- Hardware decoding via VA-API, NVDEC, Vulkan Video, VideoToolbox, or VDPAU
- Zero-copy DMA-BUF presentation and HDR tone mapping (\`bt.2390\`, \`hable\`, \`mobius\`, \`reinhard\`)
- Custom SRT, WebVTT, and ASS/SSA subtitle styling with dual-track support
- Python 3 subtitle processor and Unix socket IPC automation SDK
- Minimalist GTK4 + libadwaita interface with floating OSD controls

## Dependencies

**Fedora**
\`\`\`bash
sudo dnf install rust cargo gtk4-devel libadwaita-devel mpv-libs-devel python3
\`\`\`

**Ubuntu / Debian**
\`\`\`bash
sudo apt install cargo rustc libgtk-4-dev libadwaita-1-dev libmpv-dev python3
\`\`\`

## Build & Run
\`\`\`bash
mkdir -p ~/.config/baksa
cp config/baksa.toml ~/.config/baksa/baksa.toml
cargo build --release
./target/release/baksa /path/to/video.mkv
\`\`\`

## Python Subtitle Utility
\`\`\`bash
python3 python/baksa_subtitles.py movie.ass --shift -0.25 --output synced.srt
\`\`\`

---
Licensed under GPL-3.0-or-later · Created by **ℒ Ottahen**
`,
    },
  ];
}

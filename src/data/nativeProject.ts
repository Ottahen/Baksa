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
    (freq, idx) => `equalizer=f=${freq}:t=q:w=1.4:g=${audio.eqBands[idx].toFixed(1)}`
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

// Import the real native Rust + Python + GTK4 files as raw text so the in-app
// Native Source browser and ZIP export match /baksa-native/ verbatim.
import cargoToml from '../../baksa-native/Cargo.toml?raw';
import mainRs from '../../baksa-native/src/main.rs?raw';
import configRs from '../../baksa-native/src/config.rs?raw';
import engineModRs from '../../baksa-native/src/engine/mod.rs?raw';
import mpvBridgeRs from '../../baksa-native/src/engine/mpv_bridge.rs?raw';
import playlistRs from '../../baksa-native/src/engine/playlist.rs?raw';
import subtitlesRs from '../../baksa-native/src/engine/subtitles.rs?raw';
import ipcRs from '../../baksa-native/src/engine/ipc.rs?raw';
import uiModRs from '../../baksa-native/src/ui/mod.rs?raw';
import windowRs from '../../baksa-native/src/ui/window.rs?raw';
import styleCss from '../../baksa-native/src/ui/style.css?raw';
import pySubtitles from '../../baksa-native/python/baksa_subtitles.py?raw';
import pyIpc from '../../baksa-native/python/baksa_ipc.py?raw';
import desktopEntry from '../../baksa-native/data/io.ottahen.Baksa.desktop?raw';
import installSh from '../../baksa-native/scripts/install.sh?raw';
import readmeMd from '../../baksa-native/README.md?raw';

export function generateNativeProjectFiles(
  snapshot: NativeConfigSnapshot
): NativeSourceFile[] {
  return [
    {
      path: 'config/baksa.toml',
      language: 'toml',
      description: 'Live-synced runtime configuration generated from your current controls.',
      content: buildBaksaToml(snapshot),
    },
    {
      path: 'Cargo.toml',
      language: 'toml',
      description: 'Rust crate manifest using GTK4, libadwaita, libmpv2, clap, and Tokio.',
      content: cargoToml,
    },
    {
      path: 'src/main.rs',
      language: 'rust',
      description: 'CLI parser (clap) and GTK4 + libadwaita application entry point.',
      content: mainRs,
    },
    {
      path: 'src/config.rs',
      language: 'rust',
      description: 'Atomic TOML configuration loader and saver for baksa.toml.',
      content: configRs,
    },
    {
      path: 'src/engine/mod.rs',
      language: 'rust',
      description: 'Engine module exports.',
      content: engineModRs,
    },
    {
      path: 'src/engine/mpv_bridge.rs',
      language: 'rust',
      description: 'Hardware-accelerated libmpv2 engine: VA-API/NVDEC/Vulkan, HDR, dual subs, EQ, A–B loop, screenshots.',
      content: mpvBridgeRs,
    },
    {
      path: 'src/engine/playlist.rs',
      language: 'rust',
      description: 'Queue manager with directory scanning, M3U/M3U8 playlists, repeat, and shuffle.',
      content: playlistRs,
    },
    {
      path: 'src/engine/subtitles.rs',
      language: 'rust',
      description: 'Native Rust SRT/WebVTT parser, timing shifter, and fuzzy sidecar auto-discovery.',
      content: subtitlesRs,
    },
    {
      path: 'src/engine/ipc.rs',
      language: 'rust',
      description: 'JSON-RPC command protocol definitions for Python automation.',
      content: ipcRs,
    },
    {
      path: 'src/ui/mod.rs',
      language: 'rust',
      description: 'GTK4 CSS provider loader.',
      content: uiModRs,
    },
    {
      path: 'src/ui/window.rs',
      language: 'rust',
      description: 'Minimalist GTK4 + libadwaita window with drag-drop, shortcuts, and About dialog crediting ℒ Ottahen.',
      content: windowRs,
    },
    {
      path: 'src/ui/style.css',
      language: 'css',
      description: 'libadwaita dark minimalist GTK4 stylesheet.',
      content: styleCss,
    },
    {
      path: 'python/baksa_subtitles.py',
      language: 'python',
      description: 'Python 3 subtitle companion: SRT/VTT/ASS parser, encoding fallback, and timing shifter.',
      content: pySubtitles,
    },
    {
      path: 'python/baksa_ipc.py',
      language: 'python',
      description: 'Python Unix socket remote control SDK for Baksa.',
      content: pyIpc,
    },
    {
      path: 'scripts/install.sh',
      language: 'desktop',
      description: 'Build and install script copying baksa binary and desktop entry locally.',
      content: installSh,
    },
    {
      path: 'data/io.ottahen.Baksa.desktop',
      language: 'desktop',
      description: 'Freedesktop Linux desktop launcher entry.',
      content: desktopEntry,
    },
    {
      path: 'README.md',
      language: 'markdown',
      description: 'Dependencies, build guide, and creator credit to ℒ Ottahen.',
      content: readmeMd,
    },
  ];
}

// Baksa Configuration Schema & Persistence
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
    pub fn config_path() -> Option<PathBuf> {
        ProjectDirs::from("io", "ottahen", "Baksa")
            .map(|dirs| dirs.config_dir().join("baksa.toml"))
    }

    pub fn load_or_default() -> Result<Self> {
        if let Some(path) = Self::config_path() {
            if path.exists() {
                let raw = fs::read_to_string(&path)
                    .with_context(|| format!("Failed reading {}", path.display()))?;
                return toml::from_str(&raw).context("Invalid TOML in baksa.toml");
            }
        }
        Ok(Self::default())
    }

    #[allow(dead_code)]
    pub fn save(&self) -> Result<()> {
        let path = Self::config_path().context("Could not resolve config directory")?;
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }
        let tmp = path.with_extension("toml.tmp");
        let serialized = toml::to_string_pretty(self)?;
        fs::write(&tmp, serialized)?;
        fs::rename(tmp, path)?;
        Ok(())
    }
}

impl Default for BaksaConfig {
    fn default() -> Self {
        Self {
            video: VideoConfig {
                hwdec: "auto-safe".into(),
                gpu_api: "vulkan".into(),
                zero_copy_dmabuf: true,
                tone_mapping: "bt.2390".into(),
                deinterlace: "auto".into(),
                interpolation: true,
                decoder_threads: 0,
                brightness: 0,
                contrast: 0,
                saturation: 0,
                aspect_override: "auto".into(),
                rotation: 0,
            },
            subtitles: SubtitleConfig {
                font_family: "Plus Jakarta Sans".into(),
                font_size: 22,
                text_color: "#FFFFFF".into(),
                background_color: "#000000".into(),
                background_opacity: 0.52,
                outline_width: 1.6,
                vertical_offset_pct: 10,
                letter_spacing: 0.1,
                dual_track_enabled: true,
            },
            audio: AudioConfig {
                exclusive_output: false,
                delay_ms: 0,
                dialogue_normalize: false,
                eq_preset: "Flat".into(),
                lavfi_eq: String::new(),
            },
            cache: CacheConfig {
                demuxer_max_seconds: 60,
                ipc_socket: "/tmp/baksa.sock".into(),
            },
        }
    }
}

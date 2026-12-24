// Baksa Hardware-Accelerated libmpv2 Engine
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
        let mpv = Mpv::new().map_err(|e| anyhow!("Failed to initialize libmpv: {e:?}"))?;

        // Hardware decoding & zero-copy DMA-BUF presentation
        mpv.set_property("vo", "gpu-next")?;
        mpv.set_property("gpu-api", cfg.video.gpu_api.as_str())?;
        mpv.set_property("hwdec", cfg.video.hwdec.as_str())?;
        mpv.set_property("hwdec-codecs", "all")?;
        if cfg.video.zero_copy_dmabuf {
            let _ = mpv.set_property("gpu-context", "waylandvk");
            let _ = mpv.set_property("vd-lavc-dr", true);
        }

        // HDR tone-mapping, deinterlacing & motion smoothing
        mpv.set_property("tone-mapping", cfg.video.tone_mapping.as_str())?;
        mpv.set_property("deinterlace", cfg.video.deinterlace.as_str())?;
        mpv.set_property("interpolation", cfg.video.interpolation)?;
        mpv.set_property("vd-lavc-threads", cfg.video.decoder_threads as i64)?;
        mpv.set_property("video-sync", "display-resample")?;

        // Live color & geometry overrides
        mpv.set_property("brightness", cfg.video.brightness as i64)?;
        mpv.set_property("contrast", cfg.video.contrast as i64)?;
        mpv.set_property("saturation", cfg.video.saturation as i64)?;
        mpv.set_property("video-rotate", cfg.video.rotation as i64)?;
        if cfg.video.aspect_override != "auto" && cfg.video.aspect_override != "fill" {
            let _ = mpv.set_property("video-aspect-override", cfg.video.aspect_override.as_str());
        }

        // Custom subtitle styling & fuzzy discovery
        mpv.set_property("sub-font", cfg.subtitles.font_family.as_str())?;
        mpv.set_property("sub-font-size", cfg.subtitles.font_size as i64)?;
        mpv.set_property("sub-color", cfg.subtitles.text_color.as_str())?;
        mpv.set_property("sub-border-size", cfg.subtitles.outline_width as f64)?;
        mpv.set_property("sub-auto", "fuzzy")?;
        mpv.set_property("blend-subtitles", "yes")?;
        mpv.set_property("sub-pos", (100 - cfg.subtitles.vertical_offset_pct) as i64)?;

        // Audio output, pitch-preserved speed, software boost ceiling, 10-band lavfi EQ
        mpv.set_property("volume-max", 200_i64)?;
        mpv.set_property("audio-pitch-correction", true)?;
        mpv.set_property("audio-exclusive", cfg.audio.exclusive_output)?;
        mpv.set_property("audio-delay", (cfg.audio.delay_ms as f64) / 1000.0)?;
        if !cfg.audio.lavfi_eq.is_empty() {
            let filter = format!("lavfi=[{}]", cfg.audio.lavfi_eq);
            let _ = mpv.set_property("af", filter.as_str());
        }

        // Demuxer cache & Unix IPC socket for Python automation scripts
        mpv.set_property("cache", true)?;
        mpv.set_property("demuxer-readahead-secs", cfg.cache.demuxer_max_seconds as i64)?;
        mpv.set_property("input-ipc-server", cfg.cache.ipc_socket.as_str())?;

        Ok(Self { mpv })
    }

    pub fn load_file(&self, path: &Path) -> Result<()> {
        let target = path.to_str().ok_or_else(|| anyhow!("Non-UTF-8 media path"))?;
        self.mpv.command("loadfile", &[target, "replace"])?;
        Ok(())
    }

    pub fn load_subtitle(&self, sub_path: &Path, secondary: bool) -> Result<()> {
        let target = sub_path.to_str().ok_or_else(|| anyhow!("Non-UTF-8 subtitle path"))?;
        if secondary {
            self.mpv.command("sub-add", &[target, "cached"])?;
            let count: i64 = self.mpv.get_property("track-list/count")?;
            self.mpv.set_property("secondary-sid", count)?;
        } else {
            self.mpv.command("sub-add", &[target, "select"])?;
        }
        Ok(())
    }

    pub fn toggle_pause(&self) -> Result<bool> {
        let paused: bool = self.mpv.get_property("pause").unwrap_or(false);
        let next = !paused;
        self.mpv.set_property("pause", next)?;
        Ok(next)
    }

    pub fn seek_relative(&self, seconds: f64) -> Result<()> {
        let arg = format!("{seconds:.2}");
        self.mpv.command("seek", &[&arg, "relative"])?;
        Ok(())
    }

    pub fn set_volume(&self, volume: f64) -> Result<()> {
        self.mpv.set_property("volume", volume.clamp(0.0, 200.0))?;
        Ok(())
    }

    pub fn toggle_mute(&self) -> Result<bool> {
        let muted: bool = self.mpv.get_property("mute").unwrap_or(false);
        let next = !muted;
        self.mpv.set_property("mute", next)?;
        Ok(next)
    }

    pub fn adjust_speed(&self, delta: f64) -> Result<f64> {
        let cur: f64 = self.mpv.get_property("speed").unwrap_or(1.0);
        let next = (cur + delta).clamp(0.25, 4.0);
        self.mpv.set_property("speed", next)?;
        Ok(next)
    }

    pub fn toggle_subtitles(&self) -> Result<bool> {
        let vis: bool = self.mpv.get_property("sub-visibility").unwrap_or(true);
        let next = !vis;
        self.mpv.set_property("sub-visibility", next)?;
        Ok(next)
    }

    pub fn shift_subtitle_delay(&self, delta_seconds: f64) -> Result<f64> {
        let cur: f64 = self.mpv.get_property("sub-delay").unwrap_or(0.0);
        let next = (cur + delta_seconds).clamp(-30.0, 30.0);
        self.mpv.set_property("sub-delay", next)?;
        Ok(next)
    }

    pub fn frame_step(&self, forward: bool) -> Result<()> {
        let cmd = if forward { "frame-step" } else { "frame-back-step" };
        self.mpv.command(cmd, &[])?;
        Ok(())
    }

    pub fn cycle_ab_loop(&self) -> Result<()> {
        self.mpv.command("ab-loop", &[])?;
        Ok(())
    }

    pub fn screenshot(&self) -> Result<()> {
        self.mpv.command("screenshot", &["subtitles"])?;
        Ok(())
    }

    pub fn set_hwdec(&self, backend: &str) -> Result<()> {
        self.mpv.set_property("hwdec", backend)?;
        Ok(())
    }
}

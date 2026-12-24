// Baksa Native Rust Subtitle Parser & Discovery
// Created by ℒ Ottahen

use std::fs;
use std::path::{Path, PathBuf};

const SUB_EXTS: &[&str] = &["srt", "vtt", "ass", "ssa"];

#[derive(Debug, Clone)]
pub struct SubtitleCue {
    pub start_secs: f64,
    pub end_secs: f64,
    pub text: String,
}

pub fn is_subtitle_file(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|ext| SUB_EXTS.contains(&ext.to_ascii_lowercase().as_str()))
        .unwrap_or(false)
}

/// Automatically discovers matching sidecar subtitle files next to a video file.
pub fn discover_sidecar_subtitles(video_path: &Path) -> Vec<PathBuf> {
    let Some(parent) = video_path.parent() else { return Vec::new() };
    let Some(stem) = video_path.file_stem().and_then(|s| s.to_str()) else { return Vec::new() };
    let stem_lower = stem.to_ascii_lowercase();

    let Ok(entries) = fs::read_dir(parent) else { return Vec::new() };
    let mut matches: Vec<PathBuf> = entries
        .filter_map(|e| e.ok().map(|entry| entry.path()))
        .filter(|path| {
            if !is_subtitle_file(path) {
                return false;
            }
            path.file_stem()
                .and_then(|s| s.to_str())
                .map(|s| s.to_ascii_lowercase().starts_with(&stem_lower))
                .unwrap_or(false)
        })
        .collect();
    matches.sort();
    matches
}

fn parse_timestamp(raw: &str) -> f64 {
    let normalized = raw.trim().replace(',', ".");
    let parts: Vec<&str> = normalized.split(':').collect();
    match parts.as_slice() {
        [h, m, s] => {
            h.parse::<f64>().unwrap_or(0.0) * 3600.0
                + m.parse::<f64>().unwrap_or(0.0) * 60.0
                + s.parse::<f64>().unwrap_or(0.0)
        }
        [m, s] => m.parse::<f64>().unwrap_or(0.0) * 60.0 + s.parse::<f64>().unwrap_or(0.0),
        _ => normalized.parse::<f64>().unwrap_or(0.0),
    }
}

pub fn parse_srt_or_vtt(content: &str) -> Vec<SubtitleCue> {
    let mut cues = Vec::new();
    let cleaned = content.trim_start_matches('\u{feff}').replace("\r\n", "\n");
    for block in cleaned.split("\n\n") {
        let lines: Vec<&str> = block.lines().map(str::trim).filter(|l| !l.is_empty()).collect();
        if lines.is_empty() || lines[0] == "WEBVTT" {
            continue;
        }
        let Some(arrow_idx) = lines.iter().position(|l| l.contains("-->")) else { continue };
        let mut split = lines[arrow_idx].split("-->");
        let Some(start_raw) = split.next() else { continue };
        let Some(end_raw) = split.next().and_then(|s| s.split_whitespace().next()) else { continue };
        let body = lines[arrow_idx + 1..].join("\n");
        if !body.is_empty() {
            cues.push(SubtitleCue {
                start_secs: parse_timestamp(start_raw),
                end_secs: parse_timestamp(end_raw),
                text: body,
            });
        }
    }
    cues
}

pub fn shift_cues(cues: &mut [SubtitleCue], offset_secs: f64) {
    for cue in cues.iter_mut() {
        cue.start_secs = (cue.start_secs + offset_secs).max(0.0);
        cue.end_secs = (cue.end_secs + offset_secs).max(cue.start_secs + 0.1);
    }
}

// Baksa Queue & Playlist Manager
// Created by ℒ Ottahen

use std::fs;
use std::path::{Path, PathBuf};

const VIDEO_EXTS: &[&str] = &["mp4", "mkv", "webm", "mov", "avi", "m4v", "ts", "flv", "ogv", "wmv"];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RepeatMode {
    Off,
    One,
    All,
}

#[derive(Debug, Clone)]
pub struct Playlist {
    items: Vec<PathBuf>,
    current_index: usize,
    repeat: RepeatMode,
    shuffle: bool,
}

impl Playlist {
    pub fn new() -> Self {
        Self {
            items: Vec::new(),
            current_index: 0,
            repeat: RepeatMode::All,
            shuffle: false,
        }
    }

    pub fn is_supported_video(path: &Path) -> bool {
        path.extension()
            .and_then(|e| e.to_str())
            .map(|ext| VIDEO_EXTS.contains(&ext.to_ascii_lowercase().as_str()))
            .unwrap_or(false)
    }

    pub fn add_path(&mut self, path: PathBuf) {
        if path.is_dir() {
            if let Ok(entries) = fs::read_dir(&path) {
                let mut found: Vec<PathBuf> = entries
                    .filter_map(|e| e.ok().map(|entry| entry.path()))
                    .filter(|p| Self::is_supported_video(p))
                    .collect();
                found.sort();
                self.items.extend(found);
            }
        } else if path.extension().and_then(|e| e.to_str()).map(|s| s.eq_ignore_ascii_case("m3u") || s.eq_ignore_ascii_case("m3u8")).unwrap_or(false) {
            self.load_m3u(&path);
        } else if Self::is_supported_video(&path) {
            self.items.push(path);
        }
    }

    pub fn load_m3u(&mut self, m3u_path: &Path) {
        let Ok(content) = fs::read_to_string(m3u_path) else { return };
        let base_dir = m3u_path.parent().unwrap_or_else(|| Path::new("."));
        for line in content.lines() {
            let trimmed = line.trim();
            if trimmed.is_empty() || trimmed.starts_with('#') {
                continue;
            }
            let candidate = PathBuf::from(trimmed);
            let resolved = if candidate.is_absolute() {
                candidate
            } else {
                base_dir.join(candidate)
            };
            if Self::is_supported_video(&resolved) {
                self.items.push(resolved);
            }
        }
    }

    pub fn current(&self) -> Option<&Path> {
        self.items.get(self.current_index).map(PathBuf::as_path)
    }

    pub fn len(&self) -> usize {
        self.items.len()
    }

    pub fn items(&self) -> &[PathBuf] {
        &self.items
    }

    pub fn select(&mut self, index: usize) -> Option<&Path> {
        if index < self.items.len() {
            self.current_index = index;
            self.current()
        } else {
            None
        }
    }

    pub fn next(&mut self) -> Option<&Path> {
        if self.items.is_empty() {
            return None;
        }
        match self.repeat {
            RepeatMode::One => self.current(),
            RepeatMode::All => {
                self.current_index = (self.current_index + 1) % self.items.len();
                self.current()
            }
            RepeatMode::Off => {
                if self.current_index + 1 < self.items.len() {
                    self.current_index += 1;
                    self.current()
                } else {
                    None
                }
            }
        }
    }

    pub fn previous(&mut self) -> Option<&Path> {
        if self.items.is_empty() {
            return None;
        }
        if self.current_index == 0 {
            self.current_index = self.items.len() - 1;
        } else {
            self.current_index -= 1;
        }
        self.current()
    }

    pub fn cycle_repeat(&mut self) -> RepeatMode {
        self.repeat = match self.repeat {
            RepeatMode::Off => RepeatMode::All,
            RepeatMode::All => RepeatMode::One,
            RepeatMode::One => RepeatMode::Off,
        };
        self.repeat
    }

    pub fn toggle_shuffle(&mut self) -> bool {
        self.shuffle = !self.shuffle;
        self.shuffle
    }
}

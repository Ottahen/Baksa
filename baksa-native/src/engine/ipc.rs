// Baksa Async IPC Bridge (for Python scripts & automation)
// Created by ℒ Ottahen

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "cmd", rename_all = "snake_case")]
pub enum IpcCommand {
    TogglePause,
    Seek { seconds: f64 },
    SetVolume { volume: f64 },
    LoadFile { path: String },
    LoadSubtitle { path: String, secondary: bool },
    SetHwdec { backend: String },
    Screenshot,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IpcResponse {
    pub ok: bool,
    pub message: String,
}

impl IpcResponse {
    pub fn success(message: impl Into<String>) -> Self {
        Self { ok: true, message: message.into() }
    }

    #[allow(dead_code)]
    pub fn error(message: impl Into<String>) -> Self {
        Self { ok: false, message: message.into() }
    }
}

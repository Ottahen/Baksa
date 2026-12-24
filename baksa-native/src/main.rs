// Baksa Video Player
// Created by ℒ Ottahen

mod config;
mod engine;
mod ui;

use anyhow::Result;
use clap::Parser;
use gtk4::prelude::*;
use libadwaita as adw;
use std::path::PathBuf;
use std::sync::Arc;
use tracing::info;

const APP_ID: &str = "io.ottahen.Baksa";

#[derive(Debug, Parser)]
#[command(name = "baksa", author = "ℒ Ottahen", version, about = "Minimalist hardware-accelerated video player")]
struct CliArgs {
    /// Video files, folders, or playlists to open on launch
    inputs: Vec<PathBuf>,

    /// Optional subtitle file (.srt, .vtt, .ass) to attach
    #[arg(short, long)]
    sub: Option<PathBuf>,

    /// Override hardware decoding backend (auto-safe, vaapi, nvdec, vulkan, videotoolbox, vdpau, software)
    #[arg(long)]
    hwdec: Option<String>,

    /// Start in fullscreen mode
    #[arg(short, long)]
    fullscreen: bool,
}

fn main() -> Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::from_default_env())
        .init();

    let args = CliArgs::parse();
    let mut cfg = config::BaksaConfig::load_or_default()?;

    if let Some(hw) = args.hwdec {
        cfg.video.hwdec = hw;
    }

    let cfg = Arc::new(cfg);
    let app = adw::Application::builder()
        .application_id(APP_ID)
        .build();

    app.connect_startup(|_| {
        ui::load_stylesheet();
    });

    let initial_inputs = args.inputs;
    let initial_sub = args.sub;
    let start_fullscreen = args.fullscreen;

    app.connect_activate(move |application| {
        info!(
            "Starting Baksa v{} by ℒ Ottahen (hwdec={}, gpu_api={})",
            env!("CARGO_PKG_VERSION"),
            cfg.video.hwdec,
            cfg.video.gpu_api
        );
        let window = ui::window::build_main_window(
            application,
            &cfg,
            initial_inputs.clone(),
            initial_sub.clone(),
            start_fullscreen,
        );
        window.present();
    });

    app.run_with_args::<&str>(&[]);
    Ok(())
}

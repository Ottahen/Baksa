// Baksa Minimalist GTK4 / libadwaita Interface
// Created by ℒ Ottahen

use crate::config::BaksaConfig;
use crate::engine::mpv_bridge::BaksaEngine;
use crate::engine::playlist::Playlist;
use crate::engine::subtitles;
use gtk4::gdk;
use gtk4::gio;
use gtk4::prelude::*;
use libadwaita as adw;
use libadwaita::prelude::*;
use std::cell::RefCell;
use std::path::PathBuf;
use std::rc::Rc;

pub fn build_main_window(
    app: &adw::Application,
    cfg: &BaksaConfig,
    initial_inputs: Vec<PathBuf>,
    initial_sub: Option<PathBuf>,
    start_fullscreen: bool,
) -> adw::ApplicationWindow {
    let engine = Rc::new(BaksaEngine::new(cfg).expect("Failed to initialize libmpv2 engine"));
    let playlist = Rc::new(RefCell::new(Playlist::new()));

    for path in initial_inputs {
        playlist.borrow_mut().add_path(path);
    }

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

    let viewport = gtk4::GLArea::builder()
        .hexpand(true)
        .vexpand(true)
        .css_classes(["baksa-viewport"])
        .build();

    let overlay = gtk4::Overlay::builder().child(&viewport).build();

    // Floating OSD transport controls
    let prev_btn = gtk4::Button::builder()
        .icon_name("media-skip-backward-symbolic")
        .css_classes(["flat", "baksa-osd-button"])
        .build();
    let play_btn = gtk4::Button::builder()
        .icon_name("media-playback-start-symbolic")
        .css_classes(["circular", "baksa-osd-button"])
        .build();
    let next_btn = gtk4::Button::builder()
        .icon_name("media-skip-forward-symbolic")
        .css_classes(["flat", "baksa-osd-button"])
        .build();
    let sub_btn = gtk4::Button::builder()
        .icon_name("media-view-subtitles-symbolic")
        .tooltip_text("Toggle subtitles (C)")
        .css_classes(["flat", "baksa-osd-button"])
        .build();
    let shot_btn = gtk4::Button::builder()
        .icon_name("camera-photo-symbolic")
        .tooltip_text("Screenshot (S)")
        .css_classes(["flat", "baksa-osd-button"])
        .build();
    let fs_btn = gtk4::Button::builder()
        .icon_name("view-fullscreen-symbolic")
        .tooltip_text("Fullscreen (F)")
        .css_classes(["flat", "baksa-osd-button"])
        .build();

    let osd_bar = gtk4::Box::builder()
        .orientation(gtk4::Orientation::Horizontal)
        .spacing(8)
        .halign(gtk4::Align::Center)
        .valign(gtk4::Align::End)
        .margin_bottom(22)
        .css_classes(["baksa-osd"])
        .build();
    osd_bar.append(&prev_btn);
    osd_bar.append(&play_btn);
    osd_bar.append(&next_btn);
    osd_bar.append(&sub_btn);
    osd_bar.append(&shot_btn);
    osd_bar.append(&fs_btn);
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

    // Load initial item + sidecar subtitles
    if let Some(first) = playlist.borrow().current().map(PathBuf::from) {
        let _ = engine.load_file(&first);
        for sidecar in subtitles::discover_sidecar_subtitles(&first) {
            let _ = engine.load_subtitle(&sidecar, false);
        }
    }
    if let Some(sub_path) = initial_sub {
        let _ = engine.load_subtitle(&sub_path, false);
    }

    // Open Media native dialog
    let win_open = window.clone();
    let eng_open = Rc::clone(&engine);
    let pl_open = Rc::clone(&playlist);
    open_btn.connect_clicked(move |_| {
        let dialog = gtk4::FileDialog::builder().title("Open Media").build();
        let eng = Rc::clone(&eng_open);
        let pl = Rc::clone(&pl_open);
        dialog.open(Some(&win_open), gio::Cancellable::NONE, move |res| {
            if let Ok(file) = res {
                if let Some(path) = file.path() {
                    if subtitles::is_subtitle_file(&path) {
                        let _ = eng.load_subtitle(&path, false);
                    } else {
                        pl.borrow_mut().add_path(path.clone());
                        let _ = eng.load_file(&path);
                        for sidecar in subtitles::discover_sidecar_subtitles(&path) {
                            let _ = eng.load_subtitle(&sidecar, false);
                        }
                    }
                }
            }
        });
    });

    // Transport handlers
    {
        let eng = Rc::clone(&engine);
        play_btn.connect_clicked(move |_| {
            let _ = eng.toggle_pause();
        });
    }
    {
        let eng = Rc::clone(&engine);
        let pl = Rc::clone(&playlist);
        prev_btn.connect_clicked(move |_| {
            if let Some(path) = pl.borrow_mut().previous().map(PathBuf::from) {
                let _ = eng.load_file(&path);
            }
        });
    }
    {
        let eng = Rc::clone(&engine);
        let pl = Rc::clone(&playlist);
        next_btn.connect_clicked(move |_| {
            if let Some(path) = pl.borrow_mut().next().map(PathBuf::from) {
                let _ = eng.load_file(&path);
            }
        });
    }
    {
        let eng = Rc::clone(&engine);
        sub_btn.connect_clicked(move |_| {
            let _ = eng.toggle_subtitles();
        });
    }
    {
        let eng = Rc::clone(&engine);
        shot_btn.connect_clicked(move |_| {
            let _ = eng.screenshot();
        });
    }
    {
        let win_fs = window.clone();
        fs_btn.connect_clicked(move |_| {
            if win_fs.is_fullscreen() {
                win_fs.unfullscreen();
            } else {
                win_fs.fullscreen();
            }
        });
    }

    // Drag & drop support for video & subtitle files
    let drop = gtk4::DropTarget::new(gdk::FileList::static_type(), gdk::DragAction::COPY);
    {
        let eng = Rc::clone(&engine);
        let pl = Rc::clone(&playlist);
        drop.connect_drop(move |_, value, _, _| {
            if let Ok(list) = value.get::<gdk::FileList>() {
                for file in list.files() {
                    if let Some(path) = file.path() {
                        if subtitles::is_subtitle_file(&path) {
                            let _ = eng.load_subtitle(&path, false);
                        } else {
                            pl.borrow_mut().add_path(path.clone());
                            let _ = eng.load_file(&path);
                        }
                    }
                }
                return true;
            }
            false
        });
    }
    viewport.add_controller(drop);

    // Keyboard shortcuts controller
    let keys = gtk4::EventControllerKey::new();
    {
        let eng = Rc::clone(&engine);
        let win_k = window.clone();
        keys.connect_key_pressed(move |_, key, _, _| match key {
            gdk::Key::space | gdk::Key::k | gdk::Key::K => {
                let _ = eng.toggle_pause();
                gtk4::glib::Propagation::Stop
            }
            gdk::Key::Left => {
                let _ = eng.seek_relative(-5.0);
                gtk4::glib::Propagation::Stop
            }
            gdk::Key::Right => {
                let _ = eng.seek_relative(5.0);
                gtk4::glib::Propagation::Stop
            }
            gdk::Key::j | gdk::Key::J => {
                let _ = eng.seek_relative(-10.0);
                gtk4::glib::Propagation::Stop
            }
            gdk::Key::l | gdk::Key::L => {
                let _ = eng.cycle_ab_loop();
                gtk4::glib::Propagation::Stop
            }
            gdk::Key::comma => {
                let _ = eng.frame_step(false);
                gtk4::glib::Propagation::Stop
            }
            gdk::Key::period => {
                let _ = eng.frame_step(true);
                gtk4::glib::Propagation::Stop
            }
            gdk::Key::m | gdk::Key::M => {
                let _ = eng.toggle_mute();
                gtk4::glib::Propagation::Stop
            }
            gdk::Key::c | gdk::Key::C => {
                let _ = eng.toggle_subtitles();
                gtk4::glib::Propagation::Stop
            }
            gdk::Key::s | gdk::Key::S => {
                let _ = eng.screenshot();
                gtk4::glib::Propagation::Stop
            }
            gdk::Key::bracketleft => {
                let _ = eng.adjust_speed(-0.25);
                gtk4::glib::Propagation::Stop
            }
            gdk::Key::bracketright => {
                let _ = eng.adjust_speed(0.25);
                gtk4::glib::Propagation::Stop
            }
            gdk::Key::f | gdk::Key::F => {
                if win_k.is_fullscreen() {
                    win_k.unfullscreen();
                } else {
                    win_k.fullscreen();
                }
                gtk4::glib::Propagation::Stop
            }
            _ => gtk4::glib::Propagation::Proceed,
        });
    }
    window.add_controller(keys);

    // About dialog crediting ℒ Ottahen
    let win_about = window.clone();
    about_btn.connect_clicked(move |_| {
        let about = adw::AboutDialog::builder()
            .application_name("Baksa")
            .application_icon("io.ottahen.Baksa")
            .version(env!("CARGO_PKG_VERSION"))
            .developer_name("ℒ Ottahen")
            .developers(["ℒ Ottahen"])
            .comments("Minimalist hardware-accelerated video player written in Rust with Python tooling, libmpv2, and GTK4.")
            .license_type(gtk4::License::Gpl30)
            .build();
        about.present(Some(&win_about));
    });

    if start_fullscreen {
        window.fullscreen();
    }

    window
}

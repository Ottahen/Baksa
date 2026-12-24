// Baksa UI Modules
// Created by ℒ Ottahen

pub mod window;

use gtk4::gdk::Display;
use gtk4::CssProvider;

pub fn load_stylesheet() {
    let provider = CssProvider::new();
    provider.load_from_string(include_str!("style.css"));
    if let Some(display) = Display::default() {
        gtk4::style_context_add_provider_for_display(
            &display,
            &provider,
            gtk4::STYLE_PROVIDER_PRIORITY_APPLICATION,
        );
    }
}

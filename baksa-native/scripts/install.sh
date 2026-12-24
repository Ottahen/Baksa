#!/usr/bin/env bash
set -euo pipefail

# Baksa Native Installer — Created by ℒ Ottahen
echo "Building Baksa (Rust + GTK4 + libadwaita + libmpv2)..."

if ! command -v cargo >/dev/null 2>&1; then
  echo "cargo not found. Install Rust via https://rustup.rs first."
  exit 1
fi

mkdir -p "${HOME}/.config/baksa"
if [ ! -f "${HOME}/.config/baksa/baksa.toml" ]; then
  cp config/baksa.toml "${HOME}/.config/baksa/baksa.toml"
fi

cargo build --release

mkdir -p "${HOME}/.local/bin" "${HOME}/.local/share/applications"
cp target/release/baksa "${HOME}/.local/bin/baksa"
cp data/io.ottahen.Baksa.desktop "${HOME}/.local/share/applications/io.ottahen.Baksa.desktop"

echo "Installed baksa to ~/.local/bin/baksa"

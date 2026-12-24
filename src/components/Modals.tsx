import React from 'react';
import { X } from 'lucide-react';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-baksa-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1e1e22] border border-neutral-200 dark:border-white/12 p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#3584e4] flex items-center justify-center shrink-0">
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="3"
                  y="4.5"
                  width="18"
                  height="15"
                  rx="3"
                  stroke="white"
                  strokeWidth="1.8"
                />
                <path
                  d="M10 8.8L15.4 12L10 15.2V8.8Z"
                  fill="white"
                />
              </svg>
            </div>
            <div>
              <h2
                id="about-baksa-title"
                className="font-display text-xl font-semibold text-neutral-900 dark:text-white leading-tight"
              >
                Baksa
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Minimalist Video Player
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
          A calm, distraction-free media player designed around hardware-accelerated decoding, customizable SRT/VTT/ASS dual subtitles, real-time color grading, and a native Rust, Python, and GTK4 architecture.
        </p>

        <div className="rounded-xl bg-neutral-100 dark:bg-[#161619] border border-neutral-200 dark:border-white/8 divide-y divide-neutral-200 dark:divide-white/8 text-xs">
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="text-neutral-500 dark:text-neutral-400">Creator</span>
            <span className="font-medium text-neutral-900 dark:text-white">ℒ Ottahen</span>
          </div>
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="text-neutral-500 dark:text-neutral-400">Native Stack</span>
            <span className="font-mono text-neutral-800 dark:text-neutral-200">
              Rust · Python · GTK4 · libmpv2
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="text-neutral-500 dark:text-neutral-400">License</span>
            <span className="text-neutral-800 dark:text-neutral-200">GPL-3.0-or-later</span>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            onClick={onClose}
            className="h-9 px-4 rounded-lg text-xs font-medium bg-[#3584e4] hover:bg-[#1c71d8] text-white transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: 'Space / K', action: 'Play or pause' },
  { key: '← / →', action: 'Seek back / forward 5 seconds' },
  { key: 'J / L', action: 'Seek back 10s / cycle A–B loop' },
  { key: ', / .', action: 'Step backward / forward one frame' },
  { key: '↑ / ↓', action: 'Adjust volume (up to 200% boost)' },
  { key: 'M', action: 'Toggle mute' },
  { key: '[ / ]', action: 'Decrease / increase playback speed' },
  { key: 'C', action: 'Toggle subtitle display' },
  { key: 'S', action: 'Save screenshot (PNG)' },
  { key: 'F', action: 'Toggle fullscreen' },
  { key: 'Ctrl + I', action: 'Toggle playback inspector' },
  { key: 'Ctrl + O', action: 'Open local video or subtitle file' },
  { key: '?', action: 'Open keyboard shortcuts' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1e1e22] border border-neutral-200 dark:border-white/12 p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2
            id="shortcuts-title"
            className="font-display text-lg font-semibold text-neutral-900 dark:text-white"
          >
            Keyboard Shortcuts
          </h2>
          <button
            onClick={onClose}
            aria-label="Close shortcuts"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-neutral-200 dark:divide-white/8 max-h-[60vh] overflow-y-auto baksa-scroll">
          {SHORTCUTS.map((row) => (
            <div
              key={row.key}
              className="py-2.5 flex items-center justify-between gap-4 text-xs"
            >
              <span className="text-neutral-600 dark:text-neutral-300">{row.action}</span>
              <kbd className="font-mono text-[11px] px-2 py-1 rounded bg-neutral-100 dark:bg-white/10 text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-white/10 whitespace-nowrap shrink-0">
                {row.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import {
  AudioSettings,
  HwAccelConfig,
  SubtitleStyle,
  VideoAdjustments,
} from '../types/baksa';
import { generateNativeProjectFiles } from '../data/nativeProject';

interface NativeSourcePanelProps {
  hwConfig: HwAccelConfig;
  subtitleStyle: SubtitleStyle;
  audioSettings: AudioSettings;
  videoAdj: VideoAdjustments;
}

export const NativeSourcePanel: React.FC<NativeSourcePanelProps> = ({
  hwConfig,
  subtitleStyle,
  audioSettings,
  videoAdj,
}) => {
  const files = useMemo(
    () =>
      generateNativeProjectFiles({
        hw: hwConfig,
        subtitleStyle,
        audio: audioSettings,
        video: videoAdj,
      }),
    [hwConfig, subtitleStyle, audioSettings, videoAdj]
  );

  const [activePath, setActivePath] = useState(files[0].path);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);

  const activeFile = files.find((f) => f.path === activePath) ?? files[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadZip = async () => {
    setExporting(true);
    try {
      const zip = new JSZip();
      const root = zip.folder('baksa');
      if (!root) return;
      for (const file of files) {
        root.file(file.path, file.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'baksa-rust-python-gtk4.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Header */}
      <div className="px-6 py-5 border-b border-neutral-200 dark:border-white/8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 shrink-0">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white">
            Native Source
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Rust, libmpv2, Python 3, and GTK4 / libadwaita source tree synced with your live <span className="font-mono text-xs">baksa.toml</span> preferences. Created by ℒ Ottahen.
          </p>
        </div>
        <button
          onClick={handleDownloadZip}
          disabled={exporting}
          className="h-9 px-4 rounded-lg text-xs font-medium bg-[#3584e4] hover:bg-[#1c71d8] text-white flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          <Download className="w-3.5 h-3.5" />
          {exporting ? 'Packaging…' : 'Download Project (.zip)'}
        </button>
      </div>

      {/* Split tree + viewer */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        <aside className="w-full md:w-[270px] shrink-0 border-b md:border-b-0 md:border-r border-neutral-200 dark:border-white/8 bg-white dark:bg-[#18181b] overflow-y-auto baksa-scroll p-2.5 space-y-0.5 max-h-[200px] md:max-h-none">
          {files.map((file) => {
            const active = file.path === activeFile.path;
            return (
              <button
                key={file.path}
                onClick={() => setActivePath(file.path)}
                className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs transition-colors ${
                  active
                    ? 'bg-[#3584e4]/14 text-[#1c71d8] dark:text-[#78aeed] font-medium'
                    : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/6'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-70" />
                <span className="font-mono truncate">{file.path}</span>
              </button>
            );
          })}
        </aside>

        <div className="flex-1 min-w-0 flex flex-col min-h-0 bg-[#f8f8fa] dark:bg-[#111113]">
          <div className="px-5 py-3 border-b border-neutral-200 dark:border-white/8 flex items-center justify-between gap-4 shrink-0 bg-white dark:bg-[#18181b]">
            <div className="min-w-0">
              <p className="font-mono text-xs font-medium text-neutral-900 dark:text-white truncate">
                {activeFile.path}
              </p>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                {activeFile.description}
              </p>
            </div>
            <button
              onClick={handleCopy}
              className="h-8 px-3 rounded-md text-xs font-medium bg-neutral-100 dark:bg-white/8 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-white/14 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>

          <div className="flex-1 overflow-auto baksa-scroll p-5">
            <pre className="font-mono text-[12.5px] leading-relaxed text-neutral-800 dark:text-neutral-200 whitespace-pre">
              {activeFile.content}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};

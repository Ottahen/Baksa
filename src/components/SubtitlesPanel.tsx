import React, { useMemo, useRef, useState } from 'react';
import { Download, RotateCcw, Search, Upload } from 'lucide-react';
import { MediaItem, SubtitleStyle, SubtitleTrack } from '../types/baksa';
import {
  downloadTextFile,
  exportCuesToSrt,
  exportCuesToVtt,
  formatTimecode,
} from '../utils/subtitleParser';

interface SubtitlesPanelProps {
  media: MediaItem;
  currentTime: number;
  subtitlesEnabled: boolean;
  onToggleSubtitles: () => void;
  primarySubId: string | null;
  secondarySubId: string | null;
  onSelectPrimary: (id: string | null) => void;
  onSelectSecondary: (id: string | null) => void;
  subtitleOffset: number;
  onOffsetChange: (sec: number) => void;
  subtitleStyle: SubtitleStyle;
  onStyleChange: (patch: Partial<SubtitleStyle>) => void;
  onResetStyle: () => void;
  onLoadSubtitleFile: (file: File) => void;
  onUpdateCueText: (trackId: string, cueId: string, text: string) => void;
  onSeekToCue: (seconds: number) => void;
}

const FONT_FAMILIES = [
  'Plus Jakarta Sans, sans-serif',
  'Outfit, sans-serif',
  'JetBrains Mono, monospace',
  'Georgia, serif',
  'system-ui, sans-serif',
];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(0,0,0,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const SubtitlesPanel: React.FC<SubtitlesPanelProps> = ({
  media,
  currentTime,
  subtitlesEnabled,
  onToggleSubtitles,
  primarySubId,
  secondarySubId,
  onSelectPrimary,
  onSelectSecondary,
  subtitleOffset,
  onOffsetChange,
  subtitleStyle,
  onStyleChange,
  onResetStyle,
  onLoadSubtitleFile,
  onUpdateCueText,
  onSeekToCue,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [editingCueId, setEditingCueId] = useState<string | null>(null);

  const primaryTrack: SubtitleTrack | undefined = media.subtitles.find(
    (t) => t.id === primarySubId
  );

  const filteredCues = useMemo(() => {
    if (!primaryTrack) return [];
    const q = search.trim().toLowerCase();
    if (!q) return primaryTrack.cues;
    return primaryTrack.cues.filter((c) => c.text.toLowerCase().includes(q));
  }, [primaryTrack, search]);

  const handleExport = (format: 'srt' | 'vtt') => {
    if (!primaryTrack) return;
    const content =
      format === 'srt'
        ? exportCuesToSrt(primaryTrack.cues, subtitleOffset)
        : exportCuesToVtt(primaryTrack.cues, subtitleOffset);
    const slug = primaryTrack.label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadTextFile(`${slug}-synced.${format}`, content);
  };

  return (
    <div className="flex-1 overflow-y-auto baksa-scroll">
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* Heading Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-white/8">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white">
              Subtitles
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              Load SRT, WebVTT, or ASS/SSA tracks, pair dual languages, shift timing, and style typography.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".srt,.vtt,.ass,.ssa"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onLoadSubtitleFile(file);
                e.target.value = '';
              }}
            />
            <button
              onClick={onToggleSubtitles}
              className={`h-9 px-3.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                subtitlesEnabled
                  ? 'bg-[#3584e4]/12 border-[#3584e4]/40 text-[#1c71d8] dark:text-[#78aeed]'
                  : 'border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/6'
              }`}
            >
              {subtitlesEnabled ? 'Subtitles On' : 'Subtitles Off'}
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="h-9 px-4 rounded-lg text-xs font-medium bg-[#3584e4] hover:bg-[#1c71d8] text-white flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Import Track
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.95fr] gap-8 items-start">
          {/* Left column: Track selector + cue editor */}
          <div className="space-y-6 min-w-0">
            {/* Track selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                  Primary Track
                </span>
                <select
                  value={primarySubId ?? ''}
                  onChange={(e) => onSelectPrimary(e.target.value || null)}
                  className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-[#1e1e22] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-white/12 focus:border-[#3584e4] focus:outline-none"
                >
                  <option value="">None</option>
                  {media.subtitles.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label} ({t.format.toUpperCase()} · {t.cues.length})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                  Secondary Track (Dual)
                </span>
                <select
                  value={secondarySubId ?? ''}
                  onChange={(e) => onSelectSecondary(e.target.value || null)}
                  className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-[#1e1e22] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-white/12 focus:border-[#3584e4] focus:outline-none"
                >
                  <option value="">Disabled</option>
                  {media.subtitles.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label} ({t.format.toUpperCase()} · {t.cues.length})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Timing sync */}
            <div className="pt-4 border-t border-neutral-200 dark:border-white/8 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-medium text-neutral-900 dark:text-white">
                    Timing Sync Offset
                  </h2>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Shift subtitle cues earlier or later without altering source files.
                  </p>
                </div>
                <span className="font-mono text-sm tabular-nums text-neutral-900 dark:text-white whitespace-nowrap shrink-0">
                  {subtitleOffset > 0 ? `+${subtitleOffset.toFixed(2)}s` : `${subtitleOffset.toFixed(2)}s`}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => onOffsetChange(Number((subtitleOffset - 0.1).toFixed(2)))}
                  className="h-8 px-2.5 rounded-md font-mono text-xs bg-neutral-100 dark:bg-white/8 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-white/14 transition-colors whitespace-nowrap shrink-0"
                >
                  −100ms
                </button>
                <input
                  type="range"
                  min={-10}
                  max={10}
                  step={0.05}
                  value={subtitleOffset}
                  onChange={(e) => onOffsetChange(parseFloat(e.target.value))}
                  className="baksa-slider flex-1"
                  aria-label="Subtitle timing offset"
                />
                <button
                  onClick={() => onOffsetChange(Number((subtitleOffset + 0.1).toFixed(2)))}
                  className="h-8 px-2.5 rounded-md font-mono text-xs bg-neutral-100 dark:bg-white/8 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-white/14 transition-colors whitespace-nowrap shrink-0"
                >
                  +100ms
                </button>
                <button
                  onClick={() => onOffsetChange(0)}
                  className="h-8 px-2.5 rounded-md text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Reset
                </button>
              </div>
            </div>

            {/* Cue Inspector & Editor */}
            <div className="pt-4 border-t border-neutral-200 dark:border-white/8 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-medium text-neutral-900 dark:text-white">
                  Dialogue Cues
                  {primaryTrack && (
                    <span className="ml-2 text-xs font-normal text-neutral-500 dark:text-neutral-400 tabular-nums">
                      {primaryTrack.cues.length} lines
                    </span>
                  )}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleExport('srt')}
                    disabled={!primaryTrack}
                    className="h-8 px-2.5 rounded-md text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-white/8 hover:bg-neutral-200 dark:hover:bg-white/14 disabled:opacity-40 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export SRT
                  </button>
                  <button
                    onClick={() => handleExport('vtt')}
                    disabled={!primaryTrack}
                    className="h-8 px-2.5 rounded-md text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-white/8 hover:bg-neutral-200 dark:hover:bg-white/14 disabled:opacity-40 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export VTT
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search dialogue lines"
                  className="w-full h-9 pl-9 pr-3 rounded-lg text-xs bg-white dark:bg-[#1e1e22] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-white/10 focus:border-[#3584e4] focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#1b1b1e] overflow-hidden divide-y divide-neutral-200 dark:divide-white/8 max-h-[420px] overflow-y-auto baksa-scroll">
                {!primaryTrack ? (
                  <div className="p-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
                    Select or import a subtitle track to inspect and edit dialogue cues.
                  </div>
                ) : filteredCues.length === 0 ? (
                  <div className="p-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
                    No cues match your search.
                  </div>
                ) : (
                  filteredCues.map((cue) => {
                    const adjusted = currentTime - subtitleOffset;
                    const isActive = adjusted >= cue.start && adjusted <= cue.end;
                    const isEditing = editingCueId === cue.id;

                    return (
                      <div
                        key={cue.id}
                        className={`px-4 py-3 flex items-start gap-4 transition-colors ${
                          isActive
                            ? 'bg-[#3584e4]/10'
                            : 'hover:bg-neutral-50 dark:hover:bg-white/4'
                        }`}
                      >
                        <button
                          onClick={() => onSeekToCue(Math.max(0, cue.start + subtitleOffset))}
                          className="font-mono text-[11px] tabular-nums text-[#1c71d8] dark:text-[#78aeed] hover:underline whitespace-nowrap shrink-0 pt-0.5"
                        >
                          {formatTimecode(Math.max(0, cue.start + subtitleOffset), true)}
                        </button>
                        <div className="flex-1 min-w-0">
                          {isEditing ? (
                            <textarea
                              autoFocus
                              rows={2}
                              value={cue.text}
                              onChange={(e) =>
                                onUpdateCueText(primaryTrack.id, cue.id, e.target.value)
                              }
                              onBlur={() => setEditingCueId(null)}
                              className="w-full text-sm bg-neutral-100 dark:bg-[#25252a] text-neutral-900 dark:text-white rounded-md px-2.5 py-1.5 border border-[#3584e4] focus:outline-none resize-none"
                            />
                          ) : (
                            <p
                              onClick={() => setEditingCueId(cue.id)}
                              title="Click to edit cue text"
                              className="text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed whitespace-pre-line cursor-text"
                            >
                              {cue.text}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Right column: Live preview + appearance styling */}
          <div className="space-y-6">
            {/* Live Preview Frame */}
            <div className="relative aspect-video rounded-xl overflow-hidden bg-[#101014] border border-neutral-200 dark:border-white/10">
              {media.thumbnail && (
                <img
                  src={media.thumbnail}
                  alt="Subtitle preview frame"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-80"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <div
                className="absolute inset-x-0 flex flex-col items-center px-5 text-center"
                style={{ bottom: `${subtitleStyle.verticalOffset * 0.65}%` }}
              >
                <div
                  style={{
                    fontFamily: subtitleStyle.fontFamily,
                    fontSize: `${Math.round(subtitleStyle.fontSize * 0.72)}px`,
                    color: subtitleStyle.textColor,
                    backgroundColor: hexToRgba(
                      subtitleStyle.backgroundColor,
                      subtitleStyle.backgroundOpacity
                    ),
                    textShadow:
                      subtitleStyle.outlineStrength > 0
                        ? `0 1px ${subtitleStyle.outlineStrength * 3}px rgba(0,0,0,0.95)`
                        : 'none',
                    letterSpacing: `${subtitleStyle.letterSpacing}px`,
                    lineHeight: subtitleStyle.lineHeight,
                    maxWidth: `${subtitleStyle.maxWidthPercent}%`,
                    fontWeight: subtitleStyle.fontWeight,
                  }}
                  className="px-3 py-1.5 rounded-md"
                >
                  Above three thousand meters, winter keeps its own quiet clock.
                </div>
              </div>
            </div>

            {/* Styling Controls */}
            <div className="space-y-5 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#1b1b1e] p-5">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-white/8">
                <h2 className="text-sm font-medium text-neutral-900 dark:text-white">
                  Typography & Surface
                </h2>
                <button
                  onClick={onResetStyle}
                  className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white flex items-center gap-1 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs text-neutral-500 dark:text-neutral-400">Font Family</span>
                <select
                  value={subtitleStyle.fontFamily}
                  onChange={(e) => onStyleChange({ fontFamily: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg text-xs bg-neutral-50 dark:bg-[#242429] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-white/10 focus:border-[#3584e4] focus:outline-none"
                >
                  {FONT_FAMILIES.map((f) => (
                    <option key={f} value={f}>
                      {f.split(',')[0]}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">Text Color</span>
                  <div className="flex items-center gap-2 h-9 px-2.5 rounded-lg bg-neutral-50 dark:bg-[#242429] border border-neutral-200 dark:border-white/10">
                    <input
                      type="color"
                      value={subtitleStyle.textColor}
                      onChange={(e) => onStyleChange({ textColor: e.target.value })}
                      className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                    />
                    <span className="font-mono text-xs text-neutral-700 dark:text-neutral-300">
                      {subtitleStyle.textColor}
                    </span>
                  </div>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">Backdrop Color</span>
                  <div className="flex items-center gap-2 h-9 px-2.5 rounded-lg bg-neutral-50 dark:bg-[#242429] border border-neutral-200 dark:border-white/10">
                    <input
                      type="color"
                      value={subtitleStyle.backgroundColor}
                      onChange={(e) => onStyleChange({ backgroundColor: e.target.value })}
                      className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                    />
                    <span className="font-mono text-xs text-neutral-700 dark:text-neutral-300">
                      {subtitleStyle.backgroundColor}
                    </span>
                  </div>
                </label>
              </div>

              <div className="space-y-3.5 pt-1">
                <SliderField
                  label="Font Size"
                  valueLabel={`${subtitleStyle.fontSize}px`}
                  min={14}
                  max={44}
                  step={1}
                  value={subtitleStyle.fontSize}
                  onChange={(v) => onStyleChange({ fontSize: v })}
                />
                <SliderField
                  label="Backdrop Opacity"
                  valueLabel={`${Math.round(subtitleStyle.backgroundOpacity * 100)}%`}
                  min={0}
                  max={1}
                  step={0.05}
                  value={subtitleStyle.backgroundOpacity}
                  onChange={(v) => onStyleChange({ backgroundOpacity: v })}
                />
                <SliderField
                  label="Shadow Outline"
                  valueLabel={`${subtitleStyle.outlineStrength.toFixed(1)}`}
                  min={0}
                  max={4}
                  step={0.2}
                  value={subtitleStyle.outlineStrength}
                  onChange={(v) => onStyleChange({ outlineStrength: v })}
                />
                <SliderField
                  label="Vertical Position"
                  valueLabel={`${subtitleStyle.verticalOffset}%`}
                  min={4}
                  max={40}
                  step={1}
                  value={subtitleStyle.verticalOffset}
                  onChange={(v) => onStyleChange({ verticalOffset: v })}
                />
                <SliderField
                  label="Letter Spacing"
                  valueLabel={`${subtitleStyle.letterSpacing.toFixed(1)}px`}
                  min={-0.5}
                  max={3}
                  step={0.1}
                  value={subtitleStyle.letterSpacing}
                  onChange={(v) => onStyleChange({ letterSpacing: v })}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SliderFieldProps {
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}

const SliderField: React.FC<SliderFieldProps> = ({
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  onChange,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-xs">
      <span className="text-neutral-600 dark:text-neutral-300">{label}</span>
      <span className="font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
        {valueLabel}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="baksa-slider w-full"
    />
  </div>
);

import React from 'react';
import { FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw } from 'lucide-react';
import {
  AspectRatioMode,
  AudioSettings,
  DeinterlaceMode,
  HwAccelConfig,
  HwBackend,
  ToneMappingMode,
  VideoAdjustments,
} from '../types/baksa';
import { COLOR_PRESETS, EQ_LABELS, EQ_PRESETS } from '../utils/colorPresets';

interface PipelinePanelProps {
  videoAdj: VideoAdjustments;
  onVideoChange: (patch: Partial<VideoAdjustments>) => void;
  onResetVideo: () => void;
  audioSettings: AudioSettings;
  onAudioChange: (patch: Partial<AudioSettings>) => void;
  onEqBandChange: (index: number, db: number) => void;
  onApplyEqPreset: (presetName: string) => void;
  hwConfig: HwAccelConfig;
  onHwChange: (patch: Partial<HwAccelConfig>) => void;
  onResetHw: () => void;
}

const ASPECT_OPTIONS: AspectRatioMode[] = ['auto', '16:9', '21:9', '4:3', '1:1', 'fill'];

const HW_BACKENDS: { id: HwBackend; label: string; note: string }[] = [
  { id: 'auto-safe', label: 'Auto (Safe)', note: 'Prefers native GPU decode with graceful fallback' },
  { id: 'vaapi', label: 'VA-API', note: 'Linux Intel / AMD open-source acceleration' },
  { id: 'nvdec', label: 'NVDEC', note: 'NVIDIA CUDA dedicated video engine' },
  { id: 'vulkan', label: 'Vulkan Video', note: 'Cross-vendor low-overhead queue decode' },
  { id: 'videotoolbox', label: 'VideoToolbox', note: 'Apple Silicon hardware pipeline' },
  { id: 'vdpau', label: 'VDPAU', note: 'Legacy Unix GPU presentation backend' },
  { id: 'software', label: 'Software (CPU)', note: 'Multi-threaded FFmpeg reference decode' },
];

const TONE_MAP_OPTIONS: ToneMappingMode[] = ['bt.2390', 'hable', 'mobius', 'reinhard', 'clip'];
const DEINTERLACE_OPTIONS: DeinterlaceMode[] = ['auto', 'no', 'yadif', 'bwdif'];

export const PipelinePanel: React.FC<PipelinePanelProps> = ({
  videoAdj,
  onVideoChange,
  onResetVideo,
  audioSettings,
  onAudioChange,
  onEqBandChange,
  onApplyEqPreset,
  hwConfig,
  onHwChange,
  onResetHw,
}) => {
  return (
    <div className="flex-1 overflow-y-auto baksa-scroll">
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-10">
        {/* Heading */}
        <div className="pb-6 border-b border-neutral-200 dark:border-white/8">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white">
            Playback Pipeline
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Live color grading and 10-band audio EQ apply immediately. Hardware decoder settings sync directly into your downloadable <span className="font-mono text-xs">baksa.toml</span>.
          </p>
        </div>

        {/* Section 1: Hardware Acceleration Profile */}
        <section className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-medium text-neutral-900 dark:text-white">
                01. Hardware Acceleration
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Configure libmpv2 decoding, zero-copy DMA-BUF surfaces, and HDR tone mapping for native builds.
              </p>
            </div>
            <button
              onClick={onResetHw}
              className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white flex items-center gap-1 transition-colors shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              Defaults
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {HW_BACKENDS.map((backend) => {
              const active = hwConfig.backend === backend.id;
              return (
                <button
                  key={backend.id}
                  onClick={() => onHwChange({ backend: backend.id })}
                  className={`text-left rounded-xl p-3.5 border transition-colors ${
                    active
                      ? 'bg-[#3584e4]/10 border-[#3584e4] text-neutral-900 dark:text-white'
                      : 'bg-white dark:bg-[#1b1b1e] border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-300 hover:border-neutral-300 dark:hover:border-white/22'
                  }`}
                >
                  <p className="text-sm font-medium">{backend.label}</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
                    {backend.note}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                Graphics API
              </span>
              <select
                value={hwConfig.gpuApi}
                onChange={(e) =>
                  onHwChange({ gpuApi: e.target.value as HwAccelConfig['gpuApi'] })
                }
                className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-[#1b1b1e] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-white/10 focus:border-[#3584e4] focus:outline-none"
              >
                <option value="vulkan">Vulkan (gpu-next)</option>
                <option value="opengl">OpenGL</option>
                <option value="auto">Auto</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                HDR Tone Mapping
              </span>
              <select
                value={hwConfig.toneMapping}
                onChange={(e) =>
                  onHwChange({ toneMapping: e.target.value as ToneMappingMode })
                }
                className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-[#1b1b1e] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-white/10 focus:border-[#3584e4] focus:outline-none"
              >
                {TONE_MAP_OPTIONS.map((tm) => (
                  <option key={tm} value={tm}>
                    {tm}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                Deinterlacing
              </span>
              <select
                value={hwConfig.deinterlace}
                onChange={(e) =>
                  onHwChange({ deinterlace: e.target.value as DeinterlaceMode })
                }
                className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-[#1b1b1e] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-white/10 focus:border-[#3584e4] focus:outline-none"
              >
                {DEINTERLACE_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-4 pt-2">
            <ToggleRow
              label="Zero-Copy DMA-BUF"
              description="Keep decoded frames on GPU VRAM between decoder and GTK4 renderer."
              checked={hwConfig.zeroCopyDmaBuf}
              onChange={(checked) => onHwChange({ zeroCopyDmaBuf: checked })}
            />
            <ToggleRow
              label="Motion Interpolation"
              description="Smooth cadence conversion via display-resample sync."
              checked={hwConfig.interpolation}
              onChange={(checked) => onHwChange({ interpolation: checked })}
            />
            <ToggleRow
              label="Exclusive Audio Output"
              description="Bypass system mixer for bit-perfect hardware output when supported."
              checked={hwConfig.audioExclusive}
              onChange={(checked) => onHwChange({ audioExclusive: checked })}
            />
            <div className="space-y-2 py-2 border-b border-neutral-200 dark:border-white/8">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                  Decoder Threads
                </span>
                <span className="font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                  {hwConfig.decoderThreads === 0 ? 'Auto' : hwConfig.decoderThreads}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={16}
                step={1}
                value={hwConfig.decoderThreads}
                onChange={(e) => onHwChange({ decoderThreads: parseInt(e.target.value, 10) })}
                className="baksa-slider w-full"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Live Color Grading & Geometry */}
        <section className="pt-8 border-t border-neutral-200 dark:border-white/8 space-y-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-medium text-neutral-900 dark:text-white">
                02. Color & Geometry
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Changes render in real time on the video viewport and apply to screenshots.
              </p>
            </div>
            <button
              onClick={onResetVideo}
              className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white flex items-center gap-1 transition-colors shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Image
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {COLOR_PRESETS.map((preset) => {
              const active = videoAdj.colorPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  onClick={() =>
                    onVideoChange({
                      colorPreset: preset.id,
                      ...preset.adjustments,
                    })
                  }
                  className={`rounded-lg px-3 py-2.5 text-left border transition-colors ${
                    active
                      ? 'bg-[#3584e4]/12 border-[#3584e4] text-[#1c71d8] dark:text-[#78aeed]'
                      : 'bg-white dark:bg-[#1b1b1e] border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-300 hover:border-neutral-300 dark:hover:border-white/22'
                  }`}
                >
                  <p className="text-xs font-medium whitespace-nowrap truncate">{preset.label}</p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-4">
            <RangeControl
              label="Brightness"
              display={`${Math.round(videoAdj.brightness * 100)}%`}
              min={0.5}
              max={1.5}
              step={0.02}
              value={videoAdj.brightness}
              onChange={(v) => onVideoChange({ brightness: v })}
            />
            <RangeControl
              label="Contrast"
              display={`${Math.round(videoAdj.contrast * 100)}%`}
              min={0.5}
              max={1.6}
              step={0.02}
              value={videoAdj.contrast}
              onChange={(v) => onVideoChange({ contrast: v })}
            />
            <RangeControl
              label="Saturation"
              display={`${Math.round(videoAdj.saturation * 100)}%`}
              min={0}
              max={2}
              step={0.02}
              value={videoAdj.saturation}
              onChange={(v) => onVideoChange({ saturation: v })}
            />
            <RangeControl
              label="Hue Shift"
              display={`${videoAdj.hue}°`}
              min={-180}
              max={180}
              step={2}
              value={videoAdj.hue}
              onChange={(v) => onVideoChange({ hue: v })}
            />
            <RangeControl
              label="Zoom / Crop"
              display={`${videoAdj.zoom.toFixed(2)}×`}
              min={1}
              max={2}
              step={0.02}
              value={videoAdj.zoom}
              onChange={(v) => onVideoChange({ zoom: v })}
            />
            <RangeControl
              label="Cinema Vignette"
              display={`${Math.round(videoAdj.vignette * 100)}%`}
              min={0}
              max={1}
              step={0.05}
              value={videoAdj.vignette}
              onChange={(v) => onVideoChange({ vignette: v })}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-[#1e1e22] rounded-lg">
              {ASPECT_OPTIONS.map((ar) => (
                <button
                  key={ar}
                  onClick={() => onVideoChange({ aspectRatio: ar })}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    videoAdj.aspectRatio === ar
                      ? 'bg-white dark:bg-[#2c2c32] text-neutral-900 dark:text-white shadow-sm'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {ar === 'auto' ? 'Auto' : ar === 'fill' ? 'Fill' : ar}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  onVideoChange({
                    rotation: ((videoAdj.rotation + 90) % 360) as 0 | 90 | 180 | 270,
                  })
                }
                className="h-9 px-3 rounded-lg text-xs font-medium bg-white dark:bg-[#1b1b1e] border border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/6 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCw className="w-3.5 h-3.5" />
                Rotate {videoAdj.rotation}°
              </button>
              <button
                onClick={() => onVideoChange({ flipHorizontal: !videoAdj.flipHorizontal })}
                className={`h-9 px-3 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  videoAdj.flipHorizontal
                    ? 'bg-[#3584e4]/12 border-[#3584e4] text-[#1c71d8] dark:text-[#78aeed]'
                    : 'bg-white dark:bg-[#1b1b1e] border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/6'
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                Flip H
              </button>
              <button
                onClick={() => onVideoChange({ flipVertical: !videoAdj.flipVertical })}
                className={`h-9 px-3 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  videoAdj.flipVertical
                    ? 'bg-[#3584e4]/12 border-[#3584e4] text-[#1c71d8] dark:text-[#78aeed]'
                    : 'bg-white dark:bg-[#1b1b1e] border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/6'
                }`}
              >
                <FlipVertical2 className="w-3.5 h-3.5" />
                Flip V
              </button>
            </div>
          </div>
        </section>

        {/* Section 3: 10-Band Web Audio Equalizer */}
        <section className="pt-8 border-t border-neutral-200 dark:border-white/8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-medium text-neutral-900 dark:text-white">
                03. 10-Band Audio Equalizer
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Live Web Audio API biquad filter bank applied directly to local video playback.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-[#1e1e22] rounded-lg overflow-x-auto max-w-full">
              {Object.keys(EQ_PRESETS).map((preset) => (
                <button
                  key={preset}
                  onClick={() => onApplyEqPreset(preset)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    audioSettings.eqPreset === preset
                      ? 'bg-white dark:bg-[#2c2c32] text-neutral-900 dark:text-white shadow-sm'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#1b1b1e] p-6 overflow-x-auto">
            <div className="grid grid-cols-10 gap-3 min-w-[560px]">
              {EQ_LABELS.map((label, idx) => {
                const db = audioSettings.eqBands[idx] ?? 0;
                return (
                  <div key={label} className="flex flex-col items-center gap-2.5">
                    <span className="font-mono text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
                      {db > 0 ? `+${db.toFixed(1)}` : db.toFixed(1)}
                    </span>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={0.5}
                      value={db}
                      onChange={(e) => onEqBandChange(idx, parseFloat(e.target.value))}
                      className="baksa-eq-slider"
                      aria-label={`${label} Hz gain`}
                    />
                    <span className="font-mono text-[11px] text-neutral-600 dark:text-neutral-300">
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 pt-5 border-t border-neutral-200 dark:border-white/8 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <RangeControl
                label="Audio Sync Delay (Native Export)"
                display={`${audioSettings.audioDelayMs > 0 ? '+' : ''}${audioSettings.audioDelayMs} ms`}
                min={-500}
                max={500}
                step={10}
                value={audioSettings.audioDelayMs}
                onChange={(v) => onAudioChange({ audioDelayMs: v })}
              />
              <ToggleRow
                label="Dialogue Normalization"
                description="Gentle dynamic range compression for whispered dialogue."
                checked={audioSettings.normalizeDialogue}
                onChange={(checked) => onAudioChange({ normalizeDialogue: checked })}
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

interface RangeControlProps {
  label: string;
  display: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}

const RangeControl: React.FC<RangeControlProps> = ({
  label,
  display,
  min,
  max,
  step,
  value,
  onChange,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-xs">
      <span className="font-medium text-neutral-700 dark:text-neutral-300">{label}</span>
      <span className="font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
        {display}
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

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-4 py-2 border-b border-neutral-200 dark:border-white/8">
    <div className="min-w-0">
      <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">{label}</p>
      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{description}</p>
    </div>
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-6 rounded-full transition-colors shrink-0 ${
        checked ? 'bg-[#3584e4]' : 'bg-neutral-300 dark:bg-white/20'
      }`}
    >
      <span
        className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow transition-transform duration-150 ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

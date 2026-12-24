export type ActiveView = 'player' | 'subtitles' | 'pipeline' | 'source';

export type LoopMode = 'off' | 'one' | 'all';

export type AspectRatioMode = 'auto' | '16:9' | '21:9' | '4:3' | '1:1' | 'fill';

export type ColorPresetId =
  | 'neutral'
  | 'kodak2383'
  | 'bleach'
  | 'noir'
  | 'tungsten'
  | 'slate';

export type HwBackend =
  | 'auto-safe'
  | 'vaapi'
  | 'nvdec'
  | 'vulkan'
  | 'videotoolbox'
  | 'vdpau'
  | 'software';

export type ToneMappingMode = 'bt.2390' | 'hable' | 'mobius' | 'reinhard' | 'clip';

export type DeinterlaceMode = 'auto' | 'no' | 'yadif' | 'bwdif';

export type SceneMotionType = 'alpine' | 'kyoto' | 'lighthouse' | 'observatory';

export interface SubtitleCue {
  id: string;
  start: number; // seconds
  end: number; // seconds
  text: string;
}

export interface SubtitleTrack {
  id: string;
  label: string;
  language: string;
  format: 'srt' | 'vtt' | 'ass';
  source: 'bundled' | 'user';
  cues: SubtitleCue[];
}

export interface SubtitleStyle {
  fontFamily: string;
  fontSize: number; // px relative to stage height (~14-44)
  textColor: string;
  backgroundColor: string;
  backgroundOpacity: number; // 0..1
  outlineStrength: number; // 0..4
  verticalOffset: number; // % from bottom (4..40)
  fontWeight: '400' | '500' | '600' | '700';
  letterSpacing: number; // px
  lineHeight: number;
  maxWidthPercent: number; // 50..95
}

export interface VideoAdjustments {
  brightness: number; // 0.5..1.5
  contrast: number; // 0.5..1.6
  saturation: number; // 0..2
  hue: number; // -180..180
  sharpness: number; // 0..1
  vignette: number; // 0..1
  zoom: number; // 1..2
  aspectRatio: AspectRatioMode;
  rotation: 0 | 90 | 180 | 270;
  flipHorizontal: boolean;
  flipVertical: boolean;
  colorPreset: ColorPresetId;
}

export interface AudioSettings {
  eqBands: number[]; // 10 bands in dB (-12..+12)
  eqPreset: string;
  audioDelayMs: number; // -500..+500
  normalizeDialogue: boolean;
}

export interface HwAccelConfig {
  backend: HwBackend;
  zeroCopyDmaBuf: boolean;
  gpuApi: 'vulkan' | 'opengl' | 'auto';
  toneMapping: ToneMappingMode;
  deinterlace: DeinterlaceMode;
  interpolation: boolean;
  decoderThreads: number; // 0 = auto, 1..16
  cacheSeconds: number; // 10..300
  audioExclusive: boolean;
  ipcSocketPath: string;
}

export interface MediaItem {
  id: string;
  title: string;
  subtitle: string;
  duration: number; // seconds
  kind: 'reel' | 'file';
  url?: string;
  thumbnail?: string;
  sceneType?: SceneMotionType;
  resolution: string;
  fps: number;
  codec: string;
  audioSpec: string;
  container: string;
  colorSpace: string;
  bitrate: string;
  subtitles: SubtitleTrack[];
}

export interface NativeSourceFile {
  path: string;
  language: 'rust' | 'python' | 'toml' | 'css' | 'markdown' | 'desktop';
  description: string;
  content: string;
}

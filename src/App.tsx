import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Moon, Sun } from 'lucide-react';
import {
  ActiveView,
  AudioSettings,
  HwAccelConfig,
  LoopMode,
  MediaItem,
  SubtitleStyle,
  VideoAdjustments,
} from './types/baksa';
import { DEMO_REELS } from './data/demoReels';
import { EQ_FREQUENCIES, EQ_PRESETS } from './utils/colorPresets';
import { parseSubtitleFile } from './utils/subtitleParser';
import { CinemaStage } from './components/CinemaStage';
import { PlaylistDrawer } from './components/PlaylistDrawer';
import { SubtitlesPanel } from './components/SubtitlesPanel';
import { PipelinePanel } from './components/PipelinePanel';
import { NativeSourcePanel } from './components/NativeSourcePanel';
import { AboutModal, ShortcutsModal } from './components/Modals';

const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = {
  fontFamily: 'Plus Jakarta Sans, sans-serif',
  fontSize: 22,
  textColor: '#ffffff',
  backgroundColor: '#000000',
  backgroundOpacity: 0.52,
  outlineStrength: 1.6,
  verticalOffset: 10,
  fontWeight: '500',
  letterSpacing: 0.1,
  lineHeight: 1.4,
  maxWidthPercent: 80,
};

const DEFAULT_VIDEO_ADJ: VideoAdjustments = {
  brightness: 1,
  contrast: 1,
  saturation: 1,
  hue: 0,
  sharpness: 0,
  vignette: 0.15,
  zoom: 1,
  aspectRatio: 'auto',
  rotation: 0,
  flipHorizontal: false,
  flipVertical: false,
  colorPreset: 'neutral',
};

const DEFAULT_AUDIO: AudioSettings = {
  eqBands: [...EQ_PRESETS.Flat],
  eqPreset: 'Flat',
  audioDelayMs: 0,
  normalizeDialogue: false,
};

const DEFAULT_HW: HwAccelConfig = {
  backend: 'auto-safe',
  zeroCopyDmaBuf: true,
  gpuApi: 'vulkan',
  toneMapping: 'bt.2390',
  deinterlace: 'auto',
  interpolation: true,
  decoderThreads: 0,
  cacheSeconds: 60,
  audioExclusive: false,
  ipcSocketPath: '/tmp/baksa.sock',
};

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

const NAV_ITEMS: { id: ActiveView; label: string }[] = [
  { id: 'player', label: 'Player' },
  { id: 'subtitles', label: 'Subtitles' },
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'source', label: 'Native Source' },
];

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('baksa:theme');
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });

  const [activeView, setActiveView] = useState<ActiveView>('player');
  const [playlist, setPlaylist] = useState<MediaItem[]>(DEMO_REELS);
  const [activeId, setActiveId] = useState<string>(DEMO_REELS[0].id);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(DEMO_REELS[0].duration);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [loopMode, setLoopMode] = useState<LoopMode>('all');
  const [shuffle, setShuffle] = useState(false);
  const [abLoop, setAbLoop] = useState<{ a: number | null; b: number | null }>({
    a: null,
    b: null,
  });

  const [subtitlesEnabled, setSubtitlesEnabled] = useState(true);
  const [primarySubId, setPrimarySubId] = useState<string | null>(
    DEMO_REELS[0].subtitles[0]?.id ?? null
  );
  const [secondarySubId, setSecondarySubId] = useState<string | null>(null);
  const [subtitleOffset, setSubtitleOffset] = useState(0);

  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyle>(() =>
    loadStored('baksa:subStyle', DEFAULT_SUBTITLE_STYLE)
  );
  const [videoAdj, setVideoAdj] = useState<VideoAdjustments>(() =>
    loadStored('baksa:videoAdj', DEFAULT_VIDEO_ADJ)
  );
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    loadStored('baksa:audio', DEFAULT_AUDIO)
  );
  const [hwConfig, setHwConfig] = useState<HwAccelConfig>(() =>
    loadStored('baksa:hw', DEFAULT_HW)
  );
  const [resumePositions, setResumePositions] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem('baksa:resume');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const [showPlaylist, setShowPlaylist] = useState(true);
  const [showInspector, setShowInspector] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const [flashMessage, setFlashMessage] = useState<string | null>(null);
  const [frameStepSignal, setFrameStepSignal] = useState<{ dir: -1 | 1; seq: number } | null>(null);
  const [seekSignal, setSeekSignal] = useState<{ time: number; seq: number } | null>(null);
  const [screenshotSignal, setScreenshotSignal] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoElementRef = useRef<HTMLVideoElement | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const objectUrlsRef = useRef<string[]>([]);

  // Web Audio API EQ + 200% boost graph
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const eqFiltersRef = useRef<BiquadFilterNode[]>([]);
  const gainNodeRef = useRef<GainNode | null>(null);
  const connectedVideoRef = useRef<HTMLVideoElement | null>(null);

  const activeMedia = useMemo(
    () => playlist.find((item) => item.id === activeId) ?? playlist[0],
    [playlist, activeId]
  );

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('baksa:theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Persist user preferences
  useEffect(() => {
    try {
      localStorage.setItem('baksa:subStyle', JSON.stringify(subtitleStyle));
    } catch {
      // ignore
    }
  }, [subtitleStyle]);

  useEffect(() => {
    try {
      localStorage.setItem('baksa:videoAdj', JSON.stringify(videoAdj));
    } catch {
      // ignore
    }
  }, [videoAdj]);

  useEffect(() => {
    try {
      localStorage.setItem('baksa:audio', JSON.stringify(audioSettings));
    } catch {
      // ignore
    }
  }, [audioSettings]);

  useEffect(() => {
    try {
      localStorage.setItem('baksa:hw', JSON.stringify(hwConfig));
    } catch {
      // ignore
    }
  }, [hwConfig]);

  // Clean up blob object URLs on unmount
  useEffect(() => {
    return () => {
      for (const url of objectUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const flash = useCallback((msg: string) => {
    setFlashMessage(msg);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setFlashMessage(null), 1100);
  }, []);

  // Wire Web Audio API graph for local <video> playback
  const ensureWebAudio = useCallback(() => {
    const video = videoElementRef.current;
    if (!video || activeMedia.kind !== 'file') return;

    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      audioCtxRef.current = new AudioCtx();
    }

    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => undefined);
    }

    if (connectedVideoRef.current !== video) {
      try {
        sourceNodeRef.current = ctx.createMediaElementSource(video);
        connectedVideoRef.current = video;

        const filters = EQ_FREQUENCIES.map((freq, idx) => {
          const filter = ctx.createBiquadFilter();
          filter.type =
            idx === 0
              ? 'lowshelf'
              : idx === EQ_FREQUENCIES.length - 1
              ? 'highshelf'
              : 'peaking';
          filter.frequency.value = freq;
          filter.Q.value = 1.4;
          filter.gain.value = audioSettings.eqBands[idx] ?? 0;
          return filter;
        });
        eqFiltersRef.current = filters;

        const gain = ctx.createGain();
        gain.gain.value = isMuted ? 0 : volume;
        gainNodeRef.current = gain;

        let node: AudioNode = sourceNodeRef.current;
        for (const f of filters) {
          node.connect(f);
          node = f;
        }
        node.connect(gain);
        gain.connect(ctx.destination);
      } catch {
        // Video element may already be connected or blocked
      }
    }
  }, [activeMedia.kind, audioSettings.eqBands, isMuted, volume]);

  // Apply EQ changes live
  useEffect(() => {
    eqFiltersRef.current.forEach((filter, idx) => {
      filter.gain.value = audioSettings.eqBands[idx] ?? 0;
    });
  }, [audioSettings.eqBands]);

  // Apply volume & mute live (supporting up to 200% via GainNode)
  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = isMuted ? 0 : volume;
    } else if (videoElementRef.current) {
      videoElementRef.current.muted = isMuted;
      videoElementRef.current.volume = Math.min(1, Math.max(0, volume));
    }
  }, [volume, isMuted, activeMedia.id]);

  // Save resume position quietly every few seconds
  useEffect(() => {
    if (currentTime <= 0.5) return;
    const timer = window.setTimeout(() => {
      setResumePositions((prev) => {
        const next = { ...prev, [activeMedia.id]: currentTime };
        try {
          localStorage.setItem('baksa:resume', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [currentTime, activeMedia.id]);

  const selectMedia = useCallback(
    (id: string) => {
      const target = playlist.find((item) => item.id === id);
      if (!target) return;
      setActiveId(target.id);
      setDuration(target.duration);
      const savedPos = resumePositions[target.id] ?? 0;
      const startAt = savedPos > 2 && savedPos < target.duration - 2 ? savedPos : 0;
      setCurrentTime(startAt);
      setAbLoop({ a: null, b: null });
      setPrimarySubId(target.subtitles[0]?.id ?? null);
      setSecondarySubId(null);
      setSubtitleOffset(0);
      setIsPlaying(true);
    },
    [playlist, resumePositions]
  );

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      if (next) ensureWebAudio();
      flash(next ? 'Play' : 'Pause');
      return next;
    });
  }, [ensureWebAudio, flash]);

  const handleNext = useCallback(() => {
    if (playlist.length <= 1) return;
    if (shuffle) {
      const others = playlist.filter((p) => p.id !== activeId);
      const pick = others[Math.floor(Math.random() * others.length)];
      if (pick) selectMedia(pick.id);
      return;
    }
    const idx = playlist.findIndex((p) => p.id === activeId);
    const nextIdx = (idx + 1) % playlist.length;
    selectMedia(playlist[nextIdx].id);
  }, [playlist, activeId, shuffle, selectMedia]);

  const handlePrev = useCallback(() => {
    if (currentTime > 3) {
      setSeekSignal((s) => ({ time: 0, seq: (s?.seq ?? 0) + 1 }));
      return;
    }
    const idx = playlist.findIndex((p) => p.id === activeId);
    const prevIdx = (idx - 1 + playlist.length) % playlist.length;
    selectMedia(playlist[prevIdx].id);
  }, [currentTime, playlist, activeId, selectMedia]);

  const handleEnded = useCallback(() => {
    if (loopMode === 'all') {
      handleNext();
    } else {
      setIsPlaying(false);
    }
  }, [loopMode, handleNext]);

  const handleCycleLoopMode = useCallback(() => {
    setLoopMode((m) => {
      const next: LoopMode = m === 'off' ? 'all' : m === 'all' ? 'one' : 'off';
      flash(`Repeat: ${next}`);
      return next;
    });
  }, [flash]);

  const handleCycleAbLoop = useCallback(() => {
    setAbLoop((prev) => {
      if (prev.a === null) {
        flash('Loop A marked');
        return { a: currentTime, b: null };
      }
      if (prev.b === null) {
        const a = Math.min(prev.a, currentTime);
        const b = Math.max(prev.a, currentTime);
        if (b - a < 0.5) {
          flash('Loop cleared');
          return { a: null, b: null };
        }
        flash('A–B Loop active');
        return { a, b };
      }
      flash('Loop cleared');
      return { a: null, b: null };
    });
  }, [currentTime, flash]);

  const handleLoadSubtitleFile = useCallback(
    async (file: File) => {
      const text = await file.text();
      const track = parseSubtitleFile(file.name, text);
      if (track.cues.length === 0) {
        flash('No subtitle cues found');
        return;
      }
      setPlaylist((prev) =>
        prev.map((item) =>
          item.id === activeId
            ? { ...item, subtitles: [...item.subtitles, track] }
            : item
        )
      );
      setPrimarySubId(track.id);
      setSubtitlesEnabled(true);
      flash(`Loaded ${track.cues.length} cues`);
    },
    [activeId, flash]
  );

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files);
      const newMedia: MediaItem[] = [];

      for (const file of list) {
        const lower = file.name.toLowerCase();
        if (/\.(srt|vtt|ass|ssa)$/i.test(lower)) {
          await handleLoadSubtitleFile(file);
          continue;
        }
        if (
          file.type.startsWith('video/') ||
          /\.(mp4|webm|mkv|mov|ogg|m4v|avi)$/i.test(lower)
        ) {
          const url = URL.createObjectURL(file);
          objectUrlsRef.current.push(url);
          const ext = lower.split('.').pop()?.toUpperCase() || 'VIDEO';
          newMedia.push({
            id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: file.name.replace(/\.[^.]+$/, ''),
            subtitle: `Local File · ${ext}`,
            duration: 0,
            kind: 'file',
            url,
            resolution: 'Auto',
            fps: 24,
            codec: file.type || ext,
            audioSpec: 'Browser decode',
            container: ext,
            colorSpace: 'Source',
            bitrate: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
            subtitles: [],
          });
        }
      }

      if (newMedia.length > 0) {
        setPlaylist((prev) => [...prev, ...newMedia]);
        setActiveId(newMedia[0].id);
        setCurrentTime(0);
        setDuration(0);
        setPrimarySubId(null);
        setSecondarySubId(null);
        setAbLoop({ a: null, b: null });
        setActiveView('player');
        setIsPlaying(true);
        flash(`Opened ${newMedia[0].title}`);
      }
    },
    [handleLoadSubtitleFile, flash]
  );

  const handleMovePlaylistItem = useCallback((id: string, dir: -1 | 1) => {
    setPlaylist((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      const swap = idx + dir;
      if (idx === -1 || swap < 0 || swap >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(swap, 0, item);
      return copy;
    });
  }, []);

  const handleRemovePlaylistItem = useCallback(
    (id: string) => {
      setPlaylist((prev) => {
        if (prev.length <= 1) return prev;
        const next = prev.filter((p) => p.id !== id);
        if (id === activeId && next[0]) {
          setActiveId(next[0].id);
          setCurrentTime(0);
          setDuration(next[0].duration);
          setPrimarySubId(next[0].subtitles[0]?.id ?? null);
        }
        return next;
      });
    },
    [activeId]
  );

  const handleUpdateCueText = useCallback(
    (trackId: string, cueId: string, text: string) => {
      setPlaylist((prev) =>
        prev.map((item) =>
          item.id !== activeId
            ? item
            : {
                ...item,
                subtitles: item.subtitles.map((track) =>
                  track.id !== trackId
                    ? track
                    : {
                        ...track,
                        cues: track.cues.map((c) =>
                          c.id === cueId ? { ...c, text } : c
                        ),
                      }
                ),
              }
        )
      );
    },
    [activeId]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setShowInspector((s) => !s);
        return;
      }

      switch (e.key) {
        case ' ':
        case 'k':
        case 'K':
          e.preventDefault();
          handleTogglePlay();
          break;
        case 'ArrowRight':
          e.preventDefault();
          setSeekSignal((s) => ({
            time: Math.min(duration, currentTime + 5),
            seq: (s?.seq ?? 0) + 1,
          }));
          flash('+5s');
          break;
        case 'ArrowLeft':
          e.preventDefault();
          setSeekSignal((s) => ({
            time: Math.max(0, currentTime - 5),
            seq: (s?.seq ?? 0) + 1,
          }));
          flash('−5s');
          break;
        case 'j':
        case 'J':
          setSeekSignal((s) => ({
            time: Math.max(0, currentTime - 10),
            seq: (s?.seq ?? 0) + 1,
          }));
          flash('−10s');
          break;
        case 'l':
        case 'L':
          handleCycleAbLoop();
          break;
        case 'ArrowUp':
          e.preventDefault();
          setIsMuted(false);
          setVolume((v) => {
            const next = Math.min(2, Number((v + 0.05).toFixed(2)));
            flash(`Volume ${Math.round(next * 100)}%`);
            return next;
          });
          break;
        case 'ArrowDown':
          e.preventDefault();
          setVolume((v) => {
            const next = Math.max(0, Number((v - 0.05).toFixed(2)));
            flash(`Volume ${Math.round(next * 100)}%`);
            return next;
          });
          break;
        case 'm':
        case 'M':
          setIsMuted((m) => {
            flash(!m ? 'Muted' : 'Unmuted');
            return !m;
          });
          break;
        case 'c':
        case 'C':
          setSubtitlesEnabled((s) => {
            flash(!s ? 'Subtitles on' : 'Subtitles off');
            return !s;
          });
          break;
        case 's':
        case 'S':
          setScreenshotSignal((n) => n + 1);
          break;
        case '[':
          setPlaybackRate((r) => {
            const next = Math.max(0.25, Number((r - 0.25).toFixed(2)));
            flash(`Speed ${next}×`);
            return next;
          });
          break;
        case ']':
          setPlaybackRate((r) => {
            const next = Math.min(4, Number((r + 0.25).toFixed(2)));
            flash(`Speed ${next}×`);
            return next;
          });
          break;
        case ',':
          setFrameStepSignal((s) => ({ dir: -1, seq: (s?.seq ?? 0) + 1 }));
          break;
        case '.':
          setFrameStepSignal((s) => ({ dir: 1, seq: (s?.seq ?? 0) + 1 }));
          break;
        case 'f':
        case 'F': {
          const el = document.documentElement;
          if (!document.fullscreenElement) {
            el.requestFullscreen().catch(() => undefined);
          } else {
            document.exitFullscreen().catch(() => undefined);
          }
          break;
        }
        case '?':
          setShowShortcuts((s) => !s);
          break;
        case 'Escape':
          setShowAbout(false);
          setShowShortcuts(false);
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentTime,
    duration,
    handleTogglePlay,
    handleCycleAbLoop,
    flash,
  ]);

  const primarySubTrack = activeMedia.subtitles.find((t) => t.id === primarySubId);
  const secondarySubTrack = activeMedia.subtitles.find((t) => t.id === secondarySubId);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#f4f4f6] text-[#1c1c1e] dark:bg-[#141416] dark:text-[#f2f2f5]">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*,.mkv,.avi,.mov,.mp4,.webm,.m4v,.srt,.vtt,.ass,.ssa"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Top Bar — Strict 3-zone minimalist GTK4 headerbar */}
      <header className="h-12 shrink-0 px-5 flex items-center justify-between gap-8 border-b border-neutral-200 dark:border-white/8 bg-white dark:bg-[#1b1b1e]">
        {/* Zone 1: Single wordmark */}
        <button
          onClick={() => setActiveView('player')}
          className="font-display text-[17px] font-semibold tracking-tight text-neutral-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#3584e4] rounded"
        >
          Baksa
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav
          aria-label="Primary sections"
          className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                className={`relative h-12 text-xs sm:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-neutral-900 dark:text-white'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#3584e4]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <button
          onClick={() => fileInputRef.current?.click()}
          className="h-8 px-3.5 rounded-lg text-xs font-medium bg-[#3584e4] hover:bg-[#1c71d8] text-white transition-colors whitespace-nowrap shrink-0"
        >
          Open Media
        </button>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {activeView === 'player' && (
          <>
            <CinemaStage
              media={activeMedia}
              isPlaying={isPlaying}
              onTogglePlay={handleTogglePlay}
              onPlayStateChange={setIsPlaying}
              currentTime={currentTime}
              duration={duration}
              onTimeUpdate={setCurrentTime}
              onDurationChange={setDuration}
              onEnded={handleEnded}
              volume={volume}
              isMuted={isMuted}
              onVolumeChange={(v) => {
                setIsMuted(v === 0);
                setVolume(v);
              }}
              onToggleMute={() => setIsMuted((m) => !m)}
              playbackRate={playbackRate}
              onPlaybackRateChange={(r) => {
                setPlaybackRate(r);
                flash(`Speed ${r}×`);
              }}
              loopMode={loopMode}
              onCycleLoopMode={handleCycleLoopMode}
              abLoop={abLoop}
              onCycleAbLoop={handleCycleAbLoop}
              subtitlesEnabled={subtitlesEnabled}
              onToggleSubtitles={() => setSubtitlesEnabled((s) => !s)}
              primarySubTrack={primarySubTrack}
              secondarySubTrack={secondarySubTrack}
              subtitleOffset={subtitleOffset}
              subtitleStyle={subtitleStyle}
              videoAdj={videoAdj}
              audioSettings={audioSettings}
              hwConfig={hwConfig}
              showInspector={showInspector}
              onToggleInspector={() => setShowInspector((s) => !s)}
              showPlaylist={showPlaylist}
              onTogglePlaylist={() => setShowPlaylist((s) => !s)}
              onPrev={handlePrev}
              onNext={handleNext}
              onOpenMedia={() => fileInputRef.current?.click()}
              onDropFiles={handleFiles}
              videoElementRef={videoElementRef}
              flashMessage={flashMessage}
              onFlash={flash}
              frameStepSignal={frameStepSignal}
              seekSignal={seekSignal}
              screenshotSignal={screenshotSignal}
            />
            {showPlaylist && (
              <PlaylistDrawer
                items={playlist}
                activeId={activeId}
                shuffle={shuffle}
                resumePositions={resumePositions}
                onSelect={selectMedia}
                onAddFiles={() => fileInputRef.current?.click()}
                onMove={handleMovePlaylistItem}
                onRemove={handleRemovePlaylistItem}
                onToggleShuffle={() => {
                  setShuffle((s) => {
                    flash(!s ? 'Shuffle on' : 'Shuffle off');
                    return !s;
                  });
                }}
              />
            )}
          </>
        )}

        {activeView === 'subtitles' && (
          <SubtitlesPanel
            media={activeMedia}
            currentTime={currentTime}
            subtitlesEnabled={subtitlesEnabled}
            onToggleSubtitles={() => setSubtitlesEnabled((s) => !s)}
            primarySubId={primarySubId}
            secondarySubId={secondarySubId}
            onSelectPrimary={setPrimarySubId}
            onSelectSecondary={setSecondarySubId}
            subtitleOffset={subtitleOffset}
            onOffsetChange={setSubtitleOffset}
            subtitleStyle={subtitleStyle}
            onStyleChange={(patch) =>
              setSubtitleStyle((prev) => ({ ...prev, ...patch }))
            }
            onResetStyle={() => setSubtitleStyle(DEFAULT_SUBTITLE_STYLE)}
            onLoadSubtitleFile={handleLoadSubtitleFile}
            onUpdateCueText={handleUpdateCueText}
            onSeekToCue={(sec) => {
              setActiveView('player');
              setSeekSignal((s) => ({ time: sec, seq: (s?.seq ?? 0) + 1 }));
              setIsPlaying(true);
            }}
          />
        )}

        {activeView === 'pipeline' && (
          <PipelinePanel
            videoAdj={videoAdj}
            onVideoChange={(patch) => setVideoAdj((prev) => ({ ...prev, ...patch }))}
            onResetVideo={() => setVideoAdj(DEFAULT_VIDEO_ADJ)}
            audioSettings={audioSettings}
            onAudioChange={(patch) =>
              setAudioSettings((prev) => ({ ...prev, ...patch }))
            }
            onEqBandChange={(index, db) =>
              setAudioSettings((prev) => {
                const bands = [...prev.eqBands];
                bands[index] = db;
                return { ...prev, eqBands: bands, eqPreset: 'Custom' };
              })
            }
            onApplyEqPreset={(presetName) => {
              const preset = EQ_PRESETS[presetName];
              if (!preset) return;
              setAudioSettings((prev) => ({
                ...prev,
                eqPreset: presetName,
                eqBands: [...preset],
              }));
            }}
            hwConfig={hwConfig}
            onHwChange={(patch) => setHwConfig((prev) => ({ ...prev, ...patch }))}
            onResetHw={() => setHwConfig(DEFAULT_HW)}
          />
        )}

        {activeView === 'source' && (
          <NativeSourcePanel
            hwConfig={hwConfig}
            subtitleStyle={subtitleStyle}
            audioSettings={audioSettings}
            videoAdj={videoAdj}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="h-9 shrink-0 px-5 border-t border-neutral-200 dark:border-white/8 bg-white dark:bg-[#1b1b1e] flex items-center justify-between gap-4 text-[11px] text-neutral-500 dark:text-neutral-400">
        <div className="flex items-center gap-3 min-w-0 truncate">
          <button
            onClick={() => setShowAbout(true)}
            className="hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Baksa · Created by <span className="font-medium text-neutral-800 dark:text-neutral-200">ℒ Ottahen</span>
          </button>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => setShowShortcuts(true)}
            className="flex items-center gap-1.5 hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Shortcuts</span>
          </button>
          <span aria-hidden="true" className="text-neutral-300 dark:text-white/15">
            ·
          </span>
          <button
            onClick={() => setDarkMode((d) => !d)}
            className="flex items-center gap-1.5 hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {darkMode ? (
              <>
                <Sun className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>
        </div>
      </footer>

      <AboutModal open={showAbout} onClose={() => setShowAbout(false)} />
      <ShortcutsModal open={showShortcuts} onClose={() => setShowShortcuts(false)} />
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Info,
  ListMusic,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Subtitles,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AudioSettings,
  HwAccelConfig,
  LoopMode,
  MediaItem,
  SubtitleStyle,
  SubtitleTrack,
  VideoAdjustments,
} from '../types/baksa';
import { buildCssFilter } from '../utils/colorPresets';
import { formatTimecode, getActiveCues } from '../utils/subtitleParser';

interface CinemaStageProps {
  media: MediaItem;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onPlayStateChange: (playing: boolean) => void;
  currentTime: number;
  duration: number;
  onTimeUpdate: (time: number) => void;
  onDurationChange: (dur: number) => void;
  onEnded: () => void;
  volume: number; // 0..2 (up to 200% boost)
  isMuted: boolean;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  playbackRate: number;
  onPlaybackRateChange: (rate: number) => void;
  loopMode: LoopMode;
  onCycleLoopMode: () => void;
  abLoop: { a: number | null; b: number | null };
  onCycleAbLoop: () => void;
  subtitlesEnabled: boolean;
  onToggleSubtitles: () => void;
  primarySubTrack?: SubtitleTrack;
  secondarySubTrack?: SubtitleTrack;
  subtitleOffset: number;
  subtitleStyle: SubtitleStyle;
  videoAdj: VideoAdjustments;
  audioSettings: AudioSettings;
  hwConfig: HwAccelConfig;
  showInspector: boolean;
  onToggleInspector: () => void;
  showPlaylist: boolean;
  onTogglePlaylist: () => void;
  onPrev: () => void;
  onNext: () => void;
  onOpenMedia: () => void;
  onDropFiles: (files: FileList) => void;
  videoElementRef: React.RefObject<HTMLVideoElement | null>;
  flashMessage: string | null;
  onFlash: (msg: string) => void;
  frameStepSignal: { dir: -1 | 1; seq: number } | null;
  seekSignal: { time: number; seq: number } | null;
  screenshotSignal: number;
}

const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(0,0,0,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

export const CinemaStage: React.FC<CinemaStageProps> = ({
  media,
  isPlaying,
  onTogglePlay,
  onPlayStateChange,
  currentTime,
  duration,
  onTimeUpdate,
  onDurationChange,
  onEnded,
  volume,
  isMuted,
  onVolumeChange,
  onToggleMute,
  playbackRate,
  onPlaybackRateChange,
  loopMode,
  onCycleLoopMode,
  abLoop,
  onCycleAbLoop,
  subtitlesEnabled,
  onToggleSubtitles,
  primarySubTrack,
  secondarySubTrack,
  subtitleOffset,
  subtitleStyle,
  videoAdj,
  audioSettings,
  hwConfig,
  showInspector,
  onToggleInspector,
  showPlaylist,
  onTogglePlaylist,
  onPrev,
  onNext,
  onOpenMedia,
  onDropFiles,
  videoElementRef,
  flashMessage,
  onFlash,
  frameStepSignal,
  seekSignal,
  screenshotSignal,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const timeRef = useRef(currentTime);
  const lastFrameRef = useRef<number | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverX, setHoverX] = useState(0);
  const [imgError, setImgError] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    timeRef.current = currentTime;
  }, [currentTime]);

  // Load thumbnail image for canvas cinema reel rendering
  useEffect(() => {
    setImgError(false);
    if (media.kind !== 'reel' || !media.thumbnail) {
      loadedImageRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImageRef.current = img;
    };
    img.onerror = () => {
      loadedImageRef.current = null;
      setImgError(true);
    };
    img.src = media.thumbnail;

    // Seed atmospheric particles tailored to each cinema reel
    const count =
      media.sceneType === 'kyoto'
        ? 68
        : media.sceneType === 'observatory'
        ? 52
        : 36;
    particlesRef.current = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx:
        media.sceneType === 'kyoto'
          ? -0.025
          : media.sceneType === 'alpine'
          ? 0.015 + Math.random() * 0.015
          : media.sceneType === 'lighthouse'
          ? 0.028 + Math.random() * 0.02
          : 0,
      vy:
        media.sceneType === 'kyoto'
          ? 0.28 + Math.random() * 0.22
          : media.sceneType === 'alpine'
          ? 0.012 + Math.random() * 0.014
          : media.sceneType === 'lighthouse'
          ? -0.004 + Math.random() * 0.008
          : 0,
      size:
        media.sceneType === 'kyoto'
          ? 12 + Math.random() * 14
          : media.sceneType === 'observatory'
          ? 1 + Math.random() * 1.6
          : 1.5 + Math.random() * 2.8,
      alpha: 0.14 + Math.random() * 0.28,
      phase: Math.random() * Math.PI * 2,
    }));
  }, [media.id, media.kind, media.thumbnail, media.sceneType]);

  // Animate canvas cinema reel when media.kind === 'reel'
  useEffect(() => {
    if (media.kind !== 'reel') return;
    let rafId = 0;

    const renderFrame = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.max(320, Math.round(rect.width * dpr));
        const targetH = Math.max(180, Math.round(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          if (lastFrameRef.current !== null && isPlaying) {
            const dt = Math.min(0.1, (now - lastFrameRef.current) / 1000);
            let nextTime = timeRef.current + dt * playbackRate;

            if (abLoop.a !== null && abLoop.b !== null && nextTime >= abLoop.b) {
              nextTime = abLoop.a;
              timeRef.current = nextTime;
              onTimeUpdate(nextTime);
            } else if (nextTime >= media.duration) {
              if (loopMode === 'one') {
                nextTime = 0;
                timeRef.current = nextTime;
                onTimeUpdate(nextTime);
              } else {
                timeRef.current = media.duration;
                onTimeUpdate(media.duration);
                onEnded();
              }
            } else {
              timeRef.current = nextTime;
              onTimeUpdate(nextTime);
            }
          }
          lastFrameRef.current = now;

          const t = timeRef.current;
          const progress = media.duration > 0 ? t / media.duration : 0;

          ctx.save();
          ctx.fillStyle = '#09090b';
          ctx.fillRect(0, 0, targetW, targetH);

          const img = loadedImageRef.current;
          if (img) {
            // Subtle slow Ken Burns camera drift
            const zoom = 1.04 + 0.08 * (0.5 - 0.5 * Math.cos(progress * Math.PI * 2));
            const panX = Math.sin(progress * Math.PI * 2) * 0.024 * targetW;
            const panY = Math.cos(progress * Math.PI * 2) * 0.012 * targetH;

            const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
            const canvasRatio = targetW / targetH;
            let drawW = targetW;
            let drawH = targetH;
            if (imgRatio > canvasRatio) {
              drawW = targetH * imgRatio;
            } else {
              drawH = targetW / imgRatio;
            }
            drawW *= zoom;
            drawH *= zoom;

            const drawX = (targetW - drawW) / 2 + panX;
            const drawY = (targetH - drawH) / 2 + panY;
            ctx.drawImage(img, drawX, drawY, drawW, drawH);
          } else {
            // Fallback stylized cinema gradient if image hasn't loaded yet
            const grad = ctx.createLinearGradient(0, 0, targetW, targetH);
            grad.addColorStop(0, '#14171f');
            grad.addColorStop(1, '#0b0c0f');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, targetW, targetH);
          }

          // Subtle atmospheric particles per scene
          const particles = particlesRef.current;
          for (const p of particles) {
            const px = ((p.x + p.vx * t) % 1 + 1) % 1;
            const py = ((p.y + p.vy * t) % 1 + 1) % 1;
            const x = px * targetW;
            const y = py * targetH;

            if (media.sceneType === 'kyoto') {
              ctx.strokeStyle = `rgba(210, 224, 240, ${p.alpha * 0.45})`;
              ctx.lineWidth = Math.max(1, dpr * 0.8);
              ctx.beginPath();
              ctx.moveTo(x, y);
              ctx.lineTo(x - p.size * 0.14 * dpr, y + p.size * dpr);
              ctx.stroke();
            } else if (media.sceneType === 'observatory') {
              const twinkle = 0.45 + 0.55 * Math.sin(t * 2.1 + p.phase);
              ctx.fillStyle = `rgba(235, 242, 255, ${p.alpha * twinkle})`;
              ctx.beginPath();
              ctx.arc(x, y, p.size * dpr * 0.85, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.fillStyle = `rgba(225, 232, 242, ${p.alpha * 0.35})`;
              ctx.beginPath();
              ctx.arc(x, y, p.size * dpr, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Gentle scene-specific film light breathing
          if (media.sceneType === 'lighthouse') {
            const sweep = (Math.sin(t * 0.85) + 1) * 0.5;
            const beam = ctx.createRadialGradient(
              targetW * 0.66,
              targetH * 0.32,
              0,
              targetW * 0.66,
              targetH * 0.32,
              targetW * 0.42
            );
            beam.addColorStop(0, `rgba(255, 244, 214, ${0.14 * sweep})`);
            beam.addColorStop(1, 'rgba(255, 244, 214, 0)');
            ctx.fillStyle = beam;
            ctx.fillRect(0, 0, targetW, targetH);
          }

          // Soft cinema vignette
          const vigStrength = 0.36 + videoAdj.vignette * 0.42;
          const vig = ctx.createRadialGradient(
            targetW * 0.5,
            targetH * 0.5,
            targetH * 0.25,
            targetW * 0.5,
            targetH * 0.5,
            targetW * 0.72
          );
          vig.addColorStop(0, 'rgba(0,0,0,0)');
          vig.addColorStop(1, `rgba(0,0,0,${vigStrength})`);
          ctx.fillStyle = vig;
          ctx.fillRect(0, 0, targetW, targetH);

          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    lastFrameRef.current = performance.now();
    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [
    media.kind,
    media.id,
    media.duration,
    media.sceneType,
    isPlaying,
    playbackRate,
    loopMode,
    abLoop.a,
    abLoop.b,
    videoAdj.vignette,
    onTimeUpdate,
    onEnded,
  ]);

  // Sync HTML5 video element for real local files
  useEffect(() => {
    const video = videoElementRef.current;
    if (!video || media.kind !== 'file') return;
    if (isPlaying) {
      video.play().catch(() => {
        onPlayStateChange(false);
      });
    } else {
      video.pause();
    }
  }, [isPlaying, media.kind, media.url, videoElementRef, onPlayStateChange]);

  useEffect(() => {
    const video = videoElementRef.current;
    if (!video || media.kind !== 'file') return;
    video.playbackRate = playbackRate;
  }, [playbackRate, media.kind, videoElementRef]);

  // External seek signal
  useEffect(() => {
    if (!seekSignal) return;
    const clamped = Math.max(0, Math.min(duration || 0, seekSignal.time));
    timeRef.current = clamped;
    if (media.kind === 'file' && videoElementRef.current) {
      videoElementRef.current.currentTime = clamped;
    }
    onTimeUpdate(clamped);
  }, [seekSignal, duration, media.kind, videoElementRef, onTimeUpdate]);

  // Frame step signal
  useEffect(() => {
    if (!frameStepSignal) return;
    const frameDur = 1 / (media.fps || 24);
    const next = Math.max(
      0,
      Math.min(duration, timeRef.current + frameStepSignal.dir * frameDur)
    );
    timeRef.current = next;
    if (media.kind === 'file' && videoElementRef.current) {
      videoElementRef.current.pause();
      videoElementRef.current.currentTime = next;
    }
    onPlayStateChange(false);
    onTimeUpdate(next);
    onFlash(frameStepSignal.dir > 0 ? 'Frame +1' : 'Frame -1');
  }, [
    frameStepSignal,
    media.fps,
    media.kind,
    duration,
    videoElementRef,
    onPlayStateChange,
    onTimeUpdate,
    onFlash,
  ]);

  // Capture real PNG screenshot
  const captureScreenshot = useCallback(() => {
    try {
      const out = document.createElement('canvas');
      if (media.kind === 'file' && videoElementRef.current) {
        const video = videoElementRef.current;
        out.width = video.videoWidth || 1280;
        out.height = video.videoHeight || 720;
        const ctx = out.getContext('2d');
        if (!ctx) return;
        ctx.filter = buildCssFilter(videoAdj);
        ctx.drawImage(video, 0, 0, out.width, out.height);
      } else if (canvasRef.current) {
        const src = canvasRef.current;
        out.width = src.width;
        out.height = src.height;
        const ctx = out.getContext('2d');
        if (!ctx) return;
        ctx.filter = buildCssFilter(videoAdj);
        ctx.drawImage(src, 0, 0);
      } else {
        return;
      }

      const dataUrl = out.toDataURL('image/png');
      const a = document.createElement('a');
      const slug = media.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      a.href = dataUrl;
      a.download = `baksa-${slug}-${Math.floor(timeRef.current)}s.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onFlash('Screenshot saved');
    } catch {
      onFlash('Screenshot blocked by source');
    }
  }, [media.kind, media.title, videoAdj, videoElementRef, onFlash]);

  const lastScreenshotRef = useRef(screenshotSignal);
  useEffect(() => {
    if (screenshotSignal !== lastScreenshotRef.current) {
      lastScreenshotRef.current = screenshotSignal;
      captureScreenshot();
    }
  }, [screenshotSignal, captureScreenshot]);

  // Fullscreen tracking
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      onFlash('Fullscreen unavailable');
    }
  };

  const togglePip = async () => {
    const video = videoElementRef.current;
    if (!video || media.kind !== 'file') {
      onFlash('PiP works with local video files');
      return;
    }
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {
      onFlash('Picture-in-Picture unavailable');
    }
  };

  // Auto-hide controls smoothly during playback
  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (isPlaying) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
        setShowSpeedMenu(false);
      }, 2600);
    }
  }, [isPlaying]);

  useEffect(() => {
    if (!isPlaying) {
      setControlsVisible(true);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    } else {
      revealControls();
    }
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [isPlaying, revealControls]);

  const handleSeekBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const target = ratio * duration;
    timeRef.current = target;
    if (media.kind === 'file' && videoElementRef.current) {
      videoElementRef.current.currentTime = target;
    }
    onTimeUpdate(target);
  };

  const handleSeekBarHover = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverTime(ratio * duration);
    setHoverX(e.clientX - rect.left);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target) setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onDropFiles(e.dataTransfer.files);
    }
  };

  const filterCss = useMemo(() => buildCssFilter(videoAdj), [videoAdj]);

  const transformCss = useMemo(() => {
    const sx = videoAdj.flipHorizontal ? -videoAdj.zoom : videoAdj.zoom;
    const sy = videoAdj.flipVertical ? -videoAdj.zoom : videoAdj.zoom;
    return `scale(${sx}, ${sy}) rotate(${videoAdj.rotation}deg)`;
  }, [videoAdj.flipHorizontal, videoAdj.flipVertical, videoAdj.zoom, videoAdj.rotation]);

  const aspectClass = useMemo(() => {
    switch (videoAdj.aspectRatio) {
      case '16:9':
        return 'aspect-video max-h-full max-w-full';
      case '21:9':
        return 'aspect-[21/9] max-h-full max-w-full';
      case '4:3':
        return 'aspect-[4/3] max-h-full max-w-full';
      case '1:1':
        return 'aspect-square max-h-full max-w-full';
      case 'fill':
      case 'auto':
      default:
        return 'w-full h-full';
    }
  }, [videoAdj.aspectRatio]);

  const activePrimaryCues = useMemo(
    () =>
      subtitlesEnabled
        ? getActiveCues(primarySubTrack, currentTime, subtitleOffset)
        : [],
    [subtitlesEnabled, primarySubTrack, currentTime, subtitleOffset]
  );

  const activeSecondaryCues = useMemo(
    () =>
      subtitlesEnabled
        ? getActiveCues(secondarySubTrack, currentTime, subtitleOffset)
        : [],
    [subtitlesEnabled, secondarySubTrack, currentTime, subtitleOffset]
  );

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const loopAPct = abLoop.a !== null && duration > 0 ? (abLoop.a / duration) * 100 : null;
  const loopBPct = abLoop.b !== null && duration > 0 ? (abLoop.b / duration) * 100 : null;
  const currentFrame = Math.floor(currentTime * (media.fps || 24));
  const subtitleShadow =
    subtitleStyle.outlineStrength > 0
      ? `0 1px ${subtitleStyle.outlineStrength * 3}px rgba(0,0,0,0.95), 0 0 ${subtitleStyle.outlineStrength * 1.4}px rgba(0,0,0,0.9)`
      : 'none';

  return (
    <div
      ref={containerRef}
      onMouseMove={revealControls}
      onMouseLeave={() => {
        if (isPlaying) setControlsVisible(false);
        setShowSpeedMenu(false);
      }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex-1 min-w-0 min-h-[420px] h-full bg-[#09090b] overflow-hidden select-none flex items-center justify-center"
    >
      {/* Visual Surface */}
      <div
        onClick={onTogglePlay}
        onDoubleClick={toggleFullscreen}
        className={`relative flex items-center justify-center overflow-hidden cursor-pointer ${aspectClass}`}
      >
        {media.kind === 'file' && media.url ? (
          <video
            ref={videoElementRef}
            src={media.url}
            playsInline
            style={{
              filter: filterCss,
              transform: transformCss,
              transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className={`w-full h-full ${
              videoAdj.aspectRatio === 'fill' ? 'object-cover' : 'object-contain'
            }`}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              if (Number.isFinite(v.duration)) onDurationChange(v.duration);
            }}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (abLoop.a !== null && abLoop.b !== null && v.currentTime >= abLoop.b) {
                v.currentTime = abLoop.a;
              }
              timeRef.current = v.currentTime;
              onTimeUpdate(v.currentTime);
            }}
            onEnded={() => {
              if (loopMode === 'one' && videoElementRef.current) {
                videoElementRef.current.currentTime = 0;
                videoElementRef.current.play().catch(() => undefined);
              } else {
                onEnded();
              }
            }}
          />
        ) : (
          <canvas
            ref={canvasRef}
            style={{
              filter: filterCss,
              transform: transformCss,
              transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className="w-full h-full block"
          />
        )}

        {/* Fallback caption if still fails to load */}
        {media.kind === 'reel' && imgError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#121215] text-white/60 pointer-events-none">
            <p className="font-display text-lg text-white/85">{media.title}</p>
            <p className="text-xs mt-1">{media.resolution} · {media.codec}</p>
          </div>
        )}

        {/* Subtle Top Title Scrim */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/70 via-black/25 to-transparent px-6 pt-4 transition-opacity duration-200 flex items-start justify-between ${
            controlsVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div>
            <h1 className="font-display text-[17px] font-medium text-white tracking-tight leading-snug">
              {media.title}
            </h1>
            <p className="text-xs text-white/70 tabular-nums mt-0.5 flex items-center gap-2">
              <span>{media.resolution}</span>
              <span aria-hidden="true">·</span>
              <span>{media.fps} fps</span>
              <span aria-hidden="true">·</span>
              <span>{media.codec}</span>
              <span aria-hidden="true">·</span>
              <span>{hwConfig.backend === 'software' ? 'Software decode' : `HW ${hwConfig.backend.toUpperCase()}`}</span>
            </p>
          </div>
          {abLoop.a !== null && (
            <div className="text-xs font-mono tabular-nums text-white/85 bg-black/55 backdrop-blur-sm px-2.5 py-1 rounded-md border border-white/15">
              Loop A {formatTimecode(abLoop.a)}
              {abLoop.b !== null ? ` → B ${formatTimecode(abLoop.b)}` : ' → …'}
            </div>
          )}
        </div>

        {/* Media Inspector Overlay (Ctrl+I) */}
        {showInspector && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-16 left-5 z-20 w-[300px] bg-black/80 backdrop-blur-md border border-white/12 rounded-xl p-4 text-xs text-white/85 font-mono tabular-nums space-y-2 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="font-sans font-semibold text-white text-[13px]">Playback Inspector</span>
              <button
                onClick={onToggleInspector}
                className="text-white/55 hover:text-white font-sans text-xs px-1.5 py-0.5 rounded hover:bg-white/10"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-[110px_1fr] gap-y-1.5 gap-x-2">
              <span className="text-white/45">Source</span>
              <span className="truncate">{media.kind === 'file' ? 'Local file' : 'Cinema reel'}</span>
              <span className="text-white/45">Container</span>
              <span>{media.container}</span>
              <span className="text-white/45">Video Codec</span>
              <span>{media.codec}</span>
              <span className="text-white/45">Color Space</span>
              <span>{media.colorSpace}</span>
              <span className="text-white/45">Resolution</span>
              <span>{media.resolution}</span>
              <span className="text-white/45">Frame</span>
              <span>#{currentFrame} @ {media.fps} fps</span>
              <span className="text-white/45">Bitrate</span>
              <span>{media.bitrate}</span>
              <span className="text-white/45">Audio</span>
              <span className="truncate">{media.audioSpec}</span>
              <span className="text-white/45">EQ Preset</span>
              <span>{audioSettings.eqPreset}</span>
              <span className="text-white/45">HW Profile</span>
              <span>{hwConfig.backend} · {hwConfig.gpuApi}</span>
              <span className="text-white/45">Tone Map</span>
              <span>{hwConfig.toneMapping}</span>
              <span className="text-white/45">Subtitles</span>
              <span>
                {primarySubTrack
                  ? `${primarySubTrack.label} (${primarySubTrack.cues.length} cues)`
                  : 'Off'}
              </span>
            </div>
          </div>
        )}

        {/* Dual-track Custom Styled Subtitles */}
        {(activePrimaryCues.length > 0 || activeSecondaryCues.length > 0) && (
          <div
            className="pointer-events-none absolute inset-x-0 flex flex-col items-center gap-1.5 px-6 text-center z-10"
            style={{
              bottom: `${controlsVisible ? Math.max(subtitleStyle.verticalOffset, 16) : subtitleStyle.verticalOffset}%`,
              transition: 'bottom 200ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {activeSecondaryCues.map((cue) => (
              <div
                key={cue.id}
                style={{
                  fontFamily: subtitleStyle.fontFamily,
                  fontSize: `${Math.max(12, Math.round(subtitleStyle.fontSize * 0.78))}px`,
                  color: '#dbeafe',
                  backgroundColor: hexToRgba(
                    subtitleStyle.backgroundColor,
                    Math.min(1, subtitleStyle.backgroundOpacity * 0.85)
                  ),
                  textShadow: subtitleShadow,
                  letterSpacing: `${subtitleStyle.letterSpacing}px`,
                  lineHeight: subtitleStyle.lineHeight,
                  maxWidth: `${subtitleStyle.maxWidthPercent}%`,
                  fontWeight: '400',
                }}
                className="px-3 py-1 rounded-md whitespace-pre-line"
              >
                {cue.text}
              </div>
            ))}
            {activePrimaryCues.map((cue) => (
              <div
                key={cue.id}
                style={{
                  fontFamily: subtitleStyle.fontFamily,
                  fontSize: `${subtitleStyle.fontSize}px`,
                  color: subtitleStyle.textColor,
                  backgroundColor: hexToRgba(
                    subtitleStyle.backgroundColor,
                    subtitleStyle.backgroundOpacity
                  ),
                  textShadow: subtitleShadow,
                  letterSpacing: `${subtitleStyle.letterSpacing}px`,
                  lineHeight: subtitleStyle.lineHeight,
                  maxWidth: `${subtitleStyle.maxWidthPercent}%`,
                  fontWeight: subtitleStyle.fontWeight,
                }}
                className="px-3.5 py-1.5 rounded-md whitespace-pre-line"
              >
                {cue.text}
              </div>
            ))}
          </div>
        )}

        {/* Brief Action Feedback */}
        {flashMessage && (
          <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 bg-black/75 backdrop-blur-md text-white text-sm font-medium px-4 py-2 rounded-lg border border-white/15">
            {flashMessage}
          </div>
        )}
      </div>

      {/* Drag & Drop Target Overlay */}
      {isDraggingOver && (
        <div className="absolute inset-0 z-40 bg-[#0b1320]/85 backdrop-blur-sm border-2 border-dashed border-[#3584e4] m-3 rounded-xl flex flex-col items-center justify-center text-white pointer-events-none">
          <Upload className="w-10 h-10 text-[#62a0ea] mb-3" />
          <p className="font-display text-lg font-medium">Drop media or subtitle file</p>
          <p className="text-xs text-white/70 mt-1">
            MP4 · WebM · MKV · MOV · SRT · VTT · ASS
          </p>
        </div>
      )}

      {/* Floating Minimalist GTK4 Transport OSD */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`absolute inset-x-0 bottom-0 z-20 px-4 pb-4 pt-12 bg-gradient-to-t from-black/85 via-black/45 to-transparent transition-opacity duration-200 ${
          controlsVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="mx-auto max-w-5xl rounded-xl bg-[#18181b]/88 backdrop-blur-xl border border-white/12 px-4 py-3 shadow-2xl">
          {/* Timeline Scrubber */}
          <div
            onClick={handleSeekBarClick}
            onMouseMove={handleSeekBarHover}
            onMouseLeave={() => setHoverTime(null)}
            className="relative h-5 flex items-center cursor-pointer group"
            role="slider"
            aria-label="Seek timeline"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') {
                const t = Math.min(duration, currentTime + 5);
                if (media.kind === 'file' && videoElementRef.current) videoElementRef.current.currentTime = t;
                onTimeUpdate(t);
              } else if (e.key === 'ArrowLeft') {
                const t = Math.max(0, currentTime - 5);
                if (media.kind === 'file' && videoElementRef.current) videoElementRef.current.currentTime = t;
                onTimeUpdate(t);
              }
            }}
          >
            {hoverTime !== null && (
              <div
                style={{ left: `${Math.max(24, hoverX)}px` }}
                className="pointer-events-none absolute -top-7 -translate-x-1/2 bg-black/90 text-white text-[11px] font-mono tabular-nums px-2 py-0.5 rounded border border-white/15"
              >
                {formatTimecode(hoverTime)}
              </div>
            )}
            <div className="relative w-full h-1 group-hover:h-1.5 rounded-full bg-white/20 transition-all duration-150 overflow-hidden">
              {loopAPct !== null && loopBPct !== null && loopBPct > loopAPct && (
                <div
                  className="absolute top-0 bottom-0 bg-amber-400/55"
                  style={{ left: `${loopAPct}%`, width: `${loopBPct - loopAPct}%` }}
                />
              )}
              <div
                className="absolute top-0 bottom-0 left-0 bg-[#3584e4]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div
              className="w-3.5 h-3.5 rounded-full bg-white border-2 border-[#3584e4] shadow absolute -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity"
              style={{ left: `${progressPct}%` }}
            />
          </div>

          {/* Transport Row */}
          <div className="mt-1.5 flex items-center justify-between gap-3">
            {/* Left cluster: Playback + timecode */}
            <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
              <button
                onClick={onPrev}
                title="Previous item"
                aria-label="Previous item"
                className="h-9 w-9 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  const next = Math.max(0, currentTime - 1 / (media.fps || 24));
                  if (media.kind === 'file' && videoElementRef.current) {
                    videoElementRef.current.pause();
                    videoElementRef.current.currentTime = next;
                  }
                  onPlayStateChange(false);
                  onTimeUpdate(next);
                  onFlash('Frame -1');
                }}
                title="Previous frame (,)"
                aria-label="Previous frame"
                className="hidden sm:flex h-9 w-8 rounded-lg items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={onTogglePlay}
                title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="h-10 w-10 rounded-full flex items-center justify-center bg-white text-[#141416] hover:bg-white/90 transition-transform active:scale-95 shrink-0"
              >
                {isPlaying ? (
                  <Pause className="w-4.5 h-4.5 fill-current" />
                ) : (
                  <Play className="w-4.5 h-4.5 fill-current ml-0.5" />
                )}
              </button>
              <button
                onClick={() => {
                  const next = Math.min(duration, currentTime + 1 / (media.fps || 24));
                  if (media.kind === 'file' && videoElementRef.current) {
                    videoElementRef.current.pause();
                    videoElementRef.current.currentTime = next;
                  }
                  onPlayStateChange(false);
                  onTimeUpdate(next);
                  onFlash('Frame +1');
                }}
                title="Next frame (.)"
                aria-label="Next frame"
                className="hidden sm:flex h-9 w-8 rounded-lg items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                onClick={onNext}
                title="Next item"
                aria-label="Next item"
                className="h-9 w-9 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <div className="ml-2 font-mono text-xs tabular-nums text-white/85 whitespace-nowrap shrink-0">
                <span>{formatTimecode(currentTime)}</span>
                <span className="text-white/40 mx-1">/</span>
                <span className="text-white/60">{formatTimecode(duration)}</span>
              </div>
            </div>

            {/* Right cluster: Audio + utilities */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {/* Volume + 200% boost */}
              <div className="hidden md:flex items-center gap-1.5 mr-1">
                <button
                  onClick={onToggleMute}
                  title="Mute (M)"
                  aria-label="Toggle mute"
                  className="h-9 w-9 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                  className="baksa-slider w-20"
                  aria-label="Volume including boost"
                />
                <span
                  className={`font-mono text-[11px] tabular-nums w-9 text-right ${
                    volume > 1 && !isMuted ? 'text-amber-300' : 'text-white/55'
                  }`}
                >
                  {isMuted ? '0%' : `${Math.round(volume * 100)}%`}
                </span>
              </div>

              {/* Speed Menu */}
              <div className="relative">
                <button
                  onClick={() => setShowSpeedMenu((s) => !s)}
                  title="Playback speed ([ / ])"
                  className="h-9 px-2.5 rounded-lg font-mono text-xs tabular-nums text-white/85 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                >
                  {playbackRate}×
                </button>
                {showSpeedMenu && (
                  <div className="absolute bottom-11 right-0 w-24 rounded-lg bg-[#1d1d20] border border-white/15 py-1 shadow-2xl max-h-60 overflow-y-auto baksa-scroll">
                    {SPEED_OPTIONS.map((rate) => (
                      <button
                        key={rate}
                        onClick={() => {
                          onPlaybackRateChange(rate);
                          setShowSpeedMenu(false);
                        }}
                        className={`w-full text-left px-3 py-1.5 text-xs font-mono tabular-nums transition-colors ${
                          playbackRate === rate
                            ? 'bg-[#3584e4] text-white'
                            : 'text-white/80 hover:bg-white/10'
                        }`}
                      >
                        {rate}×
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                onClick={onCycleAbLoop}
                title="Set A-B Loop (L)"
                aria-label="Set A-B loop"
                className={`hidden sm:flex h-9 px-2 rounded-lg items-center justify-center text-[11px] font-mono transition-colors whitespace-nowrap shrink-0 ${
                  abLoop.a !== null
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-white/75 hover:text-white hover:bg-white/10'
                }`}
              >
                {abLoop.a === null ? 'A–B' : abLoop.b === null ? 'A→' : 'A–B*'}
              </button>

              <button
                onClick={onCycleLoopMode}
                title={`Repeat mode: ${loopMode}`}
                aria-label="Cycle repeat mode"
                className={`h-9 w-9 rounded-lg flex items-center justify-center transition-colors relative shrink-0 ${
                  loopMode !== 'off'
                    ? 'text-[#62a0ea] bg-[#3584e4]/15'
                    : 'text-white/75 hover:text-white hover:bg-white/10'
                }`}
              >
                <Repeat className="w-4 h-4" />
                {loopMode === 'one' && (
                  <span className="absolute -bottom-0.5 right-1 text-[9px] font-mono font-bold">
                    1
                  </span>
                )}
              </button>

              <button
                onClick={onToggleSubtitles}
                title="Toggle subtitles (C)"
                aria-label="Toggle subtitles"
                className={`h-9 w-9 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                  subtitlesEnabled
                    ? 'text-[#62a0ea] bg-[#3584e4]/15'
                    : 'text-white/65 hover:text-white hover:bg-white/10'
                }`}
              >
                <Subtitles className="w-4 h-4" />
              </button>

              <button
                onClick={captureScreenshot}
                title="Save frame screenshot (S)"
                aria-label="Save screenshot"
                className="hidden sm:flex h-9 w-9 rounded-lg items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <Camera className="w-4 h-4" />
              </button>

              <button
                onClick={onToggleInspector}
                title="Playback inspector (Ctrl+I)"
                aria-label="Toggle playback inspector"
                className={`hidden sm:flex h-9 w-9 rounded-lg items-center justify-center transition-colors shrink-0 ${
                  showInspector
                    ? 'text-[#62a0ea] bg-[#3584e4]/15'
                    : 'text-white/75 hover:text-white hover:bg-white/10'
                }`}
              >
                <Info className="w-4 h-4" />
              </button>

              {media.kind === 'file' && (
                <button
                  onClick={togglePip}
                  title="Picture in Picture"
                  aria-label="Picture in Picture"
                  className="hidden md:flex h-9 w-9 rounded-lg items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                >
                  <PictureInPicture2 className="w-4 h-4" />
                </button>
              )}

              <button
                onClick={onTogglePlaylist}
                title="Playlist drawer"
                aria-label="Toggle playlist drawer"
                className={`h-9 w-9 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                  showPlaylist
                    ? 'text-[#62a0ea] bg-[#3584e4]/15'
                    : 'text-white/75 hover:text-white hover:bg-white/10'
                }`}
              >
                <ListMusic className="w-4 h-4" />
              </button>

              <button
                onClick={toggleFullscreen}
                title="Fullscreen (F)"
                aria-label="Toggle fullscreen"
                className="h-9 w-9 rounded-lg flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                {isFullscreen ? (
                  <Minimize className="w-4 h-4" />
                ) : (
                  <Maximize className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Subtle quick-open hint if user hasn't loaded their own file yet */}
          {media.kind === 'reel' && (
            <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between gap-4 text-[11px] text-white/55">
              <span>
                Playing built-in cinema reel. Drop any MP4, WebM, MKV, or subtitle file here to play locally.
              </span>
              <button
                onClick={onOpenMedia}
                className="text-[#78aeed] hover:text-white transition-colors whitespace-nowrap shrink-0 font-medium"
              >
                Browse file
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

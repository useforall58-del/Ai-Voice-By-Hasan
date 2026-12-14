import React, { useEffect, useRef, useState } from "react";
import { Download, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { GeneratedAudioItem } from "../types";
import { formatBytes, formatTime, sanitizeFilename } from "../lib/audioUtils";

interface WaveformPlayerProps {
  track: GeneratedAudioItem;
  autoPlaySignal: number;
}

const SPEED_OPTIONS = [0.85, 1.0, 1.15, 1.25, 1.5];

export const WaveformPlayer: React.FC<WaveformPlayerProps> = ({
  track,
  autoPlaySignal,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [audioUrl, setAudioUrl] = useState<string>("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(track.durationSeconds);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [isMuted, setIsMuted] = useState(false);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(track.audioBlob);
    setAudioUrl(url);
    setCurrentTime(0);
    setDuration(track.durationSeconds);
    setIsPlaying(false);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [track]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;
    audio.playbackRate = playbackRate;
    audio.muted = isMuted;
  }, [playbackRate, isMuted, audioUrl]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !audioUrl || autoPlaySignal === 0) return;
    audio.currentTime = 0;
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  }, [autoPlaySignal, audioUrl]);

  // Draw crisp high-DPI waveform bars
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const render = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = container.clientWidth;
      const height = 56;
      if (width <= 0) return;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const peaks = track.peaks.length > 0 ? track.peaks : [0.2, 0.4, 0.3, 0.5];
      const barCount = peaks.length;
      const gap = 2;
      const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);
      const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

      for (let i = 0; i < barCount; i++) {
        const ratio = i / barCount;
        const amplitude = Math.max(0.1, peaks[i]);
        const barHeight = Math.max(4, amplitude * (height - 8));
        const x = i * (barWidth + gap);
        const y = (height - barHeight) / 2;

        if (ratio <= progress) {
          ctx.fillStyle = "#1d4ed8"; // cobalt played
        } else if (hoverRatio !== null && ratio <= hoverRatio) {
          ctx.fillStyle = "#93c5fd"; // hover preview
        } else {
          ctx.fillStyle = "#cbd5e1"; // unplayed slate
        }

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 1.5);
        ctx.fill();
      }
    };

    render();
    const observer = new ResizeObserver(render);
    observer.observe(container);
    return () => observer.disconnect();
  }, [track.peaks, currentTime, duration, hoverRatio]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const skipBy = (deltaSeconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = Math.max(0, Math.min(duration || audio.duration || 0, audio.currentTime + deltaSeconds));
    audio.currentTime = next;
    setCurrentTime(next);
  };

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    const audio = audioRef.current;
    if (!container || !audio) return;
    const rect = container.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetDuration = duration || audio.duration || 0;
    const nextTime = ratio * targetDuration;
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackRate);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setPlaybackRate(next);
  };

  const handleDownload = () => {
    if (!audioUrl) return;
    const a = document.createElement("a");
    a.href = audioUrl;
    a.download = sanitizeFilename(track.title);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <section
      aria-label="Audio playback and export"
      className="bg-white border-t border-slate-200 px-6 lg:px-8 py-4"
    >
      <audio
        ref={audioRef}
        src={audioUrl}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onEnded={() => setIsPlaying(false)}
      />

      <div className="max-w-5xl mx-auto flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display text-sm font-semibold text-slate-900 truncate">
              {track.title}
            </h3>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
              <span>{track.voiceSummary}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">24 kHz WAV</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatBytes(track.byteSize)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={cycleSpeed}
              className="px-2.5 py-1.5 text-xs font-mono tabular-nums font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              title="Change playback speed"
            >
              {playbackRate.toFixed(2).replace(/\.00$/, ".0")}x
            </button>

            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              aria-label={isMuted ? "Unmute" : "Mute"}
              className="h-9 w-9 inline-flex items-center justify-center rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-900"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Download WAV</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => skipBy(-10)}
              aria-label="Rewind 10 seconds"
              className="h-9 w-9 inline-flex items-center justify-center rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause audio" : "Play audio"}
              className="h-10 w-10 inline-flex items-center justify-center rounded-full bg-blue-700 text-white hover:bg-blue-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-700"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => skipBy(10)}
              aria-label="Forward 10 seconds"
              className="h-9 w-9 inline-flex items-center justify-center rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          </div>

          <span className="text-xs font-mono tabular-nums text-slate-600 w-11 text-right shrink-0">
            {formatTime(currentTime)}
          </span>

          <div
            ref={containerRef}
            role="slider"
            tabIndex={0}
            aria-label="Audio timeline"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            onClick={handleScrub}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setHoverRatio(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
            }}
            onMouseLeave={() => setHoverRatio(null)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") skipBy(5);
              if (e.key === "ArrowLeft") skipBy(-5);
            }}
            className="flex-1 h-14 flex items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded"
          >
            <canvas ref={canvasRef} className="w-full h-14 block" />
          </div>

          <span className="text-xs font-mono tabular-nums text-slate-500 w-11 shrink-0">
            {formatTime(duration)}
          </span>
        </div>
      </div>
    </section>
  );
};

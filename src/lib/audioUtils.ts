export function base64ToBlob(base64: string, mimeType = "audio/wav"): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function extractWaveformPeaks(blob: Blob, barCount = 96): Promise<number[]> {
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const view = new DataView(arrayBuffer);

    // Find 'data' chunk in WAV header
    let dataOffset = 44;
    let dataLength = Math.max(0, arrayBuffer.byteLength - 44);

    if (arrayBuffer.byteLength >= 44) {
      const riff =
        String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
      if (riff === "RIFF") {
        let offset = 12;
        while (offset + 8 <= arrayBuffer.byteLength) {
          const id = String.fromCharCode(
            view.getUint8(offset),
            view.getUint8(offset + 1),
            view.getUint8(offset + 2),
            view.getUint8(offset + 3)
          );
          const size = view.getUint32(offset + 4, true);
          if (id === "data") {
            dataOffset = offset + 8;
            dataLength = Math.min(size, arrayBuffer.byteLength - dataOffset);
            break;
          }
          offset += 8 + size + (size % 2);
        }
      }
    }

    const sampleCount = Math.floor(dataLength / 2);
    if (sampleCount <= 0) {
      return Array.from({ length: barCount }, () => 0.15);
    }

    const samplesPerBar = Math.max(1, Math.floor(sampleCount / barCount));
    const peaks: number[] = [];
    let maxPeak = 0.001;

    for (let i = 0; i < barCount; i++) {
      const startSample = i * samplesPerBar;
      const endSample = Math.min(sampleCount, startSample + samplesPerBar);
      const step = Math.max(1, Math.floor((endSample - startSample) / 120));
      let peak = 0;

      for (let s = startSample; s < endSample; s += step) {
        const byteIdx = dataOffset + s * 2;
        if (byteIdx + 1 < arrayBuffer.byteLength) {
          const val = Math.abs(view.getInt16(byteIdx, true)) / 32768;
          if (val > peak) peak = val;
        }
      }
      if (peak > maxPeak) maxPeak = peak;
      peaks.push(peak);
    }

    return peaks.map((p) => Math.max(0.08, Math.min(1, p / maxPeak)));
  } catch {
    return Array.from({ length: barCount }, () => 0.25);
  }
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function estimateReadingSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  // Average natural narration speed ~150 words per minute
  return Math.round((words / 150) * 60);
}

export function sanitizeFilename(title: string): string {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${base || "cadence-audio"}.wav`;
}

export function stripMarkdownForSpeech(raw: string): string {
  return raw
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/`{1,3}[^`]*`{1,3}/g, (match) => match.replace(/`/g, ""))
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*>\s+/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

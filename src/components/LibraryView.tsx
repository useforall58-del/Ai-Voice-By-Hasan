import React, { useMemo, useState } from "react";
import { Download, Play, Search, Trash2 } from "lucide-react";
import { GeneratedAudioItem } from "../types";
import { formatBytes, formatTime, sanitizeFilename } from "../lib/audioUtils";

interface LibraryViewProps {
  items: GeneratedAudioItem[];
  activeTrackId: string | null;
  onSelectTrack: (item: GeneratedAudioItem) => void;
  onDeleteTrack: (id: string) => void;
  onGoToStudio: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  items,
  activeTrackId,
  onSelectTrack,
  onDeleteTrack,
  onGoToStudio,
}) => {
  const [query, setQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<"all" | "single" | "dialogue">("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (modeFilter !== "all" && item.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.voiceSummary.toLowerCase().includes(q) ||
        item.textExcerpt.toLowerCase().includes(q)
      );
    });
  }, [items, query, modeFilter]);

  const handleDownload = (item: GeneratedAudioItem) => {
    const url = URL.createObjectURL(item.audioBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = sanitizeFilename(item.title);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="flex-1 overflow-y-auto px-6 lg:px-10 py-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Audio Library
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Generated WAV recordings saved locally in this browser.
            </p>
          </div>

          {items.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search recordings..."
                  className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md w-56 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                />
              </div>

              <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
                {(["all", "single", "dialogue"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setModeFilter(m)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      modeFilter === m
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {m === "all" ? "All" : m === "single" ? "Narration" : "Dialogue"}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {items.length === 0 ? (
          <div className="py-20 text-center max-w-md mx-auto">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              No audio files yet
            </h2>
            <p className="mt-2 text-sm text-slate-500 leading-relaxed">
              Paste a document or import a Markdown or text file in the Document Studio to render your first natural-sounding WAV recording.
            </p>
            <button
              type="button"
              onClick={onGoToStudio}
              className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-700"
            >
              Open Document Studio
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-slate-500">
              No recordings match your current filter.
            </p>
          </div>
        ) : (
          <div className="mt-6 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Document</th>
                    <th className="py-3 px-4">Voice</th>
                    <th className="py-3 px-4 text-right">Duration</th>
                    <th className="py-3 px-4 text-right">Size</th>
                    <th className="py-3 px-4 text-right">Created</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((item) => {
                    const isSelected = item.id === activeTrackId;
                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          isSelected ? "bg-blue-50/40" : "hover:bg-slate-50"
                        }`}
                      >
                        <td className="py-3.5 px-4 max-w-xs">
                          <div className="font-medium text-slate-900 truncate">
                            {item.title}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 truncate">
                            {item.mode === "dialogue" ? "Dialogue" : "Narration"} · {item.textExcerpt}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {item.voiceSummary}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                          {formatTime(item.durationSeconds)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                          {formatBytes(item.byteSize)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                          {new Date(item.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onSelectTrack(item)}
                              aria-label={`Play ${item.title}`}
                              className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-600 hover:text-blue-700 hover:bg-blue-50 transition-colors"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownload(item)}
                              aria-label={`Download ${item.title}`}
                              className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTrack(item.id)}
                              aria-label={`Delete ${item.title}`}
                              className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

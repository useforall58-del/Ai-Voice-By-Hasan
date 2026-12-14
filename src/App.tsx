import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, AudioLines, FileText, Loader2, X } from "lucide-react";
import { TopBar } from "./components/TopBar";
import { VoiceSidebar } from "./components/VoiceSidebar";
import { WaveformPlayer } from "./components/WaveformPlayer";
import { DialogueEditor } from "./components/DialogueEditor";
import { LibraryView } from "./components/LibraryView";
import {
  DialogueLine,
  GeneratedAudioItem,
  SAMPLE_DIALOGUE,
  SAMPLE_DOCUMENTS,
  STYLE_PRESETS,
  SpeakerConfig,
  VoiceName,
  WorkspaceView,
} from "./types";
import {
  base64ToBlob,
  estimateReadingSeconds,
  extractWaveformPeaks,
  formatTime,
  stripMarkdownForSpeech,
} from "./lib/audioUtils";
import {
  deleteLibraryItem,
  loadLibraryItems,
  saveLibraryItem,
} from "./lib/audioStorage";

export default function App() {
  const [activeView, setActiveView] = useState<WorkspaceView>("studio");

  // Document Studio state
  const [docTitle, setDocTitle] = useState(SAMPLE_DOCUMENTS[0].title);
  const [docText, setDocText] = useState(SAMPLE_DOCUMENTS[0].content);
  const [selectedVoice, setSelectedVoice] = useState<VoiceName>("Kore");
  const [selectedStyleId, setSelectedStyleId] = useState<string>(STYLE_PRESETS[0].id);
  const [customStyle, setCustomStyle] = useState<string>(STYLE_PRESETS[0].prompt);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Dialogue Script state
  const [dialogueTitle, setDialogueTitle] = useState("Field Notes — Episode 14");
  const [speakerA, setSpeakerA] = useState<SpeakerConfig>({
    name: "Alex",
    voice: "Puck",
    style: "Engaging, warm podcast host",
  });
  const [speakerB, setSpeakerB] = useState<SpeakerConfig>({
    name: "Sam",
    voice: "Kore",
    style: "Thoughtful, articulate co-host",
  });
  const [dialogueLines, setDialogueLines] = useState<DialogueLine[]>(SAMPLE_DIALOGUE);

  // Synthesis & playback state
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [library, setLibrary] = useState<GeneratedAudioItem[]>([]);
  const [activeTrack, setActiveTrack] = useState<GeneratedAudioItem | null>(null);
  const [autoPlaySignal, setAutoPlaySignal] = useState(0);

  // Voice audition state
  const [auditioningVoice, setAuditioningVoice] = useState<VoiceName | null>(null);
  const [auditionLoadingVoice, setAuditionLoadingVoice] = useState<VoiceName | null>(null);
  const auditionAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewCacheRef = useRef<Map<string, string>>(new Map());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    loadLibraryItems().then((items) => {
      setLibrary(items);
      if (items.length > 0) {
        setActiveTrack(items[0]);
      }
    });

    const cache = previewCacheRef.current;
    return () => {
      if (auditionAudioRef.current) {
        auditionAudioRef.current.pause();
      }
      cache.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const wordCount = useMemo(() => {
    if (activeView === "dialogue") {
      return dialogueLines
        .map((l) => l.text)
        .join(" ")
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
    }
    return docText.trim().split(/\s+/).filter(Boolean).length;
  }, [activeView, docText, dialogueLines]);

  const charCount = useMemo(() => {
    if (activeView === "dialogue") {
      return dialogueLines.reduce((acc, l) => acc + l.text.length, 0);
    }
    return docText.length;
  }, [activeView, docText, dialogueLines]);

  const estimatedDuration = useMemo(() => {
    const source =
      activeView === "dialogue"
        ? dialogueLines.map((l) => l.text).join(" ")
        : docText;
    return estimateReadingSeconds(source);
  }, [activeView, docText, dialogueLines]);

  const stopAudition = () => {
    if (auditionAudioRef.current) {
      auditionAudioRef.current.pause();
      auditionAudioRef.current.currentTime = 0;
    }
    setAuditioningVoice(null);
  };

  const handleAuditionVoice = async (voice: VoiceName) => {
    setErrorMessage(null);
    if (auditioningVoice === voice) {
      stopAudition();
      return;
    }

    stopAudition();
    const cacheKey = `${voice}::${customStyle.trim()}`;
    const cachedUrl = previewCacheRef.current.get(cacheKey);

    if (cachedUrl) {
      const audio = new Audio(cachedUrl);
      auditionAudioRef.current = audio;
      audio.onended = () => setAuditioningVoice(null);
      setAuditioningVoice(voice);
      audio.play().catch(() => setAuditioningVoice(null));
      return;
    }

    setAuditionLoadingVoice(voice);
    try {
      const res = await fetch("/api/tts/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voice, style: customStyle }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to preview voice.");
      }

      const blob = base64ToBlob(data.audioBase64, data.mimeType || "audio/wav");
      const url = URL.createObjectURL(blob);
      previewCacheRef.current.set(cacheKey, url);

      const audio = new Audio(url);
      auditionAudioRef.current = audio;
      audio.onended = () => setAuditioningVoice(null);
      setAuditioningVoice(voice);
      await audio.play();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to load voice preview."
      );
      setAuditioningVoice(null);
    } finally {
      setAuditionLoadingVoice(null);
    }
  };

  const importTextFile = async (file: File) => {
    setErrorMessage(null);
    const allowedExt = /\.(txt|md|markdown|srt|text)$/i;
    if (!allowedExt.test(file.name) && !file.type.startsWith("text/")) {
      setErrorMessage(
        "Unsupported file format. Please import a plain text (.txt) or Markdown (.md) document."
      );
      return;
    }

    try {
      const raw = await file.text();
      const isMarkdown = /\.(md|markdown)$/i.test(file.name);
      const cleaned = isMarkdown ? stripMarkdownForSpeech(raw) : raw.trim();

      if (!cleaned) {
        setErrorMessage("The selected document is empty.");
        return;
      }

      const titleWithoutExt = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
      setDocTitle(titleWithoutExt);
      setDocText(cleaned.slice(0, 25000));
      setActiveView("studio");
    } catch {
      setErrorMessage("Could not read the selected file.");
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      importTextFile(file);
    }
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      importTextFile(file);
    }
  };

  const handleLoadNextSample = () => {
    const nextIdx = (sampleIndex + 1) % SAMPLE_DOCUMENTS.length;
    setSampleIndex(nextIdx);
    setDocTitle(SAMPLE_DOCUMENTS[nextIdx].title);
    setDocText(SAMPLE_DOCUMENTS[nextIdx].content);
    setErrorMessage(null);
  };

  const handleGenerateAudio = async () => {
    setErrorMessage(null);
    stopAudition();

    if (activeView === "studio" && !docText.trim()) {
      setErrorMessage("Enter or import document text before generating audio.");
      return;
    }
    if (
      activeView === "dialogue" &&
      dialogueLines.every((l) => !l.text.trim())
    ) {
      setErrorMessage("Add at least one spoken line to the dialogue script.");
      return;
    }

    setIsGenerating(true);
    try {
      const payload =
        activeView === "dialogue"
          ? {
              mode: "dialogue",
              title: dialogueTitle.trim() || "Untitled Dialogue",
              speakerA,
              speakerB,
              dialogueLines,
            }
          : {
              mode: "single",
              title: docTitle.trim() || "Untitled Document",
              text: docText,
              voice: selectedVoice,
              style: customStyle,
            };

      const res = await fetch("/api/tts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Speech synthesis failed.");
      }

      const audioBlob = base64ToBlob(data.audioBase64, data.mimeType || "audio/wav");
      const peaks = await extractWaveformPeaks(audioBlob, 96);

      const newItem: GeneratedAudioItem = {
        id: `track-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title:
          activeView === "dialogue"
            ? dialogueTitle.trim() || "Untitled Dialogue"
            : docTitle.trim() || "Untitled Document",
        mode: activeView === "dialogue" ? "dialogue" : "single",
        voiceSummary:
          activeView === "dialogue"
            ? `${speakerA.name || "Alex"} (${speakerA.voice}) & ${speakerB.name || "Sam"} (${speakerB.voice})`
            : `${selectedVoice} · ${
                STYLE_PRESETS.find((p) => p.id === selectedStyleId)?.label || "Custom"
              }`,
        styleSummary:
          activeView === "dialogue"
            ? `${speakerA.style} / ${speakerB.style}`
            : customStyle,
        textExcerpt:
          activeView === "dialogue"
            ? dialogueLines
                .map((l) => l.text)
                .join(" ")
                .slice(0, 120)
            : docText.replace(/\s+/g, " ").slice(0, 120),
        durationSeconds: data.durationSeconds || 0,
        byteSize: data.byteSize || audioBlob.size,
        chunkCount: data.chunkCount || 1,
        createdAt: Date.now(),
        audioBlob,
        peaks,
      };

      await saveLibraryItem(newItem);
      setLibrary((prev) => [newItem, ...prev]);
      setActiveTrack(newItem);
      setAutoPlaySignal((n) => n + 1);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to generate audio. Please try again."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteTrack = async (id: string) => {
    await deleteLibraryItem(id);
    setLibrary((prev) => prev.filter((item) => item.id !== id));
    if (activeTrack?.id === id) {
      setActiveTrack(null);
    }
  };

  const handleSelectLibraryTrack = (item: GeneratedAudioItem) => {
    setActiveTrack(item);
    setAutoPlaySignal((n) => n + 1);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.md,.markdown,.srt,text/plain,text/markdown"
        onChange={handleFileInputChange}
        className="hidden"
      />

      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onImportClick={() => fileInputRef.current?.click()}
        libraryCount={library.length}
      />

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {activeView !== "library" && (
          <VoiceSidebar
            mode={activeView}
            selectedVoice={selectedVoice}
            onSelectVoice={setSelectedVoice}
            selectedStyleId={selectedStyleId}
            customStyle={customStyle}
            onSelectStylePreset={(presetId, prompt) => {
              setSelectedStyleId(presetId);
              setCustomStyle(prompt);
            }}
            onChangeCustomStyle={(val) => {
              setSelectedStyleId("custom");
              setCustomStyle(val);
            }}
            auditioningVoice={auditioningVoice}
            auditionLoadingVoice={auditionLoadingVoice}
            onAuditionVoice={handleAuditionVoice}
            speakerA={speakerA}
            speakerB={speakerB}
            onChangeSpeakerA={setSpeakerA}
            onChangeSpeakerB={setSpeakerB}
          />
        )}

        <main className="flex-1 flex flex-col min-w-0">
          {activeView === "library" ? (
            <LibraryView
              items={library}
              activeTrackId={activeTrack?.id ?? null}
              onSelectTrack={handleSelectLibraryTrack}
              onDeleteTrack={handleDeleteTrack}
              onGoToStudio={() => setActiveView("studio")}
            />
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!isDraggingFile) setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={handleDrop}
              className="relative flex-1 flex flex-col overflow-y-auto px-6 lg:px-10 py-8"
            >
              {isDraggingFile && (
                <div className="absolute inset-4 z-20 rounded-xl border-2 border-dashed border-blue-700 bg-blue-50/90 flex flex-col items-center justify-center pointer-events-none">
                  <FileText className="w-8 h-8 text-blue-700 mb-2" />
                  <p className="font-display text-base font-semibold text-slate-900">
                    Drop your text or Markdown document
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Supports .txt, .md, and .srt files up to 25,000 characters
                  </p>
                </div>
              )}

              <div className="w-full max-w-4xl mx-auto flex-1 flex flex-col">
                {errorMessage && (
                  <div
                    role="alert"
                    className="mb-6 flex items-start justify-between gap-3 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle
                        className="w-4 h-4 text-red-600 mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{errorMessage}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setErrorMessage(null)}
                      aria-label="Dismiss error"
                      className="text-red-500 hover:text-red-700 shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
                  <div className="flex-1 min-w-[220px]">
                    <input
                      type="text"
                      value={activeView === "dialogue" ? dialogueTitle : docTitle}
                      onChange={(e) =>
                        activeView === "dialogue"
                          ? setDialogueTitle(e.target.value)
                          : setDocTitle(e.target.value)
                      }
                      aria-label="Document title"
                      placeholder="Untitled Document"
                      className="w-full font-display text-2xl font-bold tracking-tight text-slate-900 placeholder:text-slate-400 bg-transparent border-0 focus:outline-none"
                    />
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono tabular-nums">
                        {wordCount.toLocaleString()} words
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {charCount.toLocaleString()} / 25,000 chars
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        ~{formatTime(estimatedDuration)} est. runtime
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 text-xs font-medium">
                    {activeView === "studio" ? (
                      <>
                        <button
                          type="button"
                          onClick={handleLoadNextSample}
                          className="text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
                        >
                          Load Sample
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDocText("");
                            setDocTitle("Untitled Document");
                          }}
                          className="text-slate-500 hover:text-red-600 transition-colors whitespace-nowrap"
                        >
                          Clear
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setDialogueLines(SAMPLE_DIALOGUE);
                          setDialogueTitle("Field Notes — Episode 14");
                        }}
                        className="text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
                      >
                        Reset Sample Script
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-6 flex-1 flex flex-col">
                  {activeView === "studio" ? (
                    <div className="flex-1 flex flex-col bg-white border border-slate-200 rounded-lg overflow-hidden">
                      <textarea
                        value={docText}
                        onChange={(e) => setDocText(e.target.value.slice(0, 25000))}
                        placeholder="Paste your article, essay, report, or drop a .txt / .md file anywhere in this workspace..."
                        className="flex-1 min-h-[340px] w-full p-6 text-[16px] leading-[1.7] text-slate-800 placeholder:text-slate-400 bg-white border-0 resize-none focus:outline-none"
                      />
                    </div>
                  ) : (
                    <DialogueEditor
                      lines={dialogueLines}
                      speakerA={speakerA}
                      speakerB={speakerB}
                      onChangeLines={setDialogueLines}
                    />
                  )}
                </div>

                <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-slate-500">
                    {activeView === "dialogue"
                      ? `Dual-speaker mastering · ${speakerA.name || "Alex"} & ${speakerB.name || "Sam"} · 24 kHz WAV`
                      : `Single-speaker narration · ${selectedVoice} · Automatic paragraph chunking · 24 kHz WAV`}
                  </p>

                  <button
                    type="button"
                    onClick={handleGenerateAudio}
                    disabled={isGenerating}
                    className="inline-flex items-center gap-2.5 px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-700"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>Synthesizing Audio...</span>
                      </>
                    ) : (
                      <>
                        <AudioLines className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Generate Audio</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTrack && (
            <WaveformPlayer
              track={activeTrack}
              autoPlaySignal={autoPlaySignal}
            />
          )}
        </main>
      </div>
    </div>
  );
}

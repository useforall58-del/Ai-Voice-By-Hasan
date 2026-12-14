import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { DialogueLine, SpeakerConfig } from "../types";

interface DialogueEditorProps {
  lines: DialogueLine[];
  speakerA: SpeakerConfig;
  speakerB: SpeakerConfig;
  onChangeLines: (lines: DialogueLine[]) => void;
}

const QUICK_CUES = ["<breath>", "<laugh>", "|mhm|", "|yeah|"];

export const DialogueEditor: React.FC<DialogueEditorProps> = ({
  lines,
  speakerA,
  speakerB,
  onChangeLines,
}) => {
  const updateLine = (id: string, patch: Partial<DialogueLine>) => {
    onChangeLines(lines.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const removeLine = (id: string) => {
    if (lines.length <= 1) return;
    onChangeLines(lines.filter((l) => l.id !== id));
  };

  const addLine = () => {
    const last = lines[lines.length - 1];
    const nextSpeaker: "A" | "B" = last?.speaker === "A" ? "B" : "A";
    onChangeLines([
      ...lines,
      {
        id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        speaker: nextSpeaker,
        text: "",
      },
    ]);
  };

  const appendCue = (id: string, cue: string) => {
    const line = lines.find((l) => l.id === id);
    if (!line) return;
    const spacer = line.text && !line.text.endsWith(" ") ? " " : "";
    updateLine(id, { text: `${line.text}${spacer}${cue} ` });
  };

  return (
    <div className="space-y-4">
      {lines.map((line, index) => {
        const isA = line.speaker === "A";
        return (
          <div
            key={line.id}
            className="bg-white border border-slate-200 rounded-lg p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
                  <button
                    type="button"
                    onClick={() => updateLine(line.id, { speaker: "A" })}
                    className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      isA
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {speakerA.name || "Speaker A"}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateLine(line.id, { speaker: "B" })}
                    className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      !isA
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {speakerB.name || "Speaker B"}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {QUICK_CUES.map((cue) => (
                  <button
                    key={cue}
                    type="button"
                    onClick={() => appendCue(line.id, cue)}
                    className="px-2 py-1 text-[11px] font-mono text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors whitespace-nowrap shrink-0"
                    title={`Insert ${cue}`}
                  >
                    {cue}
                  </button>
                ))}

                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLine(line.id)}
                    aria-label="Remove dialogue turn"
                    className="ml-1 h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <textarea
              rows={2}
              value={line.text}
              onChange={(e) => updateLine(line.id, { text: e.target.value })}
              placeholder={`Enter ${isA ? speakerA.name || "Speaker A" : speakerB.name || "Speaker B"}'s line...`}
              className="mt-3 w-full text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 bg-transparent border-0 resize-y focus:outline-none"
            />
          </div>
        );
      })}

      <button
        type="button"
        onClick={addLine}
        className="w-full py-3 border border-dashed border-slate-300 hover:border-slate-400 hover:bg-white rounded-lg text-sm font-medium text-slate-600 hover:text-slate-900 inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
      >
        <Plus className="w-4 h-4" aria-hidden="true" />
        <span>Add Dialogue Turn</span>
      </button>
    </div>
  );
};

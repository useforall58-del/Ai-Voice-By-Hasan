import React from "react";
import { Loader2, Play, Square } from "lucide-react";
import {
  STYLE_PRESETS,
  SpeakerConfig,
  VOICE_PROFILES,
  VoiceName,
  WorkspaceView,
} from "../types";

interface VoiceSidebarProps {
  mode: WorkspaceView;
  selectedVoice: VoiceName;
  onSelectVoice: (voice: VoiceName) => void;
  selectedStyleId: string;
  customStyle: string;
  onSelectStylePreset: (presetId: string, prompt: string) => void;
  onChangeCustomStyle: (value: string) => void;
  auditioningVoice: VoiceName | null;
  auditionLoadingVoice: VoiceName | null;
  onAuditionVoice: (voice: VoiceName) => void;
  speakerA: SpeakerConfig;
  speakerB: SpeakerConfig;
  onChangeSpeakerA: (next: SpeakerConfig) => void;
  onChangeSpeakerB: (next: SpeakerConfig) => void;
}

export const VoiceSidebar: React.FC<VoiceSidebarProps> = ({
  mode,
  selectedVoice,
  onSelectVoice,
  selectedStyleId,
  customStyle,
  onSelectStylePreset,
  onChangeCustomStyle,
  auditioningVoice,
  auditionLoadingVoice,
  onAuditionVoice,
  speakerA,
  speakerB,
  onChangeSpeakerA,
  onChangeSpeakerB,
}) => {
  if (mode === "dialogue") {
    return (
      <aside className="w-full lg:w-[300px] xl:w-[320px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
        <div className="p-6 border-b border-slate-200">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Speaker A
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Primary host or narrator voice.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="speaker-a-name"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Name
              </label>
              <input
                id="speaker-a-name"
                type="text"
                value={speakerA.name}
                onChange={(e) =>
                  onChangeSpeakerA({ ...speakerA, name: e.target.value })
                }
                placeholder="Alex"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
              />
            </div>

            <div>
              <label
                htmlFor="speaker-a-voice"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Voice
              </label>
              <div className="flex items-center gap-2">
                <select
                  id="speaker-a-voice"
                  value={speakerA.voice}
                  onChange={(e) =>
                    onChangeSpeakerA({
                      ...speakerA,
                      voice: e.target.value as VoiceName,
                    })
                  }
                  className="flex-1 px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                >
                  {VOICE_PROFILES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} — {v.tone}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onAuditionVoice(speakerA.voice)}
                  disabled={auditionLoadingVoice === speakerA.voice}
                  aria-label={`Audition ${speakerA.voice}`}
                  className="h-9 w-9 inline-flex items-center justify-center rounded-md border border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                >
                  {auditionLoadingVoice === speakerA.voice ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : auditioningVoice === speakerA.voice ? (
                    <Square className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="speaker-a-style"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Delivery Direction
              </label>
              <input
                id="speaker-a-style"
                type="text"
                value={speakerA.style}
                onChange={(e) =>
                  onChangeSpeakerA({ ...speakerA, style: e.target.value })
                }
                placeholder="Engaging, bright podcast host"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
              />
            </div>
          </div>
        </div>

        <div className="p-6 border-b border-slate-200">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Speaker B
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Co-host, interviewee, or second character.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="speaker-b-name"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Name
              </label>
              <input
                id="speaker-b-name"
                type="text"
                value={speakerB.name}
                onChange={(e) =>
                  onChangeSpeakerB({ ...speakerB, name: e.target.value })
                }
                placeholder="Sam"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
              />
            </div>

            <div>
              <label
                htmlFor="speaker-b-voice"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Voice
              </label>
              <div className="flex items-center gap-2">
                <select
                  id="speaker-b-voice"
                  value={speakerB.voice}
                  onChange={(e) =>
                    onChangeSpeakerB({
                      ...speakerB,
                      voice: e.target.value as VoiceName,
                    })
                  }
                  className="flex-1 px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                >
                  {VOICE_PROFILES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} — {v.tone}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onAuditionVoice(speakerB.voice)}
                  disabled={auditionLoadingVoice === speakerB.voice}
                  aria-label={`Audition ${speakerB.voice}`}
                  className="h-9 w-9 inline-flex items-center justify-center rounded-md border border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                >
                  {auditionLoadingVoice === speakerB.voice ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : auditioningVoice === speakerB.voice ? (
                    <Square className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="speaker-b-style"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Delivery Direction
              </label>
              <input
                id="speaker-b-style"
                type="text"
                value={speakerB.style}
                onChange={(e) =>
                  onChangeSpeakerB({ ...speakerB, style: e.target.value })
                }
                placeholder="Thoughtful, articulate co-host"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
              />
            </div>
          </div>
        </div>

        <div className="p-6">
          <h3 className="font-display text-xs font-semibold text-slate-900">
            Natural Speech Cues
          </h3>
          <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
            Insert cues inline in any dialogue line for realistic pacing:
          </p>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="font-mono text-slate-800">&lt;breath&gt;</dt>
              <dd className="text-slate-500">Natural inhale pause</dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="font-mono text-slate-800">&lt;laugh&gt;</dt>
              <dd className="text-slate-500">Light chuckle</dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="font-mono text-slate-800">|mhm| / |yeah|</dt>
              <dd className="text-slate-500">Listener backchannel</dd>
            </div>
          </dl>
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-full lg:w-[300px] xl:w-[320px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
      <div className="p-6 border-b border-slate-200">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Voice Selection
          </h2>
          <span className="text-xs text-slate-500">5 studio voices</span>
        </div>

        <div className="mt-4 divide-y divide-slate-100 border-t border-b border-slate-100">
          {VOICE_PROFILES.map((voice) => {
            const isSelected = selectedVoice === voice.id;
            const isPlaying = auditioningVoice === voice.id;
            const isLoading = auditionLoadingVoice === voice.id;

            return (
              <div
                key={voice.id}
                className={`py-3 flex items-center justify-between gap-3 transition-colors ${
                  isSelected ? "bg-blue-50/50 -mx-3 px-3 rounded-md" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectVoice(voice.id)}
                  className="flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-sm font-semibold ${
                        isSelected ? "text-blue-700" : "text-slate-900"
                      }`}
                    >
                      {voice.name}
                    </span>
                    <span className="text-xs text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-slate-600">{voice.tone}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 truncate">
                    {voice.register} · {voice.bestFor}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onAuditionVoice(voice.id)}
                  disabled={isLoading}
                  aria-label={
                    isPlaying
                      ? `Stop ${voice.name} preview`
                      : `Audition ${voice.name} voice`
                  }
                  title={`Audition ${voice.name}`}
                  className={`h-9 w-9 inline-flex items-center justify-center rounded-md border transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                    isPlaying
                      ? "border-blue-700 bg-blue-700 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  {isLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : isPlaying ? (
                    <Square className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-6 flex-1">
        <h2 className="font-display text-sm font-semibold text-slate-900">
          Delivery Style
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Guide pacing, warmth, and vocal phrasing.
        </p>

        <div className="mt-3 grid grid-cols-2 gap-1.5">
          {STYLE_PRESETS.map((preset) => {
            const active = selectedStyleId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectStylePreset(preset.id, preset.prompt)}
                className={`px-3 py-2 text-xs font-medium rounded-md text-left transition-colors whitespace-nowrap truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-900"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          <label
            htmlFor="style-direction"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Style Direction
          </label>
          <textarea
            id="style-direction"
            rows={3}
            value={customStyle}
            onChange={(e) => onChangeCustomStyle(e.target.value)}
            placeholder="Describe pacing, tone, and emphasis..."
            className="w-full px-3 py-2 text-xs leading-relaxed text-slate-900 bg-white border border-slate-300 rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
          />
        </div>
      </div>
    </aside>
  );
};

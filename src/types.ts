export type VoiceName = "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr";

export type WorkspaceView = "studio" | "dialogue" | "library";

export interface VoiceProfile {
  id: VoiceName;
  name: string;
  tone: string;
  register: string;
  bestFor: string;
}

export interface StylePreset {
  id: string;
  label: string;
  prompt: string;
}

export interface SpeakerConfig {
  name: string;
  voice: VoiceName;
  style: string;
}

export interface DialogueLine {
  id: string;
  speaker: "A" | "B";
  text: string;
}

export interface GeneratedAudioItem {
  id: string;
  title: string;
  mode: "single" | "dialogue";
  voiceSummary: string;
  styleSummary: string;
  textExcerpt: string;
  durationSeconds: number;
  byteSize: number;
  chunkCount: number;
  createdAt: number;
  audioBlob: Blob;
  peaks: number[];
}

export const VOICE_PROFILES: VoiceProfile[] = [
  {
    id: "Kore",
    name: "Kore",
    tone: "Warm",
    register: "Balanced alto",
    bestFor: "Articles, essays, audiobooks",
  },
  {
    id: "Puck",
    name: "Puck",
    tone: "Bright",
    register: "Expressive tenor",
    bestFor: "Podcasts, product walkthroughs",
  },
  {
    id: "Charon",
    name: "Charon",
    tone: "Deep",
    register: "Resonant baritone",
    bestFor: "Documentaries, longform reports",
  },
  {
    id: "Fenrir",
    name: "Fenrir",
    tone: "Crisp",
    register: "Articulate mid-low",
    bestFor: "Technical briefs, executive memos",
  },
  {
    id: "Zephyr",
    name: "Zephyr",
    tone: "Calm",
    register: "Soft lyrical",
    bestFor: "Fiction, reflections, guided audio",
  },
];

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "editorial",
    label: "Editorial",
    prompt: "Warm, clear editorial narrator with natural pacing and crisp articulation",
  },
  {
    id: "documentary",
    label: "Documentary",
    prompt: "Measured, authoritative documentary narrator with unhurried phrasing",
  },
  {
    id: "audiobook",
    label: "Audiobook",
    prompt: "Intimate, expressive literary storyteller with gentle cadence shifts",
  },
  {
    id: "briefing",
    label: "News Briefing",
    prompt: "Clear, composed broadcast anchor delivering information concisely",
  },
  {
    id: "conversational",
    label: "Conversational",
    prompt: "Natural, friendly everyday speaking voice as if explaining to a colleague",
  },
  {
    id: "lecture",
    label: "Lecture",
    prompt: "Patient, structured educator emphasizing key concepts clearly",
  },
];

export const SAMPLE_DOCUMENTS: Array<{ title: string; content: string }> = [
  {
    title: "Architecture of Quiet Spaces",
    content: `Good acoustics are rarely noticed until they are missing. Walk into a well-proportioned timber reading room and the first sensation is not silence, but clarity. Footsteps soften, pages turn without harshness, and a human voice carries across the table without strain.

For centuries, builders achieved this balance through material honesty—lime plaster, wool drapery, heavy oak bookshelves, and coffered ceilings that scatter sound waves gently rather than bouncing them back as glare. Today, designing for calm audio environments requires the same attention to texture and proportion, whether shaping a physical library or crafting spoken-word recordings meant to be heard on a morning commute.`,
  },
  {
    title: "Q3 Field Research Summary",
    content: `Executive Summary: Between July and September, our field team interviewed forty-two independent publishers and audio editors across six cities. Three consistent priorities emerged from those conversations.

First, listeners abandon synthetic audio within twenty seconds when phrasing feels mechanical or pauses land in the wrong places. Natural breath and sentence-level cadence matter far more than sheer speaking speed.

Second, teams want to import existing Markdown drafts and plain-text manuscripts directly, audition a voice in seconds, and export uncompressed WAV masters ready for mastering or podcast distribution.`,
  },
];

export const SAMPLE_DIALOGUE: DialogueLine[] = [
  {
    id: "line-1",
    speaker: "A",
    text: "Welcome back to Field Notes. <breath> Today we are looking at why longform readers are turning their essays into spoken editions.",
  },
  {
    id: "line-2",
    speaker: "B",
    text: "It's been fascinating to watch, |yeah| especially for writers who used to spend an entire weekend booking studio time.",
  },
  {
    id: "line-3",
    speaker: "A",
    text: "Right, and the difference now is pacing. When a voice actually pauses at a paragraph break instead of rushing straight through, you forget you're listening to a generated file.",
  },
  {
    id: "line-4",
    speaker: "B",
    text: "|mhm| Exactly. You can edit a sentence in the document, re-render the audio in seconds, and ship the WAV straight to your feed.",
  },
];

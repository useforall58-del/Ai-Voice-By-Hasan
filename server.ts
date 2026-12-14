import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_VOICES = new Set(["Puck", "Charon", "Kore", "Fenrir", "Zephyr"]);
const MAX_CHUNK_CHARS = 1800;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function splitTextIntoChunks(text: string, maxChars = MAX_CHUNK_CHARS): string[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";

  const pushCurrent = () => {
    if (current.trim()) {
      chunks.push(current.trim());
      current = "";
    }
  };

  for (const para of paragraphs) {
    if (para.length <= maxChars) {
      if (current && current.length + 2 + para.length > maxChars) {
        pushCurrent();
      }
      current = current ? `${current}\n\n${para}` : para;
      continue;
    }

    // Split long paragraph by sentences
    pushCurrent();
    const sentences = para.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [para];
    for (const sentence of sentences) {
      const s = sentence.trim();
      if (!s) continue;
      if (s.length > maxChars) {
        // Hard wrap very long run-on sentence at word boundaries
        const words = s.split(/\s+/);
        for (const word of words) {
          if (current && current.length + 1 + word.length > maxChars) {
            pushCurrent();
          }
          current = current ? `${current} ${word}` : word;
        }
      } else {
        if (current && current.length + 1 + s.length > maxChars) {
          pushCurrent();
        }
        current = current ? `${current} ${s}` : s;
      }
    }
    pushCurrent();
  }

  pushCurrent();
  return chunks;
}

interface ParsedWav {
  pcm: Buffer;
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  durationSeconds: number;
}

function parseWavBuffer(buffer: Buffer): ParsedWav {
  if (buffer.length < 44 || buffer.toString("ascii", 0, 4) !== "RIFF") {
    // Fallback assume 24kHz mono 16-bit PCM
    const sampleRate = 24000;
    const channels = 1;
    const bitsPerSample = 16;
    const durationSeconds = buffer.length / (sampleRate * channels * (bitsPerSample / 8));
    return { pcm: buffer, sampleRate, channels, bitsPerSample, durationSeconds };
  }

  let sampleRate = 24000;
  let channels = 1;
  let bitsPerSample = 16;
  let dataOffset = 44;
  let dataSize = Math.max(0, buffer.length - 44);

  let offset = 12;
  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.toString("ascii", offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    if (chunkId === "fmt " && offset + 24 <= buffer.length) {
      channels = buffer.readUInt16LE(offset + 10);
      sampleRate = buffer.readUInt32LE(offset + 12);
      bitsPerSample = buffer.readUInt16LE(offset + 22);
    } else if (chunkId === "data") {
      dataOffset = offset + 8;
      dataSize = Math.min(chunkSize, buffer.length - dataOffset);
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  const pcm = buffer.subarray(dataOffset, dataOffset + dataSize);
  const bytesPerSecond = sampleRate * channels * (bitsPerSample / 8);
  const durationSeconds = bytesPerSecond > 0 ? pcm.length / bytesPerSecond : 0;

  return { pcm, sampleRate, channels, bitsPerSample, durationSeconds };
}

function concatenateWavBuffers(buffers: Buffer[]): { wav: Buffer; durationSeconds: number } {
  if (buffers.length === 0) {
    throw new Error("No audio buffers returned from synthesis.");
  }

  if (buffers.length === 1) {
    const parsed = parseWavBuffer(buffers[0]);
    return { wav: buffers[0], durationSeconds: parsed.durationSeconds };
  }

  const parsedList = buffers.map(parseWavBuffer);
  const { sampleRate, channels, bitsPerSample } = parsedList[0];
  const bytesPerSample = channels * (bitsPerSample / 8);
  // Insert a 220ms pause between document chunks for natural paragraph cadence
  const pauseBytes = Math.floor(sampleRate * 0.22) * bytesPerSample;
  const pauseBuffer = Buffer.alloc(pauseBytes, 0);

  const parts: Buffer[] = [];
  parsedList.forEach((item, idx) => {
    parts.push(item.pcm);
    if (idx < parsedList.length - 1) {
      parts.push(pauseBuffer);
    }
  });

  const combinedPcm = Buffer.concat(parts);
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * bytesPerSample;

  header.write("RIFF", 0, 4, "ascii");
  header.writeUInt32LE(36 + combinedPcm.length, 4);
  header.write("WAVE", 8, 4, "ascii");
  header.write("fmt ", 12, 4, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(bytesPerSample, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, 4, "ascii");
  header.writeUInt32LE(combinedPcm.length, 40);

  const wav = Buffer.concat([header, combinedPcm]);
  const durationSeconds = byteRate > 0 ? combinedPcm.length / byteRate : 0;

  return { wav, durationSeconds };
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw err;
      }
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
      }
    }
  }
  throw lastError;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; message?: string };
  const status = typeof e?.status === "number" ? e.status : 500;
  const raw = e?.message || "Unexpected error during speech synthesis.";

  if (status === 403 || raw.includes("PERMISSION_DENIED") || raw.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message: "API key permission error. Please verify your Gemini API key in Settings > Secrets.",
    };
  }
  if (status === 429 || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Rate limit reached. Please wait a moment and try again.",
    };
  }
  return { status, message: raw };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "10mb" }));

  app.post("/api/tts/preview", async (req, res) => {
    try {
      const { voice = "Kore", style = "Warm, clear editorial narrator" } = req.body ?? {};
      const safeVoice = ALLOWED_VOICES.has(voice) ? voice : "Kore";

      const sampleTexts: Record<string, string> = {
        Kore: "Good morning. Every document carries a rhythm of its own, and the right voice brings it effortlessly to life.",
        Puck: "Hey there! Ready to turn your notes, articles, or scripts into crisp, natural-sounding audio?",
        Charon: "Across centuries of written archives, spoken narration has remained the clearest bridge between ideas and listeners.",
        Fenrir: "Precision matters. When technical documentation is read aloud clearly, complex systems become far easier to follow.",
        Zephyr: "Take a slow breath and settle in. Here is a calm, measured reading designed for effortless listening.",
      };

      const ai = getAiClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-3.8-flash-lite-tts",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: sampleTexts[safeVoice] || sampleTexts.Kore,
                  speechMetadata: {
                    style: String(style || "Natural, clear studio narration").slice(0, 200),
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: safeVoice },
              },
            },
          },
        })
      );

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: "No audio data returned for voice preview." });
        return;
      }

      const wavBuffer = Buffer.from(base64Audio, "base64");
      const parsed = parseWavBuffer(wavBuffer);

      res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
        durationSeconds: parsed.durationSeconds,
        byteSize: wavBuffer.length,
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/tts/generate", async (req, res) => {
    try {
      const { mode = "single", text, voice = "Kore", style = "", speakerA, speakerB, dialogueLines } = req.body ?? {};
      const ai = getAiClient();

      if (mode === "dialogue") {
        if (!Array.isArray(dialogueLines) || dialogueLines.length === 0) {
          res.status(400).json({ error: "Provide at least one dialogue line to synthesize." });
          return;
        }

        const spAName = String(speakerA?.name || "Alex").trim() || "Alex";
        const spBName = String(speakerB?.name || "Sam").trim() || "Sam";
        const spAVoice = ALLOWED_VOICES.has(speakerA?.voice) ? speakerA.voice : "Puck";
        const spBVoice = ALLOWED_VOICES.has(speakerB?.voice) ? speakerB.voice : "Kore";
        const spAStyle = String(speakerA?.style || "Engaging, conversational host").trim();
        const spBStyle = String(speakerB?.style || "Thoughtful, articulate co-host").trim();

        const validLines = dialogueLines
          .map((line: { speaker?: string; text?: string }) => ({
            speaker: line.speaker === "B" ? spBName : spAName,
            style: line.speaker === "B" ? spBStyle : spAStyle,
            text: String(line.text || "").trim(),
          }))
          .filter((l: { text: string }) => l.text.length > 0);

        if (validLines.length === 0) {
          res.status(400).json({ error: "Dialogue lines cannot be empty." });
          return;
        }

        // Batch dialogue turns into groups up to ~2000 chars so long scripts work seamlessly
        const turnBatches: Array<typeof validLines> = [];
        let currentBatch: typeof validLines = [];
        let currentChars = 0;

        for (const line of validLines) {
          if (currentBatch.length > 0 && currentChars + line.text.length > 2000) {
            turnBatches.push(currentBatch);
            currentBatch = [];
            currentChars = 0;
          }
          currentBatch.push(line);
          currentChars += line.text.length;
        }
        if (currentBatch.length > 0) {
          turnBatches.push(currentBatch);
        }

        const wavBuffers: Buffer[] = [];
        for (const batch of turnBatches) {
          const parts = batch.map((line: { speaker: string; style: string; text: string }) => ({
            text: `${line.speaker}: ${line.text}`,
            speechMetadata: {
              speaker: line.speaker,
              style: line.style,
            },
          }));

          const response = await withRetry(() =>
            ai.models.generateContent({
              model: "gemini-3.8-flash-tts",
              contents: [{ role: "user", parts }],
              config: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  multiSpeakerVoiceConfig: {
                    speakerVoiceConfigs: [
                      {
                        speaker: spAName,
                        voiceConfig: {
                          prebuiltVoiceConfig: { voiceName: spAVoice },
                        },
                      },
                      {
                        speaker: spBName,
                        voiceConfig: {
                          prebuiltVoiceConfig: { voiceName: spBVoice },
                        },
                      },
                    ],
                  },
                },
              },
            })
          );

          const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (!base64Audio) {
            throw new Error("Audio generation returned an empty response.");
          }
          wavBuffers.push(Buffer.from(base64Audio, "base64"));
        }

        const { wav, durationSeconds } = concatenateWavBuffers(wavBuffers);
        res.json({
          audioBase64: wav.toString("base64"),
          mimeType: "audio/wav",
          durationSeconds,
          chunkCount: wavBuffers.length,
          byteSize: wav.length,
        });
        return;
      }

      // Single-speaker document narration using gemini-3.8-flash-lite-tts
      const cleanText = String(text || "").trim();
      if (!cleanText) {
        res.status(400).json({ error: "Document text is required." });
        return;
      }
      if (cleanText.length > 25000) {
        res.status(400).json({ error: "Document exceeds the 25,000 character limit per render." });
        return;
      }

      const safeVoice = ALLOWED_VOICES.has(voice) ? voice : "Kore";
      const safeStyle = String(style || "Natural, clear studio narration").trim().slice(0, 240);
      const chunks = splitTextIntoChunks(cleanText, MAX_CHUNK_CHARS);

      const wavBuffers: Buffer[] = [];
      for (const chunk of chunks) {
        const response = await withRetry(() =>
          ai.models.generateContent({
            model: "gemini-3.8-flash-lite-tts",
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: chunk,
                    speechMetadata: {
                      style: safeStyle,
                    },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: safeVoice },
                },
              },
            },
          })
        );

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
          throw new Error("Audio generation returned an empty response.");
        }
        wavBuffers.push(Buffer.from(base64Audio, "base64"));
      }

      const { wav, durationSeconds } = concatenateWavBuffers(wavBuffers);
      res.json({
        audioBase64: wav.toString("base64"),
        mimeType: "audio/wav",
        durationSeconds,
        chunkCount: wavBuffers.length,
        byteSize: wav.length,
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Cadence server listening on http://localhost:${PORT}`);
  });
}

startServer();

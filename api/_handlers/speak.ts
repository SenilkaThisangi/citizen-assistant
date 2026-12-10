import type { VercelRequest, VercelResponse } from "@vercel/node";
import { callGeminiWithRetry, getGemini, MODELS } from "../_lib/gemini.js";

const LANG_LABEL: Record<string, string> = {
  en: "English",
  si: "Sinhala",
  ta: "Tamil"
};

// Wraps raw 16-bit PCM (24kHz mono) from Gemini TTS into a playable WAV buffer
function pcmToWavBase64(pcmBase64: string, sampleRate = 24000): string {
  const pcm = Buffer.from(pcmBase64, "base64");
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * 2;

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]).toString("base64");
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { text, lang = "en" } = (req.body ?? {}) as {
    text?: string;
    lang?: string;
  };

  const trimmed = text?.trim();
  if (!trimmed) {
    return res.status(400).json({ error: "Text is required" });
  }

  try {
    const ai = getGemini();
    const langName = LANG_LABEL[lang] ?? "English";

    const response = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: MODELS.tts,
        contents: `Read the following ${langName} text clearly and slowly for a citizen:\n${trimmed.slice(0, 600)}`,
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: "Kore" }
            }
          }
        }
      })
    );

    const part = response.candidates?.[0]?.content?.parts?.[0];
    const inline = part && "inlineData" in part ? part.inlineData : undefined;

    if (!inline?.data) {
      return res.status(200).json({ fallback: true });
    }

    const mimeType = inline.mimeType ?? "audio/L16;rate=24000";
    if (mimeType.includes("L16") || mimeType.includes("pcm")) {
      return res.status(200).json({
        fallback: false,
        audioBase64: pcmToWavBase64(inline.data),
        mimeType: "audio/wav"
      });
    }

    return res.status(200).json({
      fallback: false,
      audioBase64: inline.data,
      mimeType
    });
  } catch {
    // Gracefully signal client to use browser speechSynthesis fallback
    return res.status(200).json({ fallback: true });
  }
}

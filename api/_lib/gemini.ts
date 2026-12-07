import { GoogleGenAI } from "@google/genai";

export const MODELS = {
  flash: process.env.GEMINI_FLASH_MODEL || "gemini-3.5-flash-lite",
  pro: process.env.GEMINI_PRO_MODEL || "gemini-3.5-flash-lite",
  tts: process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts"
} as const;

let client: GoogleGenAI | null = null;

export function getGemini(): GoogleGenAI {
  if (client) return client;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set in environment variables.");
  }
  client = new GoogleGenAI({ apiKey });
  return client;
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("503") || msg.includes("UNAVAILABLE") || msg.includes("overloaded");
}

export async function callGeminiWithRetry<T>(
  fn: () => Promise<T>,
  retries = 2
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < retries && isRetryableError(err)) {
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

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

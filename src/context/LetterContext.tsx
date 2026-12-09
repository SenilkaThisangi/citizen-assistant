import { createContext, useContext, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import type { CompressedImage } from "@/lib/imageCompress";

export interface LetterAnalysis {
  plainSummary: string;
  senderAuthority: string;
  deadlineDate?: string;
  urgency: "high" | "medium" | "low";
  actionItems: string[];
  matchedServiceId?: string;
}

interface LetterContextValue {
  preview: string | null;
  analyzing: boolean;
  result: LetterAnalysis | null;
  error: string | null;
  analyzeLetter: (img: CompressedImage) => Promise<void>;
  clearLetter: () => void;
}

const LetterContext = createContext<LetterContextValue | null>(null);

export function LetterProvider({ children }: { children: ReactNode }) {
  const { getIdToken } = useAuth();
  const { lang } = useLang();

  const [preview, setPreview] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<LetterAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function analyzeLetter(img: CompressedImage) {
    setPreview(img.dataUrl);
    setAnalyzing(true);
    setError(null);
    setResult(null);

    try {
      const token = await getIdToken();
      const res = await fetch("/api/analyze-letter", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          imageBase64: img.base64,
          mimeType: img.mimeType,
          lang
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Letter analysis failed");
      setResult(data.result as LetterAnalysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read letter");
    } finally {
      setAnalyzing(false);
    }
  }

  function clearLetter() {
    setPreview(null);
    setResult(null);
    setError(null);
  }

  return (
    <LetterContext.Provider
      value={{ preview, analyzing, result, error, analyzeLetter, clearLetter }}
    >
      {children}
    </LetterContext.Provider>
  );
}

export function useLetter() {
  const ctx = useContext(LetterContext);
  if (!ctx) throw new Error("useLetter must be used inside LetterProvider");
  return ctx;
}

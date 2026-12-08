import { useRef, useState } from "react";
import { Loader2, Square, Volume2 } from "lucide-react";
import { useLang } from "@/context/LangContext";
import { cn } from "@/lib/utils";
import type { AppLanguage } from "@shared/schemas";

interface ListenButtonProps {
  text: string;
  label?: string;
  variant?: "light" | "dark";
  className?: string;
}

const SPEECH_LOCALE: Record<AppLanguage, string> = {
  en: "en-US",
  si: "si-LK",
  ta: "ta-IN"
};

export function ListenButton({
  text,
  label = "Listen",
  variant = "light",
  className
}: ListenButtonProps) {
  const { lang } = useLang();
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  function stopPlayback() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setState("idle");
  }

  function speakWithBrowser(content: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setState("idle");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(content);
    utter.lang = SPEECH_LOCALE[lang];
    utter.rate = 0.92;
    utter.onend = () => setState("idle");
    utter.onerror = () => setState("idle");
    setState("playing");
    window.speechSynthesis.speak(utter);
  }

  async function handleClick() {
    if (state === "playing") {
      stopPlayback();
      return;
    }
    if (!text.trim()) return;

    setState("loading");
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, lang })
      });
      const data = (await res.json()) as {
        fallback?: boolean;
        audioBase64?: string;
        mimeType?: string;
      };

      if (!res.ok || data.fallback || !data.audioBase64) {
        speakWithBrowser(text);
        return;
      }

      const audio = new Audio(
        `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`
      );
      audioRef.current = audio;
      audio.onended = () => {
        audioRef.current = null;
        setState("idle");
      };
      audio.onerror = () => {
        audioRef.current = null;
        speakWithBrowser(text);
      };
      setState("playing");
      await audio.play();
    } catch {
      speakWithBrowser(text);
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={state === "loading"}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60",
        variant === "dark"
          ? "border-white/35 bg-white/15 text-white hover:bg-white/25"
          : "border-primary/25 bg-primary/5 text-primary hover:bg-primary/10",
        className
      )}
    >
      {state === "loading" ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : state === "playing" ? (
        <Square className="h-3.5 w-3.5 fill-current" />
      ) : (
        <Volume2 className="h-3.5 w-3.5" />
      )}
      <span>{state === "playing" ? "Stop" : label}</span>
    </button>
  );
}

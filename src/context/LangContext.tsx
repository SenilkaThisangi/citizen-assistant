import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { AppLanguage } from "@shared/schemas";

interface LangContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
}

const LangContext = createContext<LangContextValue | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  const [lang, setLangState] = useState<AppLanguage>(() => {
    const stored = window.localStorage.getItem("app_lang");
    return stored === "si" || stored === "ta" ? stored : "en";
  });

  useEffect(() => {
    i18n.changeLanguage(lang);
    document.documentElement.lang = lang;
    window.localStorage.setItem("app_lang", lang);
  }, [lang, i18n]);

  return (
    <LangContext.Provider value={{ lang, setLang: setLangState }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error("useLang must be used inside LangProvider");
  return ctx;
}

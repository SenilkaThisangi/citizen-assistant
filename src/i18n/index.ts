import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { BRAND } from "@shared/brand";
import en from "./en.json";
import si from "./si.json";
import ta from "./ta.json";

const savedLang =
  typeof window !== "undefined" ? window.localStorage.getItem("app_lang") : null;

if (typeof document !== "undefined") {
  document.title = BRAND.pageTitle;
}

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: { ...en, appName: BRAND.name } },
    si: { translation: { ...si, appName: BRAND.name } },
    ta: { translation: { ...ta, appName: BRAND.name } }
  },
  lng: savedLang === "si" || savedLang === "ta" ? savedLang : "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false }
});

export default i18n;

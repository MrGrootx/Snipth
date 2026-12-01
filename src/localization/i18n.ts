import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { en } from "./locales/en";

// The app ships in English only for now. All UI text still goes through
// i18next, so adding a language is a matter of adding a locale file here.
i18n.use(initReactI18next).init({
  fallbackLng: "en",
  interpolation: { escapeValue: false },
  lng: "en",
  resources: {
    en: { translation: en },
  },
});

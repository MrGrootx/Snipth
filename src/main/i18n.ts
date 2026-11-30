import i18next from "i18next";
import { en } from "@/localization/locales/en";


const i18n = i18next.createInstance();
i18n.init({
  fallbackLng: "en",
  initAsync: false,
  interpolation: { escapeValue: false },
  lng: "en",
  resources: { en: { translation: en } },
});

export const t = i18n.t.bind(i18n);

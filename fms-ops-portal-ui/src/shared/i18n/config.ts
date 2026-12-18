import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import es from './locales/es.json';
import en from './locales/en.json';
import ko from './locales/ko.json';

export type AppLang = 'ES' | 'KO' | 'EN';

const STORAGE_KEY = 'fms_lang';

const LANG_TO_I18N: Record<AppLang, string> = {
  ES: 'es',
  EN: 'en',
  KO: 'ko',
};

export function getSavedLang(): AppLang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'ES' || saved === 'EN' || saved === 'KO') {
      return saved;
    }
  } catch {
    // ignore storage errors in tests/private mode
  }
  return 'ES';
}

export function applyAppLang(lang: AppLang) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore
  }
  i18n.changeLanguage(LANG_TO_I18N[lang]);
}

const initialLang = getSavedLang();

i18n.use(initReactI18next).init({
  resources: {
    es: { translation: es },
    en: { translation: en },
    ko: { translation: ko },
  },
  lng: LANG_TO_I18N[initialLang],
  fallbackLng: 'es',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;

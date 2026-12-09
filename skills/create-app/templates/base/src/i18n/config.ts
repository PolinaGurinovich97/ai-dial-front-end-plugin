import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './en.json';

export const i18n = createInstance();

export const getTextDirection = (locale: string): 'ltr' | 'rtl' =>
  /^(ar|he|fa|ur)(?:[-_]|$)/i.test(locale) ? 'rtl' : 'ltr';

export const applyDocumentLanguage = (locale: string): void => {
  document.documentElement.lang = locale;
  document.documentElement.dir = getTextDirection(locale);
};

const synchronizeDocumentLanguage = (): void => {
  applyDocumentLanguage(i18n.resolvedLanguage ?? 'en');
};

i18n.on('languageChanged', synchronizeDocumentLanguage);

export const initializeI18n = async (): Promise<void> => {
  if (!i18n.isInitialized) {
    await i18n.use(initReactI18next).init({
      resources: { en: { translation: en } },
      lng: 'en',
      fallbackLng: 'en',
      supportedLngs: ['en'],
      interpolation: { escapeValue: false },
    });
  }

  synchronizeDocumentLanguage();
};

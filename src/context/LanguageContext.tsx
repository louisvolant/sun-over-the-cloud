// src/context/LanguageContext.tsx
'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
  useCallback,
  useMemo,
} from 'react';
import enTranslations from '@/locales/en.json';
import frTranslations from '@/locales/fr.json';
import esTranslations from '@/locales/es.json';
import {
  DEFAULT_LANGUAGE,
  SupportedLanguage,
  isSupportedLanguage,
} from '@/lib/constants';
import {
  getStoredLanguagePreference,
  saveStoredLanguagePreference,
} from '@/lib/localWeatherDb';
import { updateAccountLanguage } from '@/lib/account_api';
import { useAuth } from '@/context/AuthContext';

type Language = SupportedLanguage;

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, replacements?: Record<string, string | number>) => string;
  tWeather: (description: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const translationsMap: Record<Language, Record<string, string>> = {
  en: enTranslations,
  fr: frTranslations,
  es: esTranslations,
};

const defaultLocaleCodes: Record<Language, string> = {
  en: 'en-US',
  fr: 'fr-FR',
  es: 'es-ES',
};

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(DEFAULT_LANGUAGE);
  const [isLocalLoaded, setIsLocalLoaded] = useState(false);
  const hasExplicitChoiceRef = useRef<boolean>(false);
  const { isAuthenticated, isSyncing, preferredLanguage } = useAuth();

  useEffect(() => {
    let cancelled = false;

    const loadLocalLanguage = async () => {
      let localStorageLang: Language | null = null;
      try {
        const raw = localStorage.getItem('language');
        if (isSupportedLanguage(raw)) {
          localStorageLang = raw;
          hasExplicitChoiceRef.current = true;
          setLanguageState(raw);
        }
      } catch {
        // Ignore localStorage access errors.
      }

      const idbPref = await getStoredLanguagePreference();
      if (cancelled) return;

      if (idbPref) {
        hasExplicitChoiceRef.current = idbPref.isExplicit;
        if (idbPref.isExplicit || !localStorageLang) {
          setLanguageState(idbPref.language);
          try {
            if (idbPref.isExplicit) {
              localStorage.setItem('language', idbPref.language);
            }
          } catch {
            // Ignore localStorage access errors.
          }
        }
      } else if (localStorageLang) {
        // Migrate legacy localStorage preference into IndexedDB.
        saveStoredLanguagePreference(localStorageLang, true).catch(() => {});
      }

      setIsLocalLoaded(true);
    };

    loadLocalLanguage();
    return () => {
      cancelled = true;
    };
  }, []);

  // Synchronize with the authenticated account's preset:
  // - If the browser only had the untouched default language, overwrite it with
  //   the account's preferred_language.
  // - If the user explicitly picked a local language and the account has no preset
  //   yet (null), persist the local choice to the account.
  useEffect(() => {
    if (!isLocalLoaded || !isAuthenticated || isSyncing) return;

    if (preferredLanguage && isSupportedLanguage(preferredLanguage)) {
      if (!hasExplicitChoiceRef.current) {
        hasExplicitChoiceRef.current = true;
        setLanguageState(preferredLanguage);
        try {
          localStorage.setItem('language', preferredLanguage);
        } catch {
          // Ignore localStorage errors.
        }
        saveStoredLanguagePreference(preferredLanguage, true).catch(() => {});
      }
    } else if (preferredLanguage === null && hasExplicitChoiceRef.current) {
      updateAccountLanguage(language).catch((err) => {
        console.warn('Failed to backfill preferred language to account:', err);
      });
    }
  }, [isLocalLoaded, isAuthenticated, isSyncing, preferredLanguage, language]);

  const setLanguage = useCallback(
    (lang: Language) => {
      setLanguageState(lang);
      hasExplicitChoiceRef.current = true;
      try {
        localStorage.setItem('language', lang);
      } catch (e) {
        console.warn('Failed to save language to localStorage:', e);
      }
      saveStoredLanguagePreference(lang, true).catch((e) => {
        console.warn('Failed to save language to IndexedDB:', e);
      });
      if (isAuthenticated) {
        updateAccountLanguage(lang).catch((e) => {
          console.warn('Failed to save language to account:', e);
        });
      }
    },
    [isAuthenticated]
  );

  const currentTranslations = useMemo(() => {
    return translationsMap[language] || translationsMap.en;
  }, [language]);

  const t = useCallback((key: string, replacements?: Record<string, string | number>): string => {
    let translatedText = currentTranslations[key] || translationsMap.en[key] || key;

    if (key === 'locale_code' && (!translatedText || translatedText === 'locale_code')) {
      translatedText = defaultLocaleCodes[language] || 'en-US';
    }

    if (replacements) {
      for (const placeholder in replacements) {
        if (Object.prototype.hasOwnProperty.call(replacements, placeholder)) {
          translatedText = translatedText.replace(`{${placeholder}}`, String(replacements[placeholder]));
        }
      }
    }
    return translatedText;
  }, [currentTranslations, language]);

  const tWeather = useCallback((description: string): string => {
    const key = `weather_${description.toLowerCase().replace(/ /g, '_')}`;
    const translatedValue = t(key);

    if (translatedValue === key) {
      return description;
    } else {
      return translatedValue;
    }
  }, [t]);

  const contextValue = useMemo(() => ({
    language,
    setLanguage,
    t,
    tWeather,
  }), [language, setLanguage, t, tWeather]);

  return (
    <LanguageContext.Provider value={contextValue}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { detectLocale, readLocaleEnv, storeLocale, type Lang, type Locale } from './locale'
import { translate, type MessageKey } from './messages'

type I18nValue = {
  locale: Locale
  t: (key: MessageKey, params?: Record<string, string | number>) => string
  setLang: (lang: Lang) => void
  setRegion: (region: string) => void
}

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(() => detectLocale(readLocaleEnv()))

  const update = useCallback((next: Locale) => {
    setLocale(next)
    storeLocale(next) // ручной выбор с этого момента побеждает автоопределение
  }, [])

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      t: (key, params) => translate(locale.lang, key, params),
      setLang: (lang) => update({ ...locale, lang }),
      setRegion: (region) => update({ ...locale, region }),
    }),
    [locale, update],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n вызван вне I18nProvider')
  return ctx
}

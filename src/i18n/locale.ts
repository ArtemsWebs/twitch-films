import type { CountryCode } from '@/domain/film/types'
import { FALLBACK_REGION, TZ_COUNTRY } from './tz-country'

export type Lang = 'ru' | 'en'
export type Locale = { lang: Lang; region: CountryCode }
export type StoredLocale = Partial<Locale> | null

const SUPPORTED: readonly Lang[] = ['ru', 'en']
export const LOCALE_STORAGE_KEY = 'twitchfilms.locale'

export function resolveRegion(timeZone: string): CountryCode {
  return TZ_COUNTRY[timeZone] ?? FALLBACK_REGION
}

export function resolveLang(languages: readonly string[]): Lang {
  for (const tag of languages) {
    const base = tag.split('-')[0]?.toLowerCase()
    const hit = SUPPORTED.find((l) => l === base)
    if (hit) return hit
  }
  return 'en'
}

export type LocaleEnv = {
  timeZone: string
  languages: readonly string[]
  stored: StoredLocale
}

/** Зависимости передаются явно — так функция тестируется без моков глобалей. */
export function detectLocale(env: LocaleEnv): Locale {
  return {
    lang: env.stored?.lang ?? resolveLang(env.languages),
    region: env.stored?.region ?? resolveRegion(env.timeZone),
  }
}

/** Единственное место, которое читает браузерные глобали. */
export function readLocaleEnv(): LocaleEnv {
  let stored: StoredLocale = null
  try {
    const raw = localStorage.getItem(LOCALE_STORAGE_KEY)
    if (raw) stored = JSON.parse(raw) as StoredLocale
  } catch {
    stored = null // повреждённый localStorage не должен ронять приложение
  }
  return {
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    languages: navigator.languages ?? [navigator.language],
    stored,
  }
}

export function storeLocale(locale: Locale): void {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, JSON.stringify(locale))
  } catch {
    // приватный режим — просто не сохраняем
  }
}

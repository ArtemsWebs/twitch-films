import type { Lang } from '@/i18n/locale'

export function formatRuntime(minutes: number | undefined, lang: Lang): string {
  if (minutes === undefined) return '—'
  return lang === 'ru' ? `${minutes} мин` : `${minutes} min`
}

/** posterUrl приходит из Cinemeta уже абсолютным URL (не path на чужом CDN,
 *  см. work order) — здесь только нормализуем отсутствие постера в null по
 *  единому правилу, чтобы вызывающий код всегда мог отличить «нет постера»
 *  от «есть постер», не повторяя проверку `?? undefined` в каждом месте. */
export function posterSrc(url: string | undefined): string | null {
  return url ?? null
}

import { fetchJson, mapInBatches } from '../http'

const BASE = 'https://v3-cinemeta.strem.io/meta/movie'

export type CinemetaMetaResponse = {
  imdb_id?: string
  name?: string
  description?: string | null
  poster?: string
  genre?: string[] | null
  runtime?: string | null
  imdbRating?: string | null
  director?: string[] | null
  cast?: string[] | null
}

export type CinemetaResponse = { meta?: CinemetaMetaResponse }

export type CinemetaMovie = {
  imdbId: string
  name?: string
  description?: string
  posterUrl?: string // абсолютный URL, не относительный path
  genres: string[] // слаги: lowercase, пробелы → дефисы
  runtimeMin?: number
  imdbRating?: number
  directors: string[]
  cast: string[]
}

/** Жанры нормализуются в стабильные слаги: домен и фильтры работают с ними,
 *  а человекочитаемые названия приходят из i18n. */
function slugifyGenre(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '-')
}

/** Проверено на живых данных (запись `tt0013442` и ещё десяток фильмов,
 *  включая длинные — «Крёстный отец» 175 мин): формат всегда "<число> min".
 *  Формата вида "1 h 29 min" не встретилось. Поле бывает `null` или отсутствует
 *  (немой фильм 1894 года, например) — тогда результат undefined, а не NaN. */
export function parseCinemetaRuntime(runtime?: string | null): number | undefined {
  if (!runtime) return undefined
  const match = /^(\d+)\s*min$/i.exec(runtime.trim())
  if (!match) return undefined
  const minutes = Number(match[1])
  return Number.isFinite(minutes) && minutes > 0 ? minutes : undefined
}

/** imdbRating — строка вида "7.8", а не число. На живых данных встречается и
 *  пустая строка `""` (фильм без рейтинга) — Number('') === 0, поэтому ноль
 *  и пустую строку явно превращаем в undefined: фильм без рейтинга не должен
 *  сортироваться как худший. */
export function parseCinemetaRating(rating?: string | null): number | undefined {
  if (!rating) return undefined
  const n = Number(rating)
  return Number.isFinite(n) && n > 0 ? n : undefined
}

export function parseCinemetaMeta(imdbId: string, raw: CinemetaMetaResponse): CinemetaMovie {
  return {
    imdbId,
    name: raw.name || undefined,
    description: raw.description || undefined,
    posterUrl: raw.poster || undefined,
    // genre бывает null (не только отсутствует) — на живых данных встречалось
    // у фильмов с бедными метаданными.
    genres: (raw.genre ?? []).map(slugifyGenre),
    runtimeMin: parseCinemetaRuntime(raw.runtime),
    imdbRating: parseCinemetaRating(raw.imdbRating),
    directors: raw.director ?? [],
    cast: raw.cast ?? [],
  }
}

export async function loadCinemetaMovies(
  imdbIds: string[],
): Promise<Map<string, CinemetaMovie>> {
  const results = await mapInBatches(imdbIds, 8, 300, async (id) => {
    try {
      const res = await fetchJson<CinemetaResponse>(`${BASE}/${id}.json`)
      if (!res.meta) return null
      return parseCinemetaMeta(id, res.meta)
    } catch (err) {
      console.warn(`[cinemeta] ${id}: ${(err as Error).message}`)
      return null
    }
  })

  const map = new Map<string, CinemetaMovie>()
  for (const m of results) if (m) map.set(m.imdbId, m)
  console.log(`[cinemeta] получено ${map.size} из ${imdbIds.length}`)
  return map
}

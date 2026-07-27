import { fetchJson, mapInBatches } from '../http'

const BASE = 'https://api.themoviedb.org/3'

export type TmdbMovieResponse = {
  id: number
  title?: string
  original_title?: string
  overview?: string
  poster_path?: string | null
  runtime?: number | null
  vote_average?: number
  vote_count?: number
  popularity?: number
  adult?: boolean
  original_language?: string
  genres?: { id: number; name: string }[]
}

export type TmdbMovie = {
  tmdbId: number
  title?: string
  originalTitle?: string
  overview?: string
  posterPath?: string
  runtimeMin?: number
  originalLanguage?: string
  genres: string[]
  adult: boolean
  ratings: { tmdb?: number; votes?: number; popularity?: number }
}

/** Жанры нормализуются в стабильные слаги: домен и фильтры работают с ними,
 *  а человекочитаемые названия приходят из i18n. */
function slugifyGenre(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '-')
}

export function parseTmdbMovie(raw: TmdbMovieResponse): TmdbMovie {
  const votes = raw.vote_count ?? 0
  return {
    tmdbId: raw.id,
    title: raw.title,
    originalTitle: raw.original_title,
    overview: raw.overview || undefined,
    posterPath: raw.poster_path ?? undefined,
    runtimeMin: raw.runtime ? raw.runtime : undefined,
    originalLanguage: raw.original_language,
    genres: (raw.genres ?? []).map((g) => slugifyGenre(g.name)),
    adult: raw.adult ?? false,
    ratings: {
      tmdb: votes > 0 ? raw.vote_average : undefined,
      votes: votes > 0 ? votes : undefined,
      popularity: raw.popularity,
    },
  }
}

/** Ключ опционален: без него ingest пропускает шаг TMDB целиком (см. build-catalog.ts),
 *  но не падает — приложение обязано работать на закоммиченных шардах без секретов. */
export function readApiKey(): string | undefined {
  return process.env.TMDB_API_KEY
}

/** Оба языка запрашиваются отдельно: TMDB отдаёт локализованные поля по одному языку за раз. */
export async function loadTmdbMovies(
  ids: number[],
  lang: 'en-US' | 'ru-RU',
): Promise<Map<number, TmdbMovie>> {
  const key = readApiKey()
  const results = await mapInBatches(ids, 16, 250, async (id) => {
    try {
      const raw = await fetchJson<TmdbMovieResponse>(
        `${BASE}/movie/${id}?api_key=${key}&language=${lang}`,
      )
      return parseTmdbMovie(raw)
    } catch (err) {
      console.warn(`[tmdb:${lang}] ${id}: ${(err as Error).message}`)
      return null
    }
  })

  const map = new Map<number, TmdbMovie>()
  for (const m of results) if (m) map.set(m.tmdbId, m)
  console.log(`[tmdb:${lang}] получено ${map.size} из ${ids.length}`)
  return map
}

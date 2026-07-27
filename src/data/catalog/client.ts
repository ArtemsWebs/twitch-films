import type { CatalogIndex, FilmFacts } from '@/domain/film/types'
import type { Verdict } from '@/domain/verdict/types'

export type { CatalogIndex }

export type FilmDetail = FilmFacts & { verdict: Verdict }

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} для ${url}`)
  return (await res.json()) as T
}

export function fetchCatalogIndex(): Promise<CatalogIndex> {
  return getJson<CatalogIndex>(`${import.meta.env.BASE_URL}data/index.json`)
}

export function fetchFilm(id: string): Promise<FilmDetail> {
  return getJson<FilmDetail>(`${import.meta.env.BASE_URL}data/films/${id}.json`)
}

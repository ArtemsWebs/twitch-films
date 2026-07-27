import type { CatalogEntry } from '../film/types'
import type { FilterState, SortDir, SortKey } from './types'

function matchesQuery(e: CatalogEntry, q: string): boolean {
  const needle = q.trim().toLowerCase()
  if (!needle) return true
  const haystack = [e.title.en, e.title.ru, e.directorName]
    .filter((s): s is string => Boolean(s))
    .join(' ')
    .toLowerCase()
  return haystack.includes(needle)
}

export function applyFilters(entries: CatalogEntry[], f: FilterState): CatalogEntry[] {
  return entries.filter((e) => {
    if (f.tiers.length > 0 && !f.tiers.includes(e.tier)) return false
    if (f.sound === 'silent' && !e.isSilent) return false
    if (f.sound === 'sound' && e.isSilent) return false
    if (f.audioLicenseKnownOnly && !e.audioLicenseKnown) return false

    // Фильтр по длительности задан, а длительности нет — отбрасываем:
    // не притворяемся, что фильм подходит под критерий, который не проверили.
    const hasRuntimeFilter = f.runtimeMin !== undefined || f.runtimeMax !== undefined
    if (hasRuntimeFilter) {
      if (e.runtimeMin === undefined) return false
      if (f.runtimeMin !== undefined && e.runtimeMin < f.runtimeMin) return false
      if (f.runtimeMax !== undefined && e.runtimeMin > f.runtimeMax) return false
    }

    if (f.genres.length > 0 && !f.genres.some((g) => e.genres.includes(g))) return false
    if (f.yearFrom !== undefined && e.year < f.yearFrom) return false
    if (f.yearTo !== undefined && e.year > f.yearTo) return false
    if (f.sourceKinds.length > 0 && !f.sourceKinds.some((k) => e.sourceKinds.includes(k))) {
      return false
    }
    return matchesQuery(e, f.query)
  })
}

function valueOf(e: CatalogEntry, key: SortKey): number | undefined {
  switch (key) {
    case 'rating':
      return e.rating
    case 'year':
      return e.year
    case 'runtime':
      return e.runtimeMin
    case 'popularity':
      return e.popularity
  }
}

export function sortEntries(
  entries: CatalogEntry[],
  key: SortKey,
  dir: SortDir,
): CatalogEntry[] {
  return [...entries].sort((a, b) => {
    const av = valueOf(a, key)
    const bv = valueOf(b, key)
    // Записи без значения всегда в конце — при любом направлении сортировки.
    if (av === undefined && bv === undefined) return 0
    if (av === undefined) return 1
    if (bv === undefined) return -1
    return dir === 'asc' ? av - bv : bv - av
  })
}

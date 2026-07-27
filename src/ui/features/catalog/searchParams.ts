import type { GenreId, SourceKind } from '@/domain/film/types'
import { EMPTY_FILTERS, type FilterState, type SoundFilter } from '@/domain/filters/types'
import type { VerdictTier } from '@/domain/verdict/types'

export type CatalogSearch = Record<string, string>

const TIERS: readonly VerdictTier[] = [
  'public-domain',
  'needs-check',
  'no-bans-recorded',
  'risk',
  'blocked',
]
const SOUNDS: readonly SoundFilter[] = ['any', 'silent', 'sound']
const SOURCE_KINDS: readonly SourceKind[] = [
  'internet-archive',
  'wikimedia-commons',
  'youtube',
  'provider',
]

/** Роутер отдаёт произвольный объект — приводим к строкам и не падаем на мусоре. */
export function validateSearch(raw: Record<string, unknown>): CatalogSearch {
  const out: CatalogSearch = {}
  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined || value === null || value === '') continue
    out[key] = String(value)
  }
  return out
}

function list(value: string | undefined): string[] {
  return value ? value.split(',').filter(Boolean) : []
}

function num(value: string | undefined): number | undefined {
  if (value === undefined) return undefined
  const n = Number(value)
  return Number.isFinite(n) ? n : undefined
}

export function searchToFilters(search: CatalogSearch): FilterState {
  const sound = SOUNDS.find((s) => s === search.sound) ?? 'any'
  return {
    tiers: list(search.tier).filter((t): t is VerdictTier =>
      TIERS.includes(t as VerdictTier),
    ),
    sound,
    audioLicenseKnownOnly: search.audioKnown === '1',
    runtimeMin: num(search.rtMin),
    runtimeMax: num(search.rtMax),
    genres: list(search.genre) as GenreId[],
    yearFrom: num(search.yFrom),
    yearTo: num(search.yTo),
    sourceKinds: list(search.source).filter((k): k is SourceKind =>
      SOURCE_KINDS.includes(k as SourceKind),
    ),
    query: search.q ?? '',
  }
}

export function filtersToSearch(f: FilterState): CatalogSearch {
  const out: CatalogSearch = {}
  if (f.tiers.length) out.tier = f.tiers.join(',')
  if (f.sound !== 'any') out.sound = f.sound
  if (f.audioLicenseKnownOnly) out.audioKnown = '1'
  if (f.runtimeMin !== undefined) out.rtMin = String(f.runtimeMin)
  if (f.runtimeMax !== undefined) out.rtMax = String(f.runtimeMax)
  if (f.genres.length) out.genre = f.genres.join(',')
  if (f.yearFrom !== undefined) out.yFrom = String(f.yearFrom)
  if (f.yearTo !== undefined) out.yTo = String(f.yearTo)
  if (f.sourceKinds.length) out.source = f.sourceKinds.join(',')
  if (f.query.trim()) out.q = f.query.trim()
  return out
}

export { EMPTY_FILTERS }

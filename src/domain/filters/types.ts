import type { GenreId, SourceKind } from '../film/types'
import type { VerdictTier } from '../verdict/types'

export type SoundFilter = 'any' | 'silent' | 'sound'
export type SortKey = 'rating' | 'year' | 'runtime' | 'popularity'
export type SortDir = 'asc' | 'desc'

export type FilterState = {
  /** Пустой массив означает «все тиры», а не «ни один». */
  tiers: VerdictTier[]
  sound: SoundFilter
  /** Только фильмы, у которых лицензия дорожки подтверждена. */
  audioLicenseKnownOnly: boolean
  runtimeMin?: number
  runtimeMax?: number
  genres: GenreId[]
  yearFrom?: number
  yearTo?: number
  sourceKinds: SourceKind[]
  query: string
}

export const EMPTY_FILTERS: FilterState = {
  tiers: [],
  sound: 'any',
  audioLicenseKnownOnly: false,
  genres: [],
  sourceKinds: [],
  query: '',
}

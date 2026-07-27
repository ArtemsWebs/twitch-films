import type { VerdictTier } from '../verdict/types'

export type CountryCode = string // ISO 3166-1 alpha-2, заглавными
export type GenreId = string
export type LocalizedString = { en: string; ru?: string }
export type Person = { id: string; name: string }

export type LicenseId = 'pd-mark-1.0' | 'cc0' | 'cc-by' | 'cc-by-sa' | 'other'

export type SourceKind =
  | 'internet-archive'
  | 'wikimedia-commons'
  | 'youtube'
  | 'provider'

export type WatchSource = {
  kind: SourceKind
  url: string
  videoLicense?: LicenseId
  audioLicense?: LicenseId | 'unknown'
  hasRestoredScore?: boolean
  region?: CountryCode
  providerName?: string
}

export type CopyrightFacts = {
  wikidataStatus?: 'public-domain' | 'copyrighted' | 'unknown'
  publicDomainIn: CountryCode[]
  publishedYear?: number
  onWikipediaPdList: boolean
  pdReason?: string
}

/** Всё, что вычитано из источников. Никаких выводов. */
export type FilmFacts = {
  id: string // Wikidata QID
  imdbId?: string // Wikidata P345 — ключ соединения с Cinemeta
  title: LocalizedString
  originalTitle: string
  year: number
  runtimeMin?: number
  directors: Person[]
  cast: Person[]
  genres: GenreId[]
  countries: CountryCode[]
  originalLanguage?: string
  isSilent: boolean
  isColor: boolean
  posterUrl?: string // абсолютный URL от Cinemeta, а не path на чужом CDN
  overview: LocalizedString
  rating?: number // рейтинг IMDb из Cinemeta
  copyright: CopyrightFacts
  sources: WatchSource[]
}

/** Урезанная запись для index.json. Ровно то, что нужно карточке и фильтрам. */
export type CatalogEntry = {
  id: string
  title: LocalizedString
  year: number
  runtimeMin?: number
  genres: GenreId[]
  isSilent: boolean
  audioLicenseKnown: boolean
  tier: VerdictTier
  posterUrl?: string
  rating?: number
  sourceKinds: SourceKind[]
  directorName?: string
}

/** Форма index.json. Один тип на два берега: его пишет ingest, читает приложение. */
export type CatalogIndex = {
  generatedAt: string
  total: number
  byTier: Record<VerdictTier, number>
  genres: GenreId[]
  entries: CatalogEntry[]
}

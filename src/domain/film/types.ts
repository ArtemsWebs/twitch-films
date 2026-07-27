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
  tmdbId?: number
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
  posterPath?: string
  overview: LocalizedString
  ratings?: { tmdb?: number; votes?: number; popularity?: number }
  copyright: CopyrightFacts
  sources: WatchSource[]
}

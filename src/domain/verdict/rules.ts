import type { CountryCode, FilmFacts, LicenseId, WatchSource } from '../film/types'
import type { Check, VerdictContext } from './types'

function wikidataEvidence(id: string) {
  return { sourceUrl: `https://www.wikidata.org/wiki/${id}`, labelId: 'evidence.wikidata' }
}

export function copyrightExpired(f: FilmFacts): Check {
  const id = 'copyright-expired' as const
  if (f.copyright.wikidataStatus === 'public-domain' || f.copyright.onWikipediaPdList) {
    return { id, status: 'pass', evidence: wikidataEvidence(f.id) }
  }
  if (f.copyright.wikidataStatus === 'copyrighted') {
    return { id, status: 'fail', evidence: wikidataEvidence(f.id) }
  }
  return { id, status: 'unknown' }
}

/** Лицензии, при которых показ безопасен без дополнительных условий. */
export const PD_LICENSES: readonly LicenseId[] = ['pd-mark-1.0', 'cc0']

/** Жанры, которые на Twitch требуют метку Mature Content. Экспортируется,
 *  чтобы ingest/sources/cinemeta.test.ts мог проверить на реальных данных,
 *  что жанр Cinemeta реально слагифицируется в то же значение — без этого
 *  список тут и слаги там могли бы молча разойтись. */
export const MATURE_GENRES: readonly string[] = ['horror', 'thriller', 'war', 'crime']

/** Единственное место, где решается «эта лицензия безопасна».
 *  Явное отсечение 'unknown' — defence in depth: PD_LICENSES его и так не
 *  содержит, но если список когда-нибудь расширят, ложное «безопасно»
 *  на звуковом фильме означает реальный бан живого человека. */
export function isPublicDomainLicense(license: LicenseId | 'unknown' | undefined): boolean {
  if (license === undefined || license === 'unknown') return false
  return PD_LICENSES.includes(license)
}

function playable(f: FilmFacts): WatchSource[] {
  return f.sources.filter((s) => s.kind !== 'provider')
}

function sourceEvidence(s: WatchSource) {
  return { sourceUrl: s.url, labelId: `evidence.source.${s.kind}` }
}

export function hasPlayableSource(f: FilmFacts): Check {
  const id = 'playable-source' as const
  const [first] = playable(f)
  return first
    ? { id, status: 'pass', evidence: sourceEvidence(first) }
    : { id, status: 'fail' }
}

export function videoLicenseExplicit(f: FilmFacts): Check {
  const id = 'video-license' as const
  const sources = playable(f)
  const ok = sources.find((s) => isPublicDomainLicense(s.videoLicense))
  if (ok) return { id, status: 'pass', evidence: sourceEvidence(ok) }
  const stated = sources.find((s) => s.videoLicense)
  if (stated) return { id, status: 'fail', evidence: sourceEvidence(stated) }
  return { id, status: 'unknown' }
}

export function audioLicenseKnown(f: FilmFacts): Check {
  const id = 'audio-license' as const
  const sources = playable(f)
  const ok = sources.find((s) => isPublicDomainLicense(s.audioLicense))
  if (ok) return { id, status: 'pass', evidence: sourceEvidence(ok) }
  const restored = sources.find((s) => s.hasRestoredScore)
  if (restored) return { id, status: 'fail', evidence: sourceEvidence(restored) }
  return { id, status: 'unknown' }
}

export function silent(f: FilmFacts): Check {
  return { id: 'silent', status: f.isSilent ? 'pass' : 'fail' }
}

export function pdInRegion(f: FilmFacts, ctx: Pick<VerdictContext, 'region'>): Check {
  const id = 'pd-in-region' as const
  const regions: CountryCode[] = f.copyright.publicDomainIn
  if (regions.includes(ctx.region)) return { id, status: 'pass' }
  if (regions.length > 0) return { id, status: 'fail' }
  return { id, status: 'unknown' }
}

export function matureRisk(f: FilmFacts): Check {
  const risky = f.genres.some((g) => MATURE_GENRES.includes(g))
  return { id: 'mature-risk', status: risky ? 'fail' : 'pass' }
}

/** Копирайт США — 95 лет с публикации. undefined, когда год публикации
 *  неизвестен: лучше промолчать, чем показать выдуманный год. */
export function copyrightExpiryYear(f: FilmFacts): number | undefined {
  const { publishedYear } = f.copyright
  return publishedYear === undefined ? undefined : publishedYear + 95
}

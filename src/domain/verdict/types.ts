import type { CountryCode } from '../film/types'
import type { Incident } from '../incidents/types'

export type VerdictTier =
  | 'public-domain'
  | 'needs-check'
  | 'no-bans-recorded'
  | 'risk'
  | 'blocked'

export type CheckStatus = 'pass' | 'fail' | 'unknown'

export type CheckId =
  | 'copyright-expired'
  | 'playable-source'
  | 'video-license'
  | 'audio-license'
  | 'silent'
  | 'pd-in-region'
  | 'mature-risk'

/** sourceUrl — куда ведёт «откуда мы это взяли». labelId — ключ в i18n. */
export type Evidence = { sourceUrl: string; labelId: string }

export type Check = { id: CheckId; status: CheckStatus; evidence?: Evidence }

export type Verdict = {
  tier: VerdictTier
  checks: Check[]
  /** Год, до которого действует копирайт (publishedYear + 95, право США).
   *  Присутствует только когда копирайт активен или не подтверждён истёкшим —
   *  для 'public-domain' и 'needs-check' число не несёт смысла и не выставляется,
   *  чтобы не вводить в заблуждение. */
  copyrightExpiresYear?: number
}

export type VerdictContext = {
  region: CountryCode
  /** Инциденты, уже отфильтрованные вызывающим кодом под конкретный фильм —
   *  по imdbId, франшизе или правообладателю. evaluate их не резолвит, только
   *  использует. См. src/domain/incidents/match.ts. */
  incidents: Incident[]
  /** Резолвится вызывающим кодом через src/domain/incidents/rightsholders.ts. */
  isAggressiveRightsholder: boolean
}

/** Замкнутый список — источник истины и для i18n, и для тестов паритета. */
export const CHECK_IDS = [
  'copyright-expired',
  'playable-source',
  'video-license',
  'audio-license',
  'silent',
  'pd-in-region',
  'mature-risk',
] as const satisfies readonly CheckId[]

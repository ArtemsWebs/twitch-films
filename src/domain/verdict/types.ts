import type { CountryCode } from '../film/types'

export type VerdictTier = 'green' | 'yellow' | 'red'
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

export type Verdict = { tier: VerdictTier; checks: Check[] }

export type VerdictContext = { region: CountryCode }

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

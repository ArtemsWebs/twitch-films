import type { FilmFacts } from '../film/types'
import {
  audioLicenseKnown,
  copyrightExpired,
  hasPlayableSource,
  matureRisk,
  pdInRegion,
  silent,
  videoLicenseExplicit,
} from './rules'
import type { Check, CheckId, Verdict, VerdictContext } from './types'

export function evaluateVerdict(f: FilmFacts, ctx: VerdictContext): Verdict {
  const checks: Check[] = [
    copyrightExpired(f),
    hasPlayableSource(f),
    videoLicenseExplicit(f),
    audioLicenseKnown(f),
    silent(f),
    pdInRegion(f, ctx),
    matureRisk(f),
  ]

  const status = (id: CheckId) => checks.find((c) => c.id === id)!.status

  // Красный — единственный тир, который выносится по провалу.
  if (status('copyright-expired') === 'fail') return { tier: 'red', checks }

  // Звук безопасен либо потому что его нет, либо потому что лицензия явно PD.
  const audioSafe = status('silent') === 'pass' || status('audio-license') === 'pass'

  // Зелёный требует явного pass по всем условиям. unknown зелёного не даёт —
  // цена ложного «безопасно» несопоставима с ценой лишнего «проверь».
  const isGreen =
    status('copyright-expired') === 'pass' &&
    status('playable-source') === 'pass' &&
    status('video-license') === 'pass' &&
    audioSafe

  return { tier: isGreen ? 'green' : 'yellow', checks }
}

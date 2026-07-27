import type { FilmFacts } from '../film/types'
import {
  audioLicenseKnown,
  copyrightExpired,
  copyrightExpiryYear,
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

  // Звук безопасен либо потому что его нет, либо потому что лицензия явно PD.
  const audioSafe = status('silent') === 'pass' || status('audio-license') === 'pass'

  if (status('copyright-expired') === 'pass') {
    // public-domain требует явного pass по всем условиям. unknown его не даёт —
    // цена ложного «безопасно» несопоставима с ценой лишнего «проверь».
    const isPublicDomain =
      status('playable-source') === 'pass' &&
      status('video-license') === 'pass' &&
      audioSafe

    return { tier: isPublicDomain ? 'public-domain' : 'needs-check', checks }
  }

  // Копирайт активен ЛИБО статус неизвестен ('fail' или 'unknown' — оба сюда).
  // ГЛАВНОЕ ПРАВИЛО БЕЗОПАСНОСТИ: unknown никогда не попадает в ветку выше,
  // поэтому 'public-domain' на нём невозможен в принципе — а не просто маловероятен.
  const copyrightExpiresYear = copyrightExpiryYear(f)
  const hasFilmIncident = ctx.incidents.some((i) => i.scope.kind === 'film')

  if (ctx.isAggressiveRightsholder || hasFilmIncident) {
    return { tier: 'blocked', checks, copyrightExpiresYear }
  }

  // 'no-bans-recorded' достижим только из этой ветки (копирайт активен/неизвестен) —
  // для истёкшего копирайта он не выдаётся никогда и не эквивалентен public-domain
  // нигде в коде. См. спеку, раздел 2.4, «Почему no-bans-recorded не повышается».
  if (ctx.incidents.length > 0) {
    return { tier: 'risk', checks, copyrightExpiresYear }
  }

  return { tier: 'no-bans-recorded', checks, copyrightExpiresYear }
}

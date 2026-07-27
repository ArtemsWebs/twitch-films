import { useI18n } from '@/i18n/I18nProvider'
import type { MessageKey } from '@/i18n/messages'
import type { VerdictTier } from '@/domain/verdict/types'

/* Цвета только для вердикта — правило палитры, спека раздел 10 и work order.
 * public-domain — единственный зелёный тир: единственный, где «безопасно»
 * проверяемо. */
const STYLES: Record<VerdictTier, string> = {
  'public-domain': 'bg-verdict-pd/15 text-verdict-pd',
  'needs-check': 'bg-verdict-check/15 text-verdict-check',
  risk: 'bg-verdict-risk/15 text-verdict-risk',
  blocked: 'bg-verdict-blocked/15 text-verdict-blocked',
}

const DOTS: Record<VerdictTier, string> = {
  'public-domain': 'bg-verdict-pd',
  'needs-check': 'bg-verdict-check',
  risk: 'bg-verdict-risk',
  blocked: 'bg-verdict-blocked',
}

export function VerdictBadge({
  tier,
  year,
  className = '',
}: {
  tier: VerdictTier
  /** Год окончания копирайта — участвует в тексте blocked
   *  ({year} в шаблоне i18n). Не всегда доступен вызывающему (у CatalogEntry
   *  его нет), поэтому подставляем прочерк — литерал «{year}» не должен
   *  утечь в интерфейс необработанным. */
  year?: number
  className?: string
}) {
  const { t } = useI18n()
  const label = t(`tier.${tier}` as MessageKey, { year: year ?? '—' })

  return (
    <div className={className}>
      <span
        className={`inline-flex max-w-full items-center gap-1.5 rounded px-1.5 py-0.5 text-[9px] leading-snug font-bold tracking-wider ${STYLES[tier]}`}
      >
        <span className={`size-[5px] shrink-0 rounded-full ${DOTS[tier]}`} />
        {label}
      </span>
    </div>
  )
}

import { useI18n } from '@/i18n/I18nProvider'
import type { MessageKey } from '@/i18n/messages'
import type { VerdictTier } from '@/domain/verdict/types'

/* Цвета только для вердикта — правило палитры, спека раздел 10 и work order.
 * public-domain — единственный зелёный тир: единственный, где «безопасно»
 * проверяемо. no-bans-recorded нарочно нейтральный, не зелёный и не жёлтый —
 * это не «пропуск», см. спеку 2.4. */
const STYLES: Record<VerdictTier, string> = {
  'public-domain': 'bg-verdict-pd/15 text-verdict-pd',
  'needs-check': 'bg-verdict-check/15 text-verdict-check',
  'no-bans-recorded': 'bg-verdict-neutral/15 text-verdict-neutral',
  risk: 'bg-verdict-risk/15 text-verdict-risk',
  blocked: 'bg-verdict-blocked/15 text-verdict-blocked',
}

const DOTS: Record<VerdictTier, string> = {
  'public-domain': 'bg-verdict-pd',
  'needs-check': 'bg-verdict-check',
  'no-bans-recorded': 'bg-verdict-neutral',
  risk: 'bg-verdict-risk',
  blocked: 'bg-verdict-blocked',
}

export function VerdictBadge({
  tier,
  year,
  className = '',
}: {
  tier: VerdictTier
  /** Год окончания копирайта — участвует в тексте no-bans-recorded и blocked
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
      {tier === 'no-bans-recorded' && (
        // Обязательная оговорка (спека 2.4, «Почему no-bans-recorded не
        // повышается до безопасно») — жёсткое требование, не стиль. Живёт
        // внутри бейджа, а не в местах его использования, чтобы её нельзя
        // было забыть подключить там, где бейдж показывается.
        <p className="mt-1 max-w-2xs text-[10px] leading-snug text-txt-3">
          {t('tier.no-bans-recorded.caveat')}
        </p>
      )}
    </div>
  )
}

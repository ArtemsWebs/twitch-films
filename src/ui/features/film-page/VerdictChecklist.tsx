import type { Check, CheckStatus } from '@/domain/verdict/types'
import { useI18n } from '@/i18n/I18nProvider'
import { en } from '@/i18n/messages/en'
import type { MessageKey } from '@/i18n/messages'

const ICONS: Record<CheckStatus, { glyph: string; className: string }> = {
  pass: { glyph: '✓', className: 'bg-verdict-pd/15 text-verdict-pd' },
  fail: { glyph: '!', className: 'bg-verdict-blocked/15 text-verdict-blocked' },
  unknown: { glyph: '?', className: 'bg-verdict-check/15 text-verdict-check' },
}

/** Домен возвращает только CheckId — весь текст берётся здесь, из словаря. */
function statusKey(check: Check): MessageKey | null {
  const key = `check.${check.id}.${check.status}`
  return key in en ? (key as MessageKey) : null
}

export function VerdictChecklist({ checks }: { checks: Check[] }) {
  const { t } = useI18n()
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <h2 className="text-sm font-semibold">{t('film.whyTier')}</h2>
      <ul className="mt-3">
        {checks.map((check) => {
          const icon = ICONS[check.status]
          const detail = statusKey(check)
          return (
            <li key={check.id} className="flex gap-2.5 border-t border-line py-2.5 first:border-t-0">
              <span
                className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full text-[9px] font-extrabold ${icon.className}`}
              >
                {icon.glyph}
              </span>
              <div className="text-xs">
                <div className="text-txt">{t(`check.${check.id}` as MessageKey)}</div>
                {detail && <p className="mt-0.5 leading-relaxed text-txt-3">{t(detail)}</p>}
                {check.evidence && (
                  <a
                    href={check.evidence.sourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mt-1 inline-block text-brand-light underline decoration-brand-light/40"
                  >
                    {t(check.evidence.labelId as MessageKey)}
                  </a>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

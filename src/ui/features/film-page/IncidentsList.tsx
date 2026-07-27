import { incidents } from '@/data/incidents'
import { matchIncidents } from '@/domain/incidents/match'
import { useI18n } from '@/i18n/I18nProvider'
import type { MessageKey } from '@/i18n/messages'

function formatDate(iso: string, lang: 'ru' | 'en'): string {
  const date = new Date(iso)
  return new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date)
}

/** Блок «зафиксированные случаи» на странице фильма. Матчит только по scope
 *  'film' (imdbId фильма) — franchiseNames/rightsholderNames ingest для
 *  каталога сейчас не собирает (assemble.ts всегда передаёт evaluateVerdict
 *  пустой incidents, см. её комментарий), так что инциденты по франшизе или
 *  правообладателю здесь не резолвятся. Это известный пробел, а не тихая
 *  недостача: PD-каталог MVP и так не должен доходить до тиров risk/blocked. */
export function IncidentsList({ imdbId }: { imdbId?: string }) {
  const { t, locale } = useI18n()
  const matched = matchIncidents(incidents, { imdbId })

  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <h2 className="text-sm font-semibold">{t('film.incidents')}</h2>
      {matched.length === 0 ? (
        // Нейтральная формулировка — «не зафиксировано» это факт о базе,
        // а не «можно», ровно как и для тира no-bans-recorded (спека 2.4).
        <p className="mt-2 text-xs text-txt-3">{t('film.incidents.none')}</p>
      ) : (
        <ul className="mt-3">
          {matched.map((incident) => (
            <li key={incident.id} className="border-t border-line py-2.5 first:border-t-0">
              <div className="flex flex-wrap items-center gap-2 text-[10px] text-txt-3">
                <span>{formatDate(incident.date, locale.lang)}</span>
                {/* Тип источника — не украшение: статья с редактурой и
                    репост в паблике не равны как доказательство, и читатель
                    должен взвешивать их по-разному (см. work order). */}
                <span className="rounded bg-surface-2 px-1.5 py-0.5 text-txt-2 uppercase tracking-wide">
                  {t(`incident.sourceKind.${incident.sourceKind}` as MessageKey)}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-txt-2">
                {t(incident.summaryId as MessageKey)}
              </p>
              <a
                href={incident.sourceUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="mt-1 inline-block text-[11px] text-brand-light underline decoration-brand-light/40"
              >
                {t('film.incidents.source')}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

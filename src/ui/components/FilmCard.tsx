import { Link } from '@tanstack/react-router'
import type { CatalogEntry } from '@/domain/film/types'
import { useI18n } from '@/i18n/I18nProvider'
import { formatRuntime, posterSrc } from '../format'
import { VerdictBadge } from './VerdictBadge'

const SOURCE_HOSTS: Record<string, string> = {
  'internet-archive': 'archive.org',
  'wikimedia-commons': 'commons',
  youtube: 'youtube',
  provider: 'stream',
}

export function FilmCard({ entry }: { entry: CatalogEntry }) {
  const { t, locale } = useI18n()
  const title = locale.lang === 'ru' ? (entry.title.ru ?? entry.title.en) : entry.title.en
  const poster = posterSrc(entry.posterUrl)

  return (
    <Link to="/film/$filmId" params={{ filmId: entry.id }} className="group block">
      <div className="outline-brand relative aspect-2/3 overflow-hidden rounded bg-surface-2 outline-offset-2 group-hover:outline-2">
        {poster ? (
          <img
            src={poster}
            alt={title}
            loading="lazy"
            className="size-full object-cover"
            width={342}
            height={513}
          />
        ) : (
          <div className="flex size-full items-end p-2 text-[10px] text-txt-3">{title}</div>
        )}
        {entry.isSilent && (
          // Немой фильм физически не может дать претензию по звуку —
          // метка на постере это подсказка, а не украшение.
          <span className="absolute top-1.5 left-1.5 rounded bg-bg/80 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-txt-2 backdrop-blur-sm">
            {t('filter.sound.silent')}
          </span>
        )}
      </div>

      <div className="mt-2 text-xs leading-snug font-medium text-txt">{title}</div>
      <div className="mt-0.5 text-[10px] text-txt-3">
        {entry.year || '—'} · {formatRuntime(entry.runtimeMin, locale.lang)}
        {entry.directorName ? ` · ${entry.directorName}` : ''}
      </div>
      <VerdictBadge tier={entry.tier} className="mt-2" />
      <div className="mt-1.5 flex flex-wrap gap-1.5 text-[9px] text-txt-3">
        {entry.sourceKinds.map((kind) => (
          <span key={kind} className="rounded bg-surface-2 px-1.5 py-0.5">
            {SOURCE_HOSTS[kind] ?? kind}
          </span>
        ))}
      </div>
    </Link>
  )
}

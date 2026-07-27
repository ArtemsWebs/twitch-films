import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { fetchFilm } from '@/data/catalog/client'
import { useI18n } from '@/i18n/I18nProvider'
import type { MessageKey } from '@/i18n/messages'
import { VerdictBadge } from '@/ui/components/VerdictBadge'
import { formatRuntime, posterSrc } from '@/ui/format'
import { IncidentsList } from './IncidentsList'
import { VerdictChecklist } from './VerdictChecklist'

export function FilmPage({ filmId }: { filmId: string }) {
  const { t, locale } = useI18n()
  const {
    data: film,
    isPending,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['film', filmId],
    queryFn: () => fetchFilm(filmId),
    staleTime: Infinity,
  })

  if (isPending) return <p className="py-16 text-center text-sm text-txt-3">…</p>

  if (isError) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm text-txt-2">{t('error.film')}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-3 rounded bg-brand px-4 py-2 text-xs font-semibold text-white"
        >
          {t('error.retry')}
        </button>
        <Link to="/" className="mt-4 block text-xs text-brand-light underline">
          {t('app.title')}
        </Link>
      </div>
    )
  }

  const title = locale.lang === 'ru' ? (film.title.ru ?? film.title.en) : film.title.en
  const overview = locale.lang === 'ru' ? (film.overview.ru ?? film.overview.en) : film.overview.en
  const poster = posterSrc(film.posterUrl)

  return (
    <article className="mt-5 grid gap-6 md:grid-cols-[240px_1fr]">
      <div>
        {poster ? (
          <img src={poster} alt={title} className="w-full rounded" width={500} height={750} />
        ) : (
          <div className="aspect-2/3 w-full rounded bg-surface-2" />
        )}
      </div>

      <div className="min-w-0">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {film.originalTitle !== title && (
          <p className="mt-1 text-xs text-txt-3">{film.originalTitle}</p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-txt-2">
          <VerdictBadge tier={film.verdict.tier} year={film.verdict.copyrightExpiresYear} />
          <span>{film.year || '—'}</span>
          <span>{formatRuntime(film.runtimeMin, locale.lang)}</span>
          {film.isSilent && <span>{t('filter.sound.silent')}</span>}
          {film.rating !== undefined && <span>★ {film.rating.toFixed(1)}</span>}
        </div>

        {film.directors.length > 0 && (
          <p className="mt-3 text-xs text-txt-2">
            <span className="text-txt-3">{t('film.director')}: </span>
            {film.directors.map((d) => d.name).join(', ')}
          </p>
        )}

        {overview && <p className="mt-3 max-w-prose text-sm leading-relaxed text-txt-2">{overview}</p>}

        <div className="mt-4 flex flex-wrap gap-2">
          {film.sources.map((source) => (
            <a
              key={source.url}
              href={source.url}
              target="_blank"
              rel="noreferrer noopener"
              className="rounded bg-brand px-3 py-2 text-[11px] font-semibold text-white hover:bg-brand-dark"
            >
              {t('film.watchOn', {
                source: t(`evidence.source.${source.kind}` as MessageKey),
              })}
            </a>
          ))}
        </div>

        <div className="mt-5 grid gap-4">
          <VerdictChecklist checks={film.verdict.checks} />
          <IncidentsList imdbId={film.imdbId} />
        </div>
      </div>
    </article>
  )
}

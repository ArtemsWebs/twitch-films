import { assembleFilm } from './assemble'
import { writeShards } from './shard'
import { loadArchiveItems } from './sources/archive'
import { loadTmdbMovies, readApiKey, type TmdbMovie } from './sources/tmdb'
import { loadWikidataFilms } from './sources/wikidata'

async function main(): Promise<void> {
  console.log('[ingest] 1/4 Wikidata — костяк каталога')
  const films = await loadWikidataFilms()
  if (films.length === 0) throw new Error('Wikidata не вернула ни одного фильма')

  console.log('[ingest] 2/4 Internet Archive — лицензии и доступность')
  const iaIds = [...new Set(films.flatMap((f) => f.iaIds))]
  const archive = await loadArchiveItems(iaIds)

  console.log('[ingest] 3/4 TMDB — длительность, постеры, жанры')
  let tmdbEn = new Map<number, TmdbMovie>()
  let tmdbRu = new Map<number, TmdbMovie>()
  if (readApiKey()) {
    const tmdbIds = films.map((f) => f.tmdbId).filter((id): id is number => Boolean(id))
    tmdbEn = await loadTmdbMovies(tmdbIds, 'en-US')
    tmdbRu = await loadTmdbMovies(tmdbIds, 'ru-RU')
  } else {
    console.warn(
      '[ingest] TMDB_API_KEY не задан — пропускаю шаг TMDB. ' +
        'Постеры, описания, длительность и рейтинги от TMDB, а также жанры-слаги ' +
        'будут отсутствовать; шарды соберутся из Wikidata + Internet Archive.',
    )
  }

  console.log('[ingest] 4/4 сборка фактов и расчёт вердиктов')
  const assembled = films.map((f) =>
    assembleFilm(
      f,
      archive,
      f.tmdbId ? tmdbEn.get(f.tmdbId) : undefined,
      f.tmdbId ? tmdbRu.get(f.tmdbId) : undefined,
    ),
  )

  const index = await writeShards(assembled)
  console.log(
    `[ingest] готово: ${index.total} фильмов — ` +
      `public domain ${index.byTier['public-domain']}, требуют проверки ${index.byTier['needs-check']}`,
  )
}

main().catch((err) => {
  console.error('[ingest] провалился:', err)
  process.exitCode = 1
})

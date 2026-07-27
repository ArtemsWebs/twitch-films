import { assembleFilm } from './assemble'
import { writeShards } from './shard'
import { loadArchiveItems } from './sources/archive'
import { loadCinemetaMovies } from './sources/cinemeta'
import { loadWikidataFilms } from './sources/wikidata'

async function main(): Promise<void> {
  console.log('[ingest] 1/4 Wikidata — костяк каталога')
  const films = await loadWikidataFilms()
  if (films.length === 0) throw new Error('Wikidata не вернула ни одного фильма')

  console.log('[ingest] 2/4 Internet Archive — лицензии и доступность')
  const iaIds = [...new Set(films.flatMap((f) => f.iaIds))]
  const archive = await loadArchiveItems(iaIds)

  // Cinemeta не требует ключа — запрашивается всегда. Ключ соединения — IMDb id
  // из Wikidata P345, покрытие 98.5% (см. спеку, раздел 2.2).
  console.log('[ingest] 3/4 Cinemeta — постеры, описания, жанры, рейтинг IMDb')
  const imdbIds = [...new Set(films.map((f) => f.imdbId).filter((id): id is string => Boolean(id)))]
  const cinemeta = await loadCinemetaMovies(imdbIds)

  console.log('[ingest] 4/4 сборка фактов и расчёт вердиктов')
  const assembled = films.map((f) =>
    assembleFilm(f, archive, f.imdbId ? cinemeta.get(f.imdbId) : undefined),
  )

  const index = await writeShards(assembled)
  console.log(
    `[ingest] готово: ${index.total} фильмов — ` +
      `public-domain ${index.byTier['public-domain']}, needs-check ${index.byTier['needs-check']}, ` +
      `risk ${index.byTier.risk}, blocked ${index.byTier.blocked}`,
  )
}

main().catch((err) => {
  console.error('[ingest] провалился:', err)
  process.exitCode = 1
})

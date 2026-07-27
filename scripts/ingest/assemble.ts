import type { FilmFacts, WatchSource } from '@/domain/film/types'
import { evaluateVerdict } from '@/domain/verdict/evaluate'
import type { Verdict } from '@/domain/verdict/types'
import type { ArchiveItem } from './sources/archive'
import type { TmdbMovie } from './sources/tmdb'
import type { WikidataFilm } from './sources/wikidata'

export type AssembledFilm = FilmFacts & { verdict: Verdict }

/** Тир считается по праву США — Twitch американская компания. См. спеку, раздел 2. */
const VERDICT_REGION = 'US'

const SILENT_GENRE_LABEL = 'silent film'

function buildSources(
  wd: WikidataFilm,
  archive: Map<string, ArchiveItem>,
): WatchSource[] {
  const sources: WatchSource[] = []

  for (const id of wd.iaIds) {
    const item = archive.get(id)
    if (!item) continue // недоступен или без видеофайлов — не пускаем в каталог
    sources.push({
      kind: 'internet-archive',
      url: item.url,
      videoLicense: item.videoLicense,
      audioLicense: item.audioLicense,
    })
  }

  for (const file of wd.commonsFiles) {
    const name = file.replace(/^.*\//, '').replace(/ /g, '_')
    sources.push({
      kind: 'wikimedia-commons',
      url: `https://commons.wikimedia.org/wiki/File:${name}`,
      // Файл на Commons не может быть несвободным — это условие хостинга.
      videoLicense: 'pd-mark-1.0',
      audioLicense: 'unknown',
    })
  }

  for (const id of wd.ytIds) {
    sources.push({
      kind: 'youtube',
      url: `https://www.youtube.com/watch?v=${id}`,
      audioLicense: 'unknown',
    })
  }

  return sources
}

export function assembleFilm(
  wd: WikidataFilm,
  archive: Map<string, ArchiveItem>,
  tmdbEn: TmdbMovie | undefined,
  tmdbRu: TmdbMovie | undefined,
): AssembledFilm {
  const sources = buildSources(wd, archive)

  // Немота: жанр Wikidata — основной сигнал, поле sound из IA — уточняющий.
  const iaSilent = wd.iaIds.map((id) => archive.get(id)?.isSilent).find((v) => v !== undefined)
  const isSilent =
    wd.isSilent || wd.genres.includes(SILENT_GENRE_LABEL) || iaSilent === true

  const iaRuntime = wd.iaIds.map((id) => archive.get(id)?.runtimeMin).find(Boolean)

  const facts: FilmFacts = {
    id: wd.id,
    tmdbId: wd.tmdbId,
    title: { en: tmdbEn?.title ?? wd.titleEn, ru: tmdbRu?.title ?? wd.titleRu },
    originalTitle: tmdbEn?.originalTitle ?? wd.titleEn,
    year: wd.year ?? 0,
    // Порядок фоллбэка: TMDB покрывает 97%, Wikidata 74%. См. спеку, раздел 2.1.
    runtimeMin: tmdbEn?.runtimeMin ?? wd.durationMin ?? iaRuntime,
    directors: wd.directors.map((name) => ({ id: name, name })),
    cast: [],
    // Слаги из TMDB стабильны; сырые метки Wikidata — только фоллбэк.
    genres: tmdbEn?.genres.length
      ? tmdbEn.genres
      : wd.genres.map((g) => g.toLowerCase().replace(/\s+/g, '-')),
    countries: wd.countries,
    originalLanguage: tmdbEn?.originalLanguage,
    isSilent,
    isColor: wd.isColor,
    posterPath: tmdbEn?.posterPath,
    overview: { en: tmdbEn?.overview ?? '', ru: tmdbRu?.overview },
    ratings: tmdbEn?.ratings,
    copyright: {
      // Выборка построена на P6216 = public domain, поэтому статус известен.
      wikidataStatus: 'public-domain',
      publicDomainIn: ['US'],
      publishedYear: wd.year,
      onWikipediaPdList: false,
    },
    sources,
  }

  // Каталог по построению содержит только PD-фильмы (wikidataStatus зафиксирован
  // выше как 'public-domain'), поэтому composition в evaluateVerdict никогда не
  // доходит до ветки, где используются incidents/isAggressiveRightsholder — она
  // актуальна только для будущего режима «проверь любой фильм» (не в этой задаче).
  const ctx = { region: VERDICT_REGION, incidents: [], isAggressiveRightsholder: false }
  return { ...facts, verdict: evaluateVerdict(facts, ctx) }
}

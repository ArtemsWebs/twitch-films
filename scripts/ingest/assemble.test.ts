import { describe, expect, it } from 'vitest'
import { assembleFilm } from './assemble'
import type { ArchiveItem } from './sources/archive'
import type { TmdbMovie } from './sources/tmdb'
import type { WikidataFilm } from './sources/wikidata'

function wd(over: Partial<WikidataFilm> = {}): WikidataFilm {
  return {
    id: 'Q41400',
    titleEn: 'Nosferatu',
    titleRu: 'Носферату',
    year: 1922,
    tmdbId: 653,
    isSilent: true,
    isColor: false,
    iaIds: ['nosferatu'],
    commonsFiles: [],
    ytIds: [],
    directors: ['F. W. Murnau'],
    genres: ['horror film', 'silent film'],
    countries: ['DE'],
    ...over,
  }
}

function ia(over: Partial<ArchiveItem> = {}): ArchiveItem {
  return {
    identifier: 'nosferatu',
    url: 'https://archive.org/details/nosferatu',
    audioLicense: 'unknown',
    videoLicense: 'pd-mark-1.0',
    videoFiles: [{ name: 'n.mp4', format: 'MPEG4' }],
    ...over,
  }
}

function tmdb(over: Partial<TmdbMovie> = {}): TmdbMovie {
  return {
    tmdbId: 653,
    title: 'Nosferatu',
    originalTitle: 'Nosferatu, eine Symphonie des Grauens',
    overview: 'A vampire story.',
    posterPath: '/poster.jpg',
    runtimeMin: 94,
    genres: ['horror'],
    adult: false,
    ratings: { tmdb: 7.8, votes: 3200, popularity: 24.5 },
    ...over,
  }
}

describe('assembleFilm', () => {
  it('собирает факты из трёх источников и считает вердикт', () => {
    const film = assembleFilm(wd(), new Map([['nosferatu', ia()]]), tmdb(), tmdb())
    expect(film.verdict.tier).toBe('public-domain')
    expect(film.id).toBe('Q41400')
  })

  it('предпочитает длительность из TMDB', () => {
    const film = assembleFilm(wd({ durationMin: 80 }), new Map([['nosferatu', ia()]]), tmdb(), tmdb())
    expect(film.runtimeMin).toBe(94)
  })

  it('падает на длительность Wikidata, когда TMDB её не дал', () => {
    const film = assembleFilm(
      wd({ durationMin: 80 }),
      new Map([['nosferatu', ia()]]),
      tmdb({ runtimeMin: undefined }),
      tmdb({ runtimeMin: undefined }),
    )
    expect(film.runtimeMin).toBe(80)
  })

  it('падает на длительность Internet Archive, когда нет ни TMDB, ни Wikidata', () => {
    const film = assembleFilm(
      wd({ durationMin: undefined }),
      new Map([['nosferatu', ia({ runtimeMin: 81 })]]),
      tmdb({ runtimeMin: undefined }),
      tmdb({ runtimeMin: undefined }),
    )
    expect(film.runtimeMin).toBe(81)
  })

  it('берёт жанры из TMDB как нормализованные слаги, а не сырые метки Wikidata', () => {
    const film = assembleFilm(wd(), new Map([['nosferatu', ia()]]), tmdb(), tmdb())
    expect(film.genres).toEqual(['horror'])
  })

  it('собирает русское описание и название из русского ответа TMDB', () => {
    const film = assembleFilm(
      wd(),
      new Map([['nosferatu', ia()]]),
      tmdb(),
      tmdb({ title: 'Носферату, симфония ужаса', overview: 'История вампира.' }),
    )
    expect(film.title.ru).toBe('Носферату, симфония ужаса')
    expect(film.overview.ru).toBe('История вампира.')
  })

  it('уточняет немоту данными Internet Archive, когда Wikidata молчит', () => {
    const film = assembleFilm(
      wd({ isSilent: false, genres: [] }),
      new Map([['nosferatu', ia({ isSilent: true })]]),
      tmdb(),
      tmdb(),
    )
    expect(film.isSilent).toBe(true)
  })

  it('не создаёт источник для недоступного элемента Internet Archive', () => {
    const film = assembleFilm(wd(), new Map(), tmdb(), tmdb())
    expect(film.sources).toHaveLength(0)
    expect(film.verdict.tier).toBe('needs-check')
  })

  it('создаёт источники Commons и YouTube с правильными URL', () => {
    const film = assembleFilm(
      wd({ iaIds: [], commonsFiles: ['Nosferatu.webm'], ytIds: ['abc123'] }),
      new Map(),
      tmdb(),
      tmdb(),
    )
    expect(film.sources.map((s) => s.kind)).toEqual(['wikimedia-commons', 'youtube'])
    expect(film.sources[0]!.url).toBe('https://commons.wikimedia.org/wiki/File:Nosferatu.webm')
    expect(film.sources[1]!.url).toBe('https://www.youtube.com/watch?v=abc123')
  })

  it('всегда выставляет PD в США — это основание для тира', () => {
    const film = assembleFilm(wd(), new Map([['nosferatu', ia()]]), tmdb(), tmdb())
    expect(film.copyright.publicDomainIn).toContain('US')
    expect(film.copyright.wikidataStatus).toBe('public-domain')
  })

  it('фильм без года не роняет сборку, а получает 0 и уезжает в жёлтый', () => {
    const film = assembleFilm(wd({ year: undefined }), new Map(), tmdb(), tmdb())
    expect(film.year).toBe(0)
  })
})

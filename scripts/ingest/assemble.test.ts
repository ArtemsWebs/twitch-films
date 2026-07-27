import { describe, expect, it } from 'vitest'
import { assembleFilm } from './assemble'
import type { ArchiveItem } from './sources/archive'
import type { CinemetaMovie } from './sources/cinemeta'
import type { WikidataFilm } from './sources/wikidata'

function wd(over: Partial<WikidataFilm> = {}): WikidataFilm {
  return {
    id: 'Q41400',
    titleEn: 'Nosferatu',
    titleRu: 'Носферату',
    year: 1922,
    copyrightStatus: 'public-domain',
    imdbId: 'tt0013442',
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

function cinemeta(over: Partial<CinemetaMovie> = {}): CinemetaMovie {
  return {
    imdbId: 'tt0013442',
    name: 'Nosferatu: A Symphony of Horror',
    description: 'A vampire story.',
    posterUrl: 'https://images.metahub.space/poster/small/tt0013442/img',
    runtimeMin: 94,
    genres: ['horror'],
    imdbRating: 7.8,
    directors: ['F.W. Murnau'],
    cast: ['Max Schreck'],
    ...over,
  }
}

describe('assembleFilm', () => {
  it('собирает факты из трёх источников и считает вердикт', () => {
    const film = assembleFilm(wd(), new Map([['nosferatu', ia()]]), cinemeta())
    expect(film.verdict.tier).toBe('public-domain')
    expect(film.id).toBe('Q41400')
  })

  it('предпочитает длительность из Cinemeta', () => {
    const film = assembleFilm(wd({ durationMin: 80 }), new Map([['nosferatu', ia()]]), cinemeta())
    expect(film.runtimeMin).toBe(94)
  })

  it('падает на длительность Wikidata, когда Cinemeta её не дал', () => {
    const film = assembleFilm(
      wd({ durationMin: 80 }),
      new Map([['nosferatu', ia()]]),
      cinemeta({ runtimeMin: undefined }),
    )
    expect(film.runtimeMin).toBe(80)
  })

  it('падает на длительность Internet Archive, когда нет ни Cinemeta, ни Wikidata', () => {
    const film = assembleFilm(
      wd({ durationMin: undefined }),
      new Map([['nosferatu', ia({ runtimeMin: 81 })]]),
      cinemeta({ runtimeMin: undefined }),
    )
    expect(film.runtimeMin).toBe(81)
  })

  it('работает без Cinemeta вовсе — падает на Wikidata/Internet Archive', () => {
    const film = assembleFilm(
      wd({ durationMin: 80 }),
      new Map([['nosferatu', ia()]]),
      undefined,
    )
    expect(film.runtimeMin).toBe(80)
    expect(film.rating).toBeUndefined()
    expect(film.posterUrl).toBeUndefined()
  })

  it('берёт жанры из Cinemeta как нормализованные слаги, а не сырые метки Wikidata', () => {
    const film = assembleFilm(wd(), new Map([['nosferatu', ia()]]), cinemeta())
    expect(film.genres).toEqual(['horror'])
  })

  it('падает на жанры Wikidata, слагифицированные, когда Cinemeta их не дал', () => {
    const film = assembleFilm(
      wd({ genres: ['horror film', 'silent film'] }),
      new Map([['nosferatu', ia()]]),
      cinemeta({ genres: [] }),
    )
    expect(film.genres).toEqual(['horror-film', 'silent-film'])
  })

  it('собирает английское название и описание из Cinemeta, когда у Wikidata нет метки', () => {
    const film = assembleFilm(
      wd({ titleEn: 'Q41400', id: 'Q41400' }),
      new Map([['nosferatu', ia()]]),
      cinemeta({ name: 'Nosferatu: A Symphony of Horror' }),
    )
    expect(film.title.en).toBe('Nosferatu: A Symphony of Horror')
  })

  it('русское название остаётся только из Wikidata — Cinemeta его не даёт', () => {
    const film = assembleFilm(wd(), new Map([['nosferatu', ia()]]), cinemeta())
    expect(film.title.ru).toBe('Носферату')
  })

  it('отсутствие русского названия в Wikidata даёт undefined, а не пустую строку — JSON.stringify роняет такой ключ, UI падает на en', () => {
    const film = assembleFilm(
      wd({ titleRu: undefined }),
      new Map([['nosferatu', ia()]]),
      cinemeta(),
    )
    expect(film.title.ru).toBeUndefined()
    expect(film.title.ru).not.toBe('')
    expect(JSON.parse(JSON.stringify(film.title))).toEqual({ en: 'Nosferatu' })
  })

  it('уточняет немоту данными Internet Archive, когда Wikidata молчит', () => {
    const film = assembleFilm(
      wd({ isSilent: false, genres: [] }),
      new Map([['nosferatu', ia({ isSilent: true })]]),
      cinemeta(),
    )
    expect(film.isSilent).toBe(true)
  })

  it('не создаёт источник для недоступного элемента Internet Archive', () => {
    const film = assembleFilm(wd(), new Map(), cinemeta())
    expect(film.sources).toHaveLength(0)
    expect(film.verdict.tier).toBe('needs-check')
  })

  it('создаёт источники Commons и YouTube с правильными URL', () => {
    const film = assembleFilm(
      wd({ iaIds: [], commonsFiles: ['Nosferatu.webm'], ytIds: ['abc123'] }),
      new Map(),
      cinemeta(),
    )
    expect(film.sources.map((s) => s.kind)).toEqual(['wikimedia-commons', 'youtube'])
    expect(film.sources[0]!.url).toBe('https://commons.wikimedia.org/wiki/File:Nosferatu.webm')
    expect(film.sources[1]!.url).toBe('https://www.youtube.com/watch?v=abc123')
  })

  it('переносит статус копирайта из Wikidata в итоговые факты', () => {
    const film = assembleFilm(wd(), new Map([['nosferatu', ia()]]), cinemeta())
    expect(film.copyright.publicDomainIn).toContain('US')
    expect(film.copyright.wikidataStatus).toBe('public-domain')
  })

  it('для copyrighted-фильма не помечает public domain по регионам', () => {
    const film = assembleFilm(
      wd({ copyrightStatus: 'copyrighted', iaIds: [], commonsFiles: [], ytIds: [] }),
      new Map(),
      cinemeta(),
    )
    expect(film.copyright.wikidataStatus).toBe('copyrighted')
    expect(film.copyright.publicDomainIn).toEqual([])
    expect(film.verdict.tier).toBe('risk')
  })

  it('фильм без года не роняет сборку, а получает 0 и уезжает в жёлтый', () => {
    const film = assembleFilm(wd({ year: undefined }), new Map(), cinemeta())
    expect(film.year).toBe(0)
  })

  it('сохраняет постер как абсолютный URL и рейтинг IMDb из Cinemeta', () => {
    const film = assembleFilm(wd(), new Map([['nosferatu', ia()]]), cinemeta())
    expect(film.posterUrl).toBe('https://images.metahub.space/poster/small/tt0013442/img')
    expect(film.rating).toBe(7.8)
  })

  it('переносит IMDb id и актёрский состав из Cinemeta', () => {
    const film = assembleFilm(wd(), new Map([['nosferatu', ia()]]), cinemeta())
    expect(film.imdbId).toBe('tt0013442')
    expect(film.cast).toEqual([{ id: 'Max Schreck', name: 'Max Schreck' }])
  })
})

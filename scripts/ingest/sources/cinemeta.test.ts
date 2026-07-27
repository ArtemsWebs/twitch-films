import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MATURE_GENRES } from '@/domain/verdict/rules'
import {
  parseCinemetaMeta,
  parseCinemetaRating,
  parseCinemetaRuntime,
  type CinemetaResponse,
} from './cinemeta'

const fixture = JSON.parse(
  readFileSync(join(import.meta.dirname, '../fixtures/cinemeta-movie.json'), 'utf8'),
) as CinemetaResponse
const raw = fixture.meta!

describe('parseCinemetaMeta', () => {
  const movie = parseCinemetaMeta('tt0013442', raw)

  it('извлекает длительность из строки "89 min"', () => {
    expect(movie.runtimeMin).toBe(89)
  })

  it('нормализует жанры в нижний регистр без пробелов', () => {
    expect(movie.genres).toEqual(['fantasy', 'horror'])
  })

  it('сохраняет постер как абсолютный URL, а не path', () => {
    expect(movie.posterUrl).toBe('https://images.metahub.space/poster/small/tt0013442/img')
    expect(movie.posterUrl).toMatch(/^https?:\/\//)
  })

  it('парсит рейтинг IMDb из строки в число', () => {
    expect(movie.imdbRating).toBe(7.8)
  })

  it('берёт название, описание, режиссёров и актёров', () => {
    expect(movie.name).toBe('Nosferatu: A Symphony of Horror')
    expect(movie.description).toBe(
      "Vampire Count Orlok expresses interest in a new residence and real estate agent Hutter's wife.",
    )
    expect(movie.directors).toEqual(['F.W. Murnau'])
    expect(movie.cast).toEqual(['Max Schreck', 'Alexander Granach', 'Gustav von Wangenheim'])
  })

  it('genre "Horror" слагифицируется ровно в MATURE_GENRES фильм-домена', () => {
    // Проверено живым запросом: Cinemeta отдаёт "Horror" одним словом с большой
    // буквы. slugifyGenre приводит его к 'horror' — то же значение, что
    // domain/verdict/rules.ts ожидает в MATURE_GENRES. Если бы слаг не совпал,
    // matureRisk молчал бы на фильмах ужасов — фикс был бы здесь, в ingest,
    // а не в домене.
    expect(movie.genres).toContain('horror')
    expect(MATURE_GENRES).toContain('horror')
  })

  it('genre: null не роняет парсинг, даёт пустой массив', () => {
    expect(parseCinemetaMeta('tt0000502', { ...raw, genre: null }).genres).toEqual([])
  })

  it('отсутствие постера/описания/имени не роняет парсинг', () => {
    const bare = parseCinemetaMeta('tt0000000', {})
    expect(bare.posterUrl).toBeUndefined()
    expect(bare.description).toBeUndefined()
    expect(bare.name).toBeUndefined()
    expect(bare.genres).toEqual([])
    expect(bare.directors).toEqual([])
    expect(bare.cast).toEqual([])
  })
})

describe('parseCinemetaRuntime', () => {
  it('парсит "89 min" в 89', () => {
    expect(parseCinemetaRuntime('89 min')).toBe(89)
  })

  it('парсит трёхзначную длительность без другого формата — "175 min"', () => {
    // Проверено живым запросом на "Крёстном отце" (175 мин): Cinemeta не
    // переключается на "2 h 55 min" даже для длинных фильмов.
    expect(parseCinemetaRuntime('175 min')).toBe(175)
  })

  it('null и отсутствие поля дают undefined, а не NaN', () => {
    expect(parseCinemetaRuntime(null)).toBeUndefined()
    expect(parseCinemetaRuntime(undefined)).toBeUndefined()
  })

  it('неожиданный формат даёт undefined, а не NaN', () => {
    expect(parseCinemetaRuntime('1 h 29 min')).toBeUndefined()
    expect(parseCinemetaRuntime('unknown')).toBeUndefined()
    expect(parseCinemetaRuntime('')).toBeUndefined()
  })
})

describe('parseCinemetaRating', () => {
  it('парсит "7.8" в число', () => {
    expect(parseCinemetaRating('7.8')).toBe(7.8)
  })

  it('пустую строку считает отсутствующим рейтингом, а не нулём', () => {
    // Проверено живым запросом (tt0000502 "Bohemios"): imdbRating иногда "".
    // Number('') === 0 в JS — без явной проверки фильм без рейтинга обошёл бы
    // сортировку как худший.
    expect(parseCinemetaRating('')).toBeUndefined()
  })

  it('строку "0" тоже считает отсутствующим рейтингом', () => {
    expect(parseCinemetaRating('0')).toBeUndefined()
  })

  it('null и отсутствие поля дают undefined', () => {
    expect(parseCinemetaRating(null)).toBeUndefined()
    expect(parseCinemetaRating(undefined)).toBeUndefined()
  })
})

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseTmdbMovie, type TmdbMovieResponse } from './tmdb'

const raw = JSON.parse(
  readFileSync(join(import.meta.dirname, '../fixtures/tmdb-movie.json'), 'utf8'),
) as TmdbMovieResponse

describe('parseTmdbMovie', () => {
  const movie = parseTmdbMovie(raw)

  it('извлекает длительность — главную причину обращаться к TMDB', () => {
    expect(movie.runtimeMin).toBe(94)
  })

  it('нормализует жанры в нижний регистр без пробелов', () => {
    expect(movie.genres).toEqual(['horror', 'fantasy'])
  })

  it('сохраняет путь постера, а не полный URL', () => {
    expect(movie.posterPath).toBe('/lVaJEBrJKDF8MSKO7pKfPmZFbEG.jpg')
  })

  it('собирает рейтинги', () => {
    expect(movie.ratings).toEqual({ tmdb: 7.8, votes: 3200, popularity: 24.5 })
  })

  it('берёт оригинальное название и язык', () => {
    expect(movie.originalTitle).toBe('Nosferatu, eine Symphonie des Grauens')
    expect(movie.originalLanguage).toBe('de')
  })

  it('нулевую длительность считает отсутствующей, а не нулём', () => {
    expect(parseTmdbMovie({ ...raw, runtime: 0 }).runtimeMin).toBeUndefined()
  })

  it('обрабатывает отсутствие постера и жанров', () => {
    const bare = parseTmdbMovie({ ...raw, poster_path: null, genres: [] })
    expect(bare.posterPath).toBeUndefined()
    expect(bare.genres).toEqual([])
  })

  it('нулевые голоса не превращает в рейтинг', () => {
    const noVotes = parseTmdbMovie({ ...raw, vote_count: 0, vote_average: 0 })
    expect(noVotes.ratings.tmdb).toBeUndefined()
  })
})

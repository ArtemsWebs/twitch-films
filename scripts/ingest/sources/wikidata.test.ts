import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { groupWikidataRows, type SparqlResponse } from './wikidata'

const fixture = JSON.parse(
  readFileSync(join(import.meta.dirname, '../fixtures/wikidata-details.json'), 'utf8'),
) as SparqlResponse

describe('groupWikidataRows', () => {
  const rows = groupWikidataRows(fixture)
  const nosferatu = rows.find((r) => r.id === 'Q41400')!
  const notld = rows.find((r) => r.id === 'Q152105')!

  it('сворачивает несколько строк одного фильма в одну запись', () => {
    expect(rows).toHaveLength(2)
  })

  it('извлекает QID из URI сущности', () => {
    expect(rows.map((r) => r.id).sort()).toEqual(['Q152105', 'Q41400'])
  })

  it('собирает оба языка названия', () => {
    expect(nosferatu.titleEn).toBe('Nosferatu')
    expect(nosferatu.titleRu).toBe('Носферату, симфония ужаса')
  })

  it('оставляет русское название пустым, когда его нет', () => {
    expect(notld.titleRu).toBeUndefined()
  })

  it('накапливает все Internet Archive ID без дублей', () => {
    expect(nosferatu.iaIds).toEqual(['nosferatu', 'nosferatu_1922'])
  })

  it('накапливает YouTube ID', () => {
    expect(notld.ytIds).toEqual(['SNQlIQKPYFI'])
  })

  it('определяет немоту по жанру Q226730, а не по типу', () => {
    expect(nosferatu.isSilent).toBe(true)
    expect(notld.isSilent).toBe(false)
  })

  it('парсит числовые поля и IMDb id', () => {
    expect(nosferatu.year).toBe(1922)
    expect(nosferatu.imdbId).toBe('tt0013442')
    expect(nosferatu.durationMin).toBe(94)
  })

  it('оставляет длительность пустой, когда её нет — её потом даст Cinemeta', () => {
    expect(notld.durationMin).toBeUndefined()
  })

  it('не дублирует режиссёров, жанры и страны', () => {
    expect(nosferatu.directors).toEqual(['F. W. Murnau'])
    expect(nosferatu.countries).toEqual(['DE'])
    expect(nosferatu.genres.sort()).toEqual(['horror film', 'silent film'])
  })
})

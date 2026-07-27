import { describe, expect, it } from 'vitest'
import type { CatalogEntry } from '../film/types'
import { applyFilters, sortEntries } from './apply'
import { EMPTY_FILTERS } from './types'

function entry(over: Partial<CatalogEntry> = {}): CatalogEntry {
  return {
    id: 'Q1',
    title: { en: 'Nosferatu', ru: 'Носферату' },
    year: 1922,
    runtimeMin: 94,
    genres: ['horror'],
    isSilent: true,
    audioLicenseKnown: false,
    tier: 'public-domain',
    sourceKinds: ['internet-archive'],
    rating: 7.9,
    popularity: 12,
    directorName: 'F. W. Murnau',
    ...over,
  }
}

describe('applyFilters', () => {
  it('пустые фильтры ничего не отсекают', () => {
    const list = [entry(), entry({ id: 'Q2', tier: 'blocked' })]
    expect(applyFilters(list, EMPTY_FILTERS)).toHaveLength(2)
  })

  it('фильтрует по тиру', () => {
    const list = [entry({ tier: 'public-domain' }), entry({ id: 'Q2', tier: 'needs-check' })]
    const out = applyFilters(list, { ...EMPTY_FILTERS, tiers: ['public-domain'] })
    expect(out.map((e) => e.id)).toEqual(['Q1'])
  })

  it('принимает несколько тиров как ИЛИ', () => {
    const list = [
      entry({ tier: 'public-domain' }),
      entry({ id: 'Q2', tier: 'needs-check' }),
      entry({ id: 'Q3', tier: 'blocked' }),
    ]
    const out = applyFilters(list, { ...EMPTY_FILTERS, tiers: ['public-domain', 'needs-check'] })
    expect(out.map((e) => e.id)).toEqual(['Q1', 'Q2'])
  })

  it('фильтрует немые', () => {
    const list = [entry({ isSilent: true }), entry({ id: 'Q2', isSilent: false })]
    expect(applyFilters(list, { ...EMPTY_FILTERS, sound: 'silent' })).toHaveLength(1)
    expect(applyFilters(list, { ...EMPTY_FILTERS, sound: 'sound' })).toHaveLength(1)
  })

  it('фильтрует по подтверждённой лицензии дорожки', () => {
    const list = [
      entry({ audioLicenseKnown: false }),
      entry({ id: 'Q2', audioLicenseKnown: true }),
    ]
    const out = applyFilters(list, { ...EMPTY_FILTERS, audioLicenseKnownOnly: true })
    expect(out.map((e) => e.id)).toEqual(['Q2'])
  })

  it('фильтрует по длительности включительно по границам', () => {
    const list = [
      entry({ runtimeMin: 60 }),
      entry({ id: 'Q2', runtimeMin: 90 }),
      entry({ id: 'Q3', runtimeMin: 150 }),
    ]
    const out = applyFilters(list, { ...EMPTY_FILTERS, runtimeMax: 90 })
    expect(out.map((e) => e.id)).toEqual(['Q1', 'Q2'])
  })

  it('не отбрасывает фильмы без длительности, когда фильтр по длительности не задан', () => {
    const list = [entry({ runtimeMin: undefined })]
    expect(applyFilters(list, EMPTY_FILTERS)).toHaveLength(1)
  })

  it('отбрасывает фильмы без длительности, когда фильтр по длительности задан', () => {
    const list = [entry({ runtimeMin: undefined })]
    expect(applyFilters(list, { ...EMPTY_FILTERS, runtimeMax: 90 })).toHaveLength(0)
  })

  it('фильтрует по жанру как ИЛИ', () => {
    const list = [entry({ genres: ['horror'] }), entry({ id: 'Q2', genres: ['comedy'] })]
    const out = applyFilters(list, { ...EMPTY_FILTERS, genres: ['comedy', 'drama'] })
    expect(out.map((e) => e.id)).toEqual(['Q2'])
  })

  it('фильтрует по диапазону лет', () => {
    const list = [entry({ year: 1922 }), entry({ id: 'Q2', year: 1968 })]
    const out = applyFilters(list, { ...EMPTY_FILTERS, yearFrom: 1930, yearTo: 1970 })
    expect(out.map((e) => e.id)).toEqual(['Q2'])
  })

  it('фильтрует по типу источника', () => {
    const list = [
      entry({ sourceKinds: ['internet-archive'] }),
      entry({ id: 'Q2', sourceKinds: ['youtube'] }),
    ]
    const out = applyFilters(list, { ...EMPTY_FILTERS, sourceKinds: ['youtube'] })
    expect(out.map((e) => e.id)).toEqual(['Q2'])
  })

  it('ищет по обоим языкам названия без учёта регистра', () => {
    const list = [entry()]
    expect(applyFilters(list, { ...EMPTY_FILTERS, query: 'nosfer' })).toHaveLength(1)
    expect(applyFilters(list, { ...EMPTY_FILTERS, query: 'НОСФЕР' })).toHaveLength(1)
    expect(applyFilters(list, { ...EMPTY_FILTERS, query: 'метрополис' })).toHaveLength(0)
  })

  it('ищет по режиссёру', () => {
    expect(applyFilters([entry()], { ...EMPTY_FILTERS, query: 'murnau' })).toHaveLength(1)
  })

  it('комбинирует фильтры как И', () => {
    const list = [
      entry({ tier: 'public-domain', isSilent: true, runtimeMin: 80 }),
      entry({ id: 'Q2', tier: 'public-domain', isSilent: false, runtimeMin: 80 }),
      entry({ id: 'Q3', tier: 'needs-check', isSilent: true, runtimeMin: 80 }),
    ]
    const out = applyFilters(list, {
      ...EMPTY_FILTERS,
      tiers: ['public-domain'],
      sound: 'silent',
      runtimeMax: 90,
    })
    expect(out.map((e) => e.id)).toEqual(['Q1'])
  })
})

describe('sortEntries', () => {
  it('сортирует по году по возрастанию', () => {
    const list = [entry({ id: 'Q2', year: 1968 }), entry({ year: 1922 })]
    expect(sortEntries(list, 'year', 'asc').map((e) => e.id)).toEqual(['Q1', 'Q2'])
  })

  it('сортирует по рейтингу по убыванию', () => {
    const list = [entry({ rating: 5 }), entry({ id: 'Q2', rating: 9 })]
    expect(sortEntries(list, 'rating', 'desc').map((e) => e.id)).toEqual(['Q2', 'Q1'])
  })

  it('всегда кладёт записи без значения в конец, независимо от направления', () => {
    const list = [entry({ id: 'Q1', rating: undefined }), entry({ id: 'Q2', rating: 5 })]
    expect(sortEntries(list, 'rating', 'desc').map((e) => e.id)).toEqual(['Q2', 'Q1'])
    expect(sortEntries(list, 'rating', 'asc').map((e) => e.id)).toEqual(['Q2', 'Q1'])
  })

  it('не мутирует входной массив', () => {
    const list = [entry({ id: 'Q2', year: 1968 }), entry({ year: 1922 })]
    sortEntries(list, 'year', 'asc')
    expect(list.map((e) => e.id)).toEqual(['Q2', 'Q1'])
  })
})

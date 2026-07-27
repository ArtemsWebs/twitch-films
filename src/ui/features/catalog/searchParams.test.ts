import { describe, expect, it } from 'vitest'
import { EMPTY_FILTERS, type FilterState } from '@/domain/filters/types'
import { filtersToSearch, searchToFilters, validateSearch } from './searchParams'

describe('searchToFilters', () => {
  it('пустой search даёт пустые фильтры', () => {
    expect(searchToFilters({})).toEqual(EMPTY_FILTERS)
  })

  it('читает тиры из строки через запятую', () => {
    expect(searchToFilters({ tier: 'public-domain,needs-check' }).tiers).toEqual([
      'public-domain',
      'needs-check',
    ])
  })

  it('игнорирует мусорные тиры вместо падения', () => {
    expect(searchToFilters({ tier: 'public-domain,purple' }).tiers).toEqual(['public-domain'])
  })

  it('читает все пять тиров', () => {
    const tiers = 'public-domain,needs-check,no-bans-recorded,risk,blocked'
    expect(searchToFilters({ tier: tiers }).tiers).toEqual([
      'public-domain',
      'needs-check',
      'no-bans-recorded',
      'risk',
      'blocked',
    ])
  })

  it('читает звук и валидирует значение', () => {
    expect(searchToFilters({ sound: 'silent' }).sound).toBe('silent')
    expect(searchToFilters({ sound: 'ерунда' }).sound).toBe('any')
  })

  it('читает числовые границы', () => {
    const f = searchToFilters({ rtMax: '90', yFrom: '1920', yTo: '1960' })
    expect(f.runtimeMax).toBe(90)
    expect(f.yearFrom).toBe(1920)
    expect(f.yearTo).toBe(1960)
  })

  it('игнорирует нечисловые границы', () => {
    expect(searchToFilters({ rtMax: 'много' }).runtimeMax).toBeUndefined()
  })

  it('читает флаг подтверждённой лицензии дорожки', () => {
    expect(searchToFilters({ audioKnown: '1' }).audioLicenseKnownOnly).toBe(true)
    expect(searchToFilters({}).audioLicenseKnownOnly).toBe(false)
  })
})

describe('filtersToSearch', () => {
  it('пустые фильтры дают пустой search — URL не засоряется', () => {
    expect(filtersToSearch(EMPTY_FILTERS)).toEqual({})
  })

  it('пишет только заданные поля', () => {
    const search = filtersToSearch({
      ...EMPTY_FILTERS,
      tiers: ['public-domain'],
      sound: 'silent',
      runtimeMax: 90,
    })
    expect(search).toEqual({ tier: 'public-domain', sound: 'silent', rtMax: '90' })
  })

  it('обратимо: фильтры → search → фильтры', () => {
    // Тип указан явно: без него `as const` дал бы readonly-массивы,
    // которые не присваиваются в FilterState.
    const original: FilterState = {
      ...EMPTY_FILTERS,
      tiers: ['public-domain', 'needs-check'],
      sound: 'silent',
      audioLicenseKnownOnly: true,
      runtimeMin: 30,
      runtimeMax: 90,
      genres: ['horror', 'comedy'],
      yearFrom: 1920,
      yearTo: 1960,
      sourceKinds: ['internet-archive'],
      query: 'nosferatu',
    }
    expect(searchToFilters(filtersToSearch(original))).toEqual(original)
  })
})

describe('validateSearch', () => {
  it('пропускает неизвестные ключи, не роняя роутер', () => {
    expect(validateSearch({ utm_source: 'twitter', tier: 'public-domain' })).toMatchObject({
      tier: 'public-domain',
    })
  })

  it('приводит нестроковые значения к строкам', () => {
    expect(validateSearch({ rtMax: 90 })).toEqual({ rtMax: '90' })
  })
})

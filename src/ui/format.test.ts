import { describe, expect, it } from 'vitest'
import { formatRuntime, posterSrc } from './format'

describe('formatRuntime', () => {
  it('форматирует минуты по-русски', () => {
    expect(formatRuntime(94, 'ru')).toBe('94 мин')
  })

  it('форматирует минуты по-английски', () => {
    expect(formatRuntime(94, 'en')).toBe('94 min')
  })

  it('отдаёт прочерк, когда длительность неизвестна', () => {
    expect(formatRuntime(undefined, 'ru')).toBe('—')
  })
})

describe('posterSrc', () => {
  it('отдаёт абсолютный URL без изменений', () => {
    expect(posterSrc('https://images.metahub.space/poster/small/tt0013442/img')).toBe(
      'https://images.metahub.space/poster/small/tt0013442/img',
    )
  })

  it('отдаёт null без постера — вызывающий покажет заглушку', () => {
    expect(posterSrc(undefined)).toBeNull()
  })
})

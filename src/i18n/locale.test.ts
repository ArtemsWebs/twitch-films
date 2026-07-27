import { describe, expect, it } from 'vitest'
import { detectLocale, resolveLang, resolveRegion } from './locale'

describe('resolveRegion', () => {
  it('выводит страну из таймзоны', () => {
    expect(resolveRegion('Europe/Moscow')).toBe('RU')
    expect(resolveRegion('America/Los_Angeles')).toBe('US')
    expect(resolveRegion('Europe/Berlin')).toBe('DE')
  })

  it('падает в US на неизвестной зоне — самый консервативный выбор', () => {
    expect(resolveRegion('Antarctica/Troll')).toBe('US')
    expect(resolveRegion('')).toBe('US')
  })
})

describe('resolveLang', () => {
  it('берёт ru для русской локали браузера', () => {
    expect(resolveLang(['ru-RU', 'en-US'])).toBe('ru')
    expect(resolveLang(['ru'])).toBe('ru')
  })

  it('берёт en для английской', () => {
    expect(resolveLang(['en-GB'])).toBe('en')
  })

  it('падает в en для неподдерживаемого языка', () => {
    expect(resolveLang(['de-DE', 'fr-FR'])).toBe('en')
  })

  it('берёт первый поддерживаемый язык из списка, а не первый вообще', () => {
    expect(resolveLang(['de-DE', 'ru-RU'])).toBe('ru')
  })

  it('падает в en на пустом списке', () => {
    expect(resolveLang([])).toBe('en')
  })
})

describe('detectLocale', () => {
  it('собирает язык и регион из окружения', () => {
    expect(detectLocale({ timeZone: 'Europe/Moscow', languages: ['ru-RU'], stored: null }))
      .toEqual({ lang: 'ru', region: 'RU' })
  })

  it('сохранённый выбор побеждает автоопределение', () => {
    const locale = detectLocale({
      timeZone: 'Europe/Moscow',
      languages: ['ru-RU'],
      stored: { lang: 'en', region: 'US' },
    })
    expect(locale).toEqual({ lang: 'en', region: 'US' })
  })

  it('частично сохранённый выбор перекрывает только своё поле', () => {
    const locale = detectLocale({
      timeZone: 'Europe/Moscow',
      languages: ['ru-RU'],
      stored: { lang: 'en' },
    })
    expect(locale).toEqual({ lang: 'en', region: 'RU' })
  })

  it('язык и регион независимы: английский интерфейс при российском регионе', () => {
    expect(detectLocale({ timeZone: 'Europe/Moscow', languages: ['en-US'], stored: null }))
      .toEqual({ lang: 'en', region: 'RU' })
  })
})

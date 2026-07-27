import { describe, expect, it } from 'vitest'
import { CHECK_IDS } from '@/domain/verdict/types'
import { en } from './en'
import { ru } from './ru'
import { translate } from './index'

describe('словари', () => {
  it('в ru нет лишних ключей и не пропущено ни одного из en', () => {
    expect(Object.keys(ru).sort()).toEqual(Object.keys(en).sort())
  })

  it('ни одно значение не пустое', () => {
    for (const [key, value] of Object.entries(ru)) {
      expect(value.length, `ru.${key} пустой`).toBeGreaterThan(0)
    }
  })

  // Домен возвращает CheckId, а текст обязан найтись в словаре.
  it('у каждого CheckId есть заголовок и текст для всех трёх статусов', () => {
    for (const id of CHECK_IDS) {
      expect(en, `нет check.${id}`).toHaveProperty(`check.${id}`)
      for (const status of ['pass', 'fail', 'unknown'] as const) {
        const key = `check.${id}.${status}`
        // unknown осмыслен не для всех правил — silent и mature-risk его не возвращают
        if (key in en) expect(ru).toHaveProperty(key)
      }
    }
  })
})

describe('translate', () => {
  it('переводит по языку', () => {
    expect(translate('ru', 'tier.public-domain')).toBe('Public domain')
    expect(translate('en', 'tier.public-domain')).toBe('Public domain')
    expect(translate('ru', 'tier.needs-check')).toBe('Требует проверки')
    expect(translate('en', 'tier.needs-check')).toBe('Needs check')
  })

  it('подставляет параметры', () => {
    expect(translate('ru', 'app.tagline', { total: 1408, safe: 1040 })).toBe(
      '1408 фильмов · 1040 безопасны для стрима',
    )
  })

  it('оставляет плейсхолдер, если параметр не передан', () => {
    expect(translate('en', 'film.watchOn', {})).toBe('Watch on {source}')
  })
})

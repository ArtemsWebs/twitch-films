import { describe, expect, it } from 'vitest'
import type { AggressiveRightsholder } from './rightsholders'
import {
  AGGRESSIVE_RIGHTSHOLDERS,
  isAggressiveRightsholder,
  matchesRightsholder,
  normalizeCompanyName,
} from './rightsholders'

// Фикстура для проверки самого алгоритма нормализации — намеренно отдельная
// от боевого списка, чтобы тест алгоритма не ломался при правках данных.
const WARNER_TEST_ENTRY: AggressiveRightsholder = {
  id: 'warner-bros-test-fixture',
  name: 'Warner Bros.',
  aliases: ['Warner Bros. Pictures', 'Warner Bros. Entertainment Inc.', 'WarnerMedia'],
  sourceUrls: ['https://example.invalid/test-fixture-not-a-real-source'],
}

describe('normalizeCompanyName', () => {
  it('приводит к одной форме варианты Warner Bros из work order', () => {
    const variants = ['Warner Bros. Pictures', 'Warner Bros. Entertainment Inc.', 'WarnerMedia']
    const normalized = variants.map(normalizeCompanyName)
    // WarnerMedia сокращается до одного слова «warner» — это ожидаемо, поэтому
    // matchesRightsholder ниже матчит по includes(), а не по точному равенству.
    expect(normalized[0]).toBe('warner bros')
    expect(normalized[1]).toBe('warner bros')
    expect(normalized[2]).toBe('warner')
  })

  it('убирает пунктуацию и юридические суффиксы', () => {
    expect(normalizeCompanyName('Pixar Animation Studios')).toBe('pixar')
    expect(normalizeCompanyName('Marvel Studios, LLC')).toBe('marvel')
  })

  it('регистронезависимо', () => {
    expect(normalizeCompanyName('DISNEY')).toBe(normalizeCompanyName('disney'))
  })
})

describe('matchesRightsholder', () => {
  it('матчит все три варианта Warner Bros из work order на одну запись', () => {
    expect(matchesRightsholder('Warner Bros. Pictures', WARNER_TEST_ENTRY)).toBe(true)
    expect(matchesRightsholder('Warner Bros. Entertainment Inc.', WARNER_TEST_ENTRY)).toBe(true)
    expect(matchesRightsholder('WarnerMedia', WARNER_TEST_ENTRY)).toBe(true)
  })

  it('не матчит несвязанную компанию', () => {
    expect(matchesRightsholder('Studio Ghibli', WARNER_TEST_ENTRY)).toBe(false)
  })

  it('не матчит слишком короткие обрывки имени — защита от шумных совпадений', () => {
    expect(matchesRightsholder('Co', WARNER_TEST_ENTRY)).toBe(false)
  })
})

describe('AGGRESSIVE_RIGHTSHOLDERS (боевой список)', () => {
  it('каждая запись имеет хотя бы один валидный источник', () => {
    for (const rh of AGGRESSIVE_RIGHTSHOLDERS) {
      expect(rh.sourceUrls.length, `${rh.id} без источника`).toBeGreaterThan(0)
      for (const url of rh.sourceUrls) {
        expect(url, `${rh.id}: невалидный источник`).toMatch(/^https?:\/\//)
      }
    }
  })

  it('распознаёт варианты имени Warner Bros — подтверждён двумя случаями', () => {
    expect(isAggressiveRightsholder(['Warner Bros. Pictures'])).toBe(true)
    expect(isAggressiveRightsholder(['Warner Bros. Entertainment Inc.'])).toBe(true)
    expect(isAggressiveRightsholder(['New Line Cinema'])).toBe(true)
  })

  it('распознаёт варианты имени Disney, встречающиеся в источниках данных', () => {
    expect(isAggressiveRightsholder(['Walt Disney Pictures'])).toBe(true)
    expect(isAggressiveRightsholder(['Marvel Studios'])).toBe(true)
    expect(isAggressiveRightsholder(['Lucasfilm Ltd.'])).toBe(true)
  })

  it('распознаёт варианты имени Paramount/Nickelodeon', () => {
    expect(isAggressiveRightsholder(['Nickelodeon Animation Studio'])).toBe(true)
    expect(isAggressiveRightsholder(['ViacomCBS'])).toBe(true)
  })

  it('не считает произвольную студию агрессивным правообладателем', () => {
    expect(isAggressiveRightsholder(['Studio Ghibli'])).toBe(false)
    expect(isAggressiveRightsholder([])).toBe(false)
  })
})

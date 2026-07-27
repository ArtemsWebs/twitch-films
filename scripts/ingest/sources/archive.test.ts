import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseArchiveItem, parseRuntimeToMinutes, type ArchiveItemResponse } from './archive'

function fixture(name: string): ArchiveItemResponse {
  return JSON.parse(
    readFileSync(join(import.meta.dirname, `../fixtures/${name}.json`), 'utf8'),
  ) as ArchiveItemResponse
}

describe('parseRuntimeToMinutes', () => {
  it('разбирает формат часы:минуты:секунды', () => {
    expect(parseRuntimeToMinutes('1:21:29')).toBe(81)
  })

  it('разбирает формат минуты:секунды', () => {
    expect(parseRuntimeToMinutes('79:12')).toBe(79)
  })

  it('округляет секунды к ближайшей минуте', () => {
    expect(parseRuntimeToMinutes('0:01:40')).toBe(2)
    expect(parseRuntimeToMinutes('0:01:20')).toBe(1)
  })

  it('возвращает undefined на мусоре, а не NaN', () => {
    expect(parseRuntimeToMinutes('')).toBeUndefined()
    expect(parseRuntimeToMinutes('около двух часов')).toBeUndefined()
    expect(parseRuntimeToMinutes(undefined)).toBeUndefined()
  })
})

describe('parseArchiveItem', () => {
  it('распознаёт Public Domain Mark 1.0 как PD-лицензию видео', () => {
    const item = parseArchiveItem('CandlelightInAlgeria', fixture('archive-item'))!
    expect(item.videoLicense).toBe('pd-mark-1.0')
  })

  it('лицензию звука не выставляет никогда — такого поля в схеме IA нет', () => {
    const item = parseArchiveItem('CandlelightInAlgeria', fixture('archive-item'))!
    expect(item.audioLicense).toBe('unknown')
  })

  it('читает признак немоты из поля sound', () => {
    const item = parseArchiveItem('CandlelightInAlgeria', fixture('archive-item'))!
    expect(item.isSilent).toBe(false)
  })

  it('распознаёт silent в поле sound', () => {
    const raw = fixture('archive-item')
    raw.metadata!.sound = 'silent'
    expect(parseArchiveItem('x', raw)!.isSilent).toBe(true)
  })

  it('извлекает длительность из строки runtime', () => {
    const item = parseArchiveItem('CandlelightInAlgeria', fixture('archive-item'))!
    expect(item.runtimeMin).toBe(81)
  })

  it('собирает корректный URL страницы элемента', () => {
    const item = parseArchiveItem('CandlelightInAlgeria', fixture('archive-item'))!
    expect(item.url).toBe('https://archive.org/details/CandlelightInAlgeria')
  })

  it('находит только видеофайлы и игнорирует превью', () => {
    const item = parseArchiveItem('CandlelightInAlgeria', fixture('archive-item'))!
    expect(item.videoFiles).toHaveLength(1)
    expect(item.videoFiles[0]!.name).toBe('CandlelightInAlgeria.mp4')
  })

  // Без этого в каталог попадёт битая ссылка.
  it('отбрасывает недоступные элементы с is_dark', () => {
    expect(parseArchiveItem('dark-one', fixture('archive-dark'))).toBeNull()
  })

  it('отбрасывает элементы без видеофайлов', () => {
    const raw = fixture('archive-item')
    raw.files = [{ name: 'a.gif', format: 'Animated GIF', source: 'derivative' }]
    expect(parseArchiveItem('x', raw)).toBeNull()
  })

  it('распознаёт CC0 и неизвестную лицензию по-разному', () => {
    const cc0 = fixture('archive-item')
    cc0.metadata!.licenseurl = 'http://creativecommons.org/publicdomain/zero/1.0/'
    expect(parseArchiveItem('x', cc0)!.videoLicense).toBe('cc0')

    const none = fixture('archive-item')
    delete none.metadata!.licenseurl
    expect(parseArchiveItem('x', none)!.videoLicense).toBeUndefined()

    const by = fixture('archive-item')
    by.metadata!.licenseurl = 'https://creativecommons.org/licenses/by/4.0/'
    expect(parseArchiveItem('x', by)!.videoLicense).toBe('cc-by')
  })
})

import { describe, expect, it } from 'vitest'
import { evaluateVerdict } from './evaluate'
import { makeFacts } from '@/testing/factories'

const US = { region: 'US' }

describe('evaluateVerdict', () => {
  it('зелёный: PD, есть источник, PD-лицензия видео, фильм немой', () => {
    expect(evaluateVerdict(makeFacts(), US).tier).toBe('green')
  })

  it('зелёный: звуковой фильм с явной PD-лицензией на дорожку', () => {
    const facts = makeFacts({
      isSilent: false,
      sources: [
        {
          kind: 'internet-archive',
          url: 'u',
          videoLicense: 'pd-mark-1.0',
          audioLicense: 'cc0',
        },
      ],
    })
    expect(evaluateVerdict(facts, US).tier).toBe('green')
  })

  it('красный: копирайт активен', () => {
    const facts = makeFacts({
      copyright: {
        wikidataStatus: 'copyrighted',
        publicDomainIn: [],
        onWikipediaPdList: false,
      },
    })
    expect(evaluateVerdict(facts, US).tier).toBe('red')
  })

  it('жёлтый: звуковой фильм с неизвестной лицензией дорожки', () => {
    const facts = makeFacts({
      isSilent: false,
      sources: [{ kind: 'internet-archive', url: 'u', videoLicense: 'pd-mark-1.0' }],
    })
    expect(evaluateVerdict(facts, US).tier).toBe('yellow')
  })

  it('жёлтый: лицензия видео не указана', () => {
    const facts = makeFacts({ sources: [{ kind: 'internet-archive', url: 'u' }] })
    expect(evaluateVerdict(facts, US).tier).toBe('yellow')
  })

  it('жёлтый: нет воспроизводимого источника', () => {
    expect(evaluateVerdict(makeFacts({ sources: [] }), US).tier).toBe('yellow')
  })

  // ЭТО ГЛАВНОЕ ПРАВИЛО БЕЗОПАСНОСТИ ПРОДУКТА
  it('НИКОГДА не даёт зелёный на неполных данных: unknown тянет в жёлтый, не в зелёный', () => {
    const facts = makeFacts({
      copyright: { publicDomainIn: [], onWikipediaPdList: false },
    })
    const verdict = evaluateVerdict(facts, US)
    expect(verdict.tier).toBe('yellow')
    expect(verdict.tier).not.toBe('green')
  })

  it('неизвестный статус копирайта даёт жёлтый, а не красный', () => {
    const facts = makeFacts({
      copyright: { publicDomainIn: [], onWikipediaPdList: false },
    })
    expect(evaluateVerdict(facts, US).tier).toBe('yellow')
  })

  it('mature-risk не меняет тир — это не про копирайт', () => {
    const facts = makeFacts({ genres: ['horror'] })
    const verdict = evaluateVerdict(facts, US)
    expect(verdict.tier).toBe('green')
    expect(verdict.checks.find((c) => c.id === 'mature-risk')?.status).toBe('fail')
  })

  it('pd-in-region не меняет тир: тир считается по праву США', () => {
    const ru = evaluateVerdict(makeFacts(), { region: 'RU' })
    expect(ru.tier).toBe('green')
    expect(ru.checks.find((c) => c.id === 'pd-in-region')?.status).toBe('fail')
  })

  it('всегда возвращает все семь проверок в стабильном порядке', () => {
    const verdict = evaluateVerdict(makeFacts(), US)
    expect(verdict.checks.map((c) => c.id)).toEqual([
      'copyright-expired',
      'playable-source',
      'video-license',
      'audio-license',
      'silent',
      'pd-in-region',
      'mature-risk',
    ])
  })
})

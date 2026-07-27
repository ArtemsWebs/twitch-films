import { describe, expect, it } from 'vitest'
import type { Incident } from '@/domain/incidents/types'
import { evaluateVerdict } from './evaluate'
import type { VerdictContext } from './types'
import { makeFacts } from '@/testing/factories'

const US = (over: Partial<VerdictContext> = {}): VerdictContext => ({
  region: 'US',
  incidents: [],
  isAggressiveRightsholder: false,
  ...over,
})

function filmIncident(over: Partial<Incident> = {}): Incident {
  return {
    id: 'inc-1',
    scope: { kind: 'film', imdbId: 'tt0000001' },
    what: 'dmca-strike',
    date: '2022-01-01',
    summaryId: 'incident.test',
    sourceUrl: 'https://example.invalid/source',
    sourceKind: 'news-outlet',
    ...over,
  }
}

describe('evaluateVerdict', () => {
  describe('public-domain (копирайт истёк и всё известно)', () => {
    it('немой фильм, PD, есть источник, PD-лицензия видео', () => {
      expect(evaluateVerdict(makeFacts(), US()).tier).toBe('public-domain')
    })

    it('звуковой фильм с явной PD-лицензией на дорожку', () => {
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
      expect(evaluateVerdict(facts, US()).tier).toBe('public-domain')
    })
  })

  describe('needs-check (копирайт истёк, но что-то неизвестно)', () => {
    it('звуковой фильм с неизвестной лицензией дорожки', () => {
      const facts = makeFacts({
        isSilent: false,
        sources: [{ kind: 'internet-archive', url: 'u', videoLicense: 'pd-mark-1.0' }],
      })
      expect(evaluateVerdict(facts, US()).tier).toBe('needs-check')
    })

    it('лицензия видео не указана', () => {
      const facts = makeFacts({ sources: [{ kind: 'internet-archive', url: 'u' }] })
      expect(evaluateVerdict(facts, US()).tier).toBe('needs-check')
    })

    it('нет воспроизводимого источника', () => {
      expect(evaluateVerdict(makeFacts({ sources: [] }), US()).tier).toBe('needs-check')
    })
  })

  describe('копирайт активен или неизвестен: blocked / risk / no-bans-recorded', () => {
    const activeCopyright = makeFacts({
      copyright: {
        wikidataStatus: 'copyrighted' as const,
        publicDomainIn: [],
        publishedYear: 2015,
        onWikipediaPdList: false,
      },
    })

    it('агрессивный правообладатель → blocked, даже без инцидентов по фильму', () => {
      const verdict = evaluateVerdict(activeCopyright, US({ isAggressiveRightsholder: true }))
      expect(verdict.tier).toBe('blocked')
    })

    it('инцидент со scope film → blocked, даже без флага агрессивного правообладателя', () => {
      const verdict = evaluateVerdict(
        activeCopyright,
        US({ incidents: [filmIncident()], isAggressiveRightsholder: false }),
      )
      expect(verdict.tier).toBe('blocked')
    })

    it('инцидент по франшизе (не по фильму) без агрессивного правообладателя → risk', () => {
      const franchiseIncident = filmIncident({
        scope: { kind: 'franchise', name: 'Some Franchise' },
      })
      const verdict = evaluateVerdict(activeCopyright, US({ incidents: [franchiseIncident] }))
      expect(verdict.tier).toBe('risk')
    })

    it('инцидент по правообладателю (не по фильму) → risk', () => {
      const rightsholderIncident = filmIncident({
        scope: { kind: 'rightsholder', name: 'Some Studio' },
      })
      const verdict = evaluateVerdict(activeCopyright, US({ incidents: [rightsholderIncident] }))
      expect(verdict.tier).toBe('risk')
    })

    it('ни инцидентов, ни агрессивного правообладателя → no-bans-recorded', () => {
      expect(evaluateVerdict(activeCopyright, US()).tier).toBe('no-bans-recorded')
    })

    it('copyrightExpiresYear = publishedYear + 95', () => {
      const verdict = evaluateVerdict(activeCopyright, US())
      expect(verdict.copyrightExpiresYear).toBe(2015 + 95)
    })

    it('copyrightExpiresYear отсутствует, когда год публикации неизвестен', () => {
      const noYear = makeFacts({
        copyright: {
          wikidataStatus: 'copyrighted' as const,
          publicDomainIn: [],
          publishedYear: undefined,
          onWikipediaPdList: false,
        },
      })
      expect(evaluateVerdict(noYear, US()).copyrightExpiresYear).toBeUndefined()
    })
  })

  // ЭТО ГЛАВНОЕ ПРАВИЛО БЕЗОПАСНОСТИ ПРОДУКТА
  describe('главное правило безопасности', () => {
    it('unknown статус копирайта НИКОГДА не даёт public-domain', () => {
      const facts = makeFacts({
        copyright: { publicDomainIn: [], onWikipediaPdList: false },
      })
      const verdict = evaluateVerdict(facts, US())
      expect(verdict.tier).not.toBe('public-domain')
    })

    it('unknown статус копирайта — худший случай no-bans-recorded, не блокировка на пустом месте', () => {
      const facts = makeFacts({
        copyright: { publicDomainIn: [], onWikipediaPdList: false },
      })
      expect(evaluateVerdict(facts, US()).tier).toBe('no-bans-recorded')
    })

    it('copyrightExpiresYear на public-domain и needs-check не выставляется — число там не имеет смысла', () => {
      expect(evaluateVerdict(makeFacts(), US()).copyrightExpiresYear).toBeUndefined()
      const needsCheck = makeFacts({ sources: [] })
      expect(evaluateVerdict(needsCheck, US()).copyrightExpiresYear).toBeUndefined()
    })
  })

  describe('no-bans-recorded достижим только при активном копирайте', () => {
    it('никогда не выдаётся для фильма с истёкшим копирайтом', () => {
      // makeFacts() — заведомо PD-фильм; какие бы инциденты/флаги ни пришли в
      // контексте, copyright-expired проходит и композиция уходит в верхнюю
      // ветку (public-domain/needs-check), а не в no-bans-recorded.
      const verdict = evaluateVerdict(
        makeFacts(),
        US({ isAggressiveRightsholder: false, incidents: [] }),
      )
      expect(verdict.tier).not.toBe('no-bans-recorded')
    })
  })

  it('mature-risk не меняет тир — это не про копирайт', () => {
    const facts = makeFacts({ genres: ['horror'] })
    const verdict = evaluateVerdict(facts, US())
    expect(verdict.tier).toBe('public-domain')
    expect(verdict.checks.find((c) => c.id === 'mature-risk')?.status).toBe('fail')
  })

  it('pd-in-region не меняет тир: тир считается по праву США', () => {
    const ru = evaluateVerdict(makeFacts(), US({ region: 'RU' }))
    expect(ru.tier).toBe('public-domain')
    expect(ru.checks.find((c) => c.id === 'pd-in-region')?.status).toBe('fail')
  })

  it('всегда возвращает все семь проверок в стабильном порядке', () => {
    const verdict = evaluateVerdict(makeFacts(), US())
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

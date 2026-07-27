import { describe, expect, it } from 'vitest'
import {
  copyrightExpired,
  hasPlayableSource,
  videoLicenseExplicit,
  audioLicenseKnown,
  silent,
  pdInRegion,
  matureRisk,
  isPublicDomainLicense,
  PD_LICENSES,
} from './rules'
import { makeFacts } from '@/testing/factories'

describe('copyrightExpired', () => {
  it('проходит, когда Wikidata говорит public-domain', () => {
    const check = copyrightExpired(makeFacts())
    expect(check.status).toBe('pass')
    expect(check.id).toBe('copyright-expired')
  })

  it('проходит по списку Wikipedia, даже если статус Wikidata неизвестен', () => {
    const check = copyrightExpired(
      makeFacts({
        copyright: {
          wikidataStatus: 'unknown',
          publicDomainIn: [],
          onWikipediaPdList: true,
        },
      }),
    )
    expect(check.status).toBe('pass')
  })

  it('проваливается, когда копирайт активен', () => {
    const check = copyrightExpired(
      makeFacts({
        copyright: {
          wikidataStatus: 'copyrighted',
          publicDomainIn: [],
          onWikipediaPdList: false,
        },
      }),
    )
    expect(check.status).toBe('fail')
  })

  it('отдаёт unknown, когда данных нет — и не выдумывает pass', () => {
    const check = copyrightExpired(
      makeFacts({
        copyright: { publicDomainIn: [], onWikipediaPdList: false },
      }),
    )
    expect(check.status).toBe('unknown')
  })

  it('прикладывает ссылку на Wikidata как доказательство', () => {
    const check = copyrightExpired(makeFacts({ id: 'Q188739' }))
    expect(check.evidence?.sourceUrl).toBe('https://www.wikidata.org/wiki/Q188739')
  })
})

describe('hasPlayableSource', () => {
  it('проходит, когда есть источник для просмотра', () => {
    expect(hasPlayableSource(makeFacts()).status).toBe('pass')
  })

  it('проваливается, когда источников нет вообще', () => {
    expect(hasPlayableSource(makeFacts({ sources: [] })).status).toBe('fail')
  })

  it('не считает коммерческий стриминг источником для просмотра', () => {
    const facts = makeFacts({
      sources: [
        {
          kind: 'provider',
          url: 'https://netflix.com/title/1',
          region: 'US',
          providerName: 'Netflix',
        },
      ],
    })
    expect(hasPlayableSource(facts).status).toBe('fail')
  })
})

describe('videoLicenseExplicit', () => {
  it('проходит на Public Domain Mark 1.0', () => {
    expect(videoLicenseExplicit(makeFacts()).status).toBe('pass')
  })

  it('проходит на CC0', () => {
    const facts = makeFacts({
      sources: [{ kind: 'internet-archive', url: 'u', videoLicense: 'cc0' }],
    })
    expect(videoLicenseExplicit(facts).status).toBe('pass')
  })

  it('проваливается, когда лицензия указана, но она не PD', () => {
    const facts = makeFacts({
      sources: [{ kind: 'internet-archive', url: 'u', videoLicense: 'cc-by-sa' }],
    })
    expect(videoLicenseExplicit(facts).status).toBe('fail')
  })

  it('отдаёт unknown, когда лицензия вообще не указана', () => {
    const facts = makeFacts({
      sources: [{ kind: 'internet-archive', url: 'u' }],
    })
    expect(videoLicenseExplicit(facts).status).toBe('unknown')
  })

  it('берёт лучший источник, если их несколько', () => {
    const facts = makeFacts({
      sources: [
        { kind: 'youtube', url: 'y', videoLicense: 'other' },
        { kind: 'internet-archive', url: 'a', videoLicense: 'pd-mark-1.0' },
      ],
    })
    expect(videoLicenseExplicit(facts).status).toBe('pass')
    expect(videoLicenseExplicit(facts).evidence?.sourceUrl).toBe('a')
  })
})

describe('audioLicenseKnown', () => {
  it('отдаёт unknown, когда лицензия дорожки не указана — самый частый случай', () => {
    const facts = makeFacts({
      isSilent: false,
      sources: [{ kind: 'internet-archive', url: 'u', videoLicense: 'pd-mark-1.0' }],
    })
    expect(audioLicenseKnown(facts).status).toBe('unknown')
  })

  it('проходит, когда лицензия дорожки явно PD', () => {
    const facts = makeFacts({
      isSilent: false,
      sources: [
        {
          kind: 'internet-archive',
          url: 'u',
          videoLicense: 'pd-mark-1.0',
          audioLicense: 'pd-mark-1.0',
        },
      ],
    })
    expect(audioLicenseKnown(facts).status).toBe('pass')
  })

  it('проваливается на реставрации с новым саундтреком', () => {
    const facts = makeFacts({
      isSilent: false,
      sources: [
        {
          kind: 'internet-archive',
          url: 'u',
          videoLicense: 'pd-mark-1.0',
          hasRestoredScore: true,
        },
      ],
    })
    expect(audioLicenseKnown(facts).status).toBe('fail')
  })

  it('явное значение unknown в источнике не считается известной лицензией', () => {
    const facts = makeFacts({
      isSilent: false,
      sources: [
        {
          kind: 'internet-archive',
          url: 'u',
          videoLicense: 'pd-mark-1.0',
          audioLicense: 'unknown',
        },
      ],
    })
    expect(audioLicenseKnown(facts).status).toBe('unknown')
  })
})

describe('silent', () => {
  it('проходит на немом фильме', () => {
    expect(silent(makeFacts({ isSilent: true })).status).toBe('pass')
  })

  it('проваливается на звуковом', () => {
    expect(silent(makeFacts({ isSilent: false })).status).toBe('fail')
  })
})

describe('pdInRegion', () => {
  it('проходит, когда PD подтверждён в регионе пользователя', () => {
    expect(pdInRegion(makeFacts(), { region: 'US' }).status).toBe('pass')
  })

  it('проваливается, когда PD подтверждён, но не в этом регионе', () => {
    expect(pdInRegion(makeFacts(), { region: 'RU' }).status).toBe('fail')
  })

  it('отдаёт unknown, когда про регионы ничего не известно', () => {
    const facts = makeFacts({
      copyright: {
        wikidataStatus: 'public-domain',
        publicDomainIn: [],
        onWikipediaPdList: false,
      },
    })
    expect(pdInRegion(facts, { region: 'US' }).status).toBe('unknown')
  })
})

describe('matureRisk', () => {
  it('проваливается на хорроре — нужна метка Mature', () => {
    expect(matureRisk(makeFacts({ genres: ['horror'] })).status).toBe('fail')
  })

  it('проходит на нейтральном жанре', () => {
    expect(matureRisk(makeFacts({ genres: ['comedy'] })).status).toBe('pass')
  })

  it('проходит, когда жанров нет', () => {
    expect(matureRisk(makeFacts({ genres: [] })).status).toBe('pass')
  })
})

describe('isPublicDomainLicense', () => {
  it('pd-mark-1.0 — безопасно', () => {
    expect(isPublicDomainLicense('pd-mark-1.0')).toBe(true)
  })

  it('cc0 — безопасно', () => {
    expect(isPublicDomainLicense('cc0')).toBe(true)
  })

  it('cc-by — небезопасно', () => {
    expect(isPublicDomainLicense('cc-by')).toBe(false)
  })

  it('cc-by-sa — небезопасно', () => {
    expect(isPublicDomainLicense('cc-by-sa')).toBe(false)
  })

  it('other — небезопасно', () => {
    expect(isPublicDomainLicense('other')).toBe(false)
  })

  it('unknown — небезопасно', () => {
    expect(isPublicDomainLicense('unknown')).toBe(false)
  })

  it('undefined — небезопасно', () => {
    expect(isPublicDomainLicense(undefined)).toBe(false)
  })

  it('PD_LICENSES не содержит unknown — на этом инварианте держится весь аудиопуть', () => {
    expect(PD_LICENSES).not.toContain('unknown')
  })
})

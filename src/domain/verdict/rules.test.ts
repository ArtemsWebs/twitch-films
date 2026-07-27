import { describe, expect, it } from 'vitest'
import { copyrightExpired } from './rules'
import { makeFacts } from './fixtures'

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

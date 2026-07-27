import { describe, expect, it } from 'vitest'
import { matchIncidents } from './match'
import type { Incident } from './types'

function incident(over: Partial<Incident> = {}): Incident {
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

describe('matchIncidents', () => {
  it('матчит инцидент со scope film по imdbId', () => {
    const incidents = [incident({ scope: { kind: 'film', imdbId: 'tt0120903' } })]
    expect(matchIncidents(incidents, { imdbId: 'tt0120903' })).toHaveLength(1)
    expect(matchIncidents(incidents, { imdbId: 'tt9999999' })).toHaveLength(0)
  })

  it('не матчит film-инцидент, если imdbId фильма неизвестен', () => {
    const incidents = [incident({ scope: { kind: 'film', imdbId: 'tt0120903' } })]
    expect(matchIncidents(incidents, {})).toHaveLength(0)
  })

  it('матчит инцидент со scope franchise по нормализованному имени', () => {
    const incidents = [incident({ scope: { kind: 'franchise', name: 'Avatar: The Last Airbender' } })]
    expect(
      matchIncidents(incidents, { franchiseNames: ['avatar the last airbender'] }),
    ).toHaveLength(1)
    expect(matchIncidents(incidents, { franchiseNames: ['Spider-Man'] })).toHaveLength(0)
  })

  it('матчит инцидент со scope rightsholder по нормализованному имени', () => {
    const incidents = [incident({ scope: { kind: 'rightsholder', name: 'Nickelodeon' } })]
    expect(matchIncidents(incidents, { rightsholderNames: ['Nickelodeon'] })).toHaveLength(1)
    expect(matchIncidents(incidents, { rightsholderNames: ['Disney'] })).toHaveLength(0)
  })

  it('без запроса ничего не матчит', () => {
    const incidents = [
      incident({ scope: { kind: 'film', imdbId: 'tt1' } }),
      incident({ id: 'inc-2', scope: { kind: 'franchise', name: 'X' } }),
      incident({ id: 'inc-3', scope: { kind: 'rightsholder', name: 'Y' } }),
    ]
    expect(matchIncidents(incidents, {})).toHaveLength(0)
  })
})

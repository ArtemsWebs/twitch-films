import { describe, expect, it } from 'vitest'
import { incidents } from './incidents'

describe('incidents seed data', () => {
  it('не пустой', () => {
    expect(incidents.length).toBeGreaterThan(0)
  })

  it('каждая запись имеет обязательный sourceUrl', () => {
    for (const incident of incidents) {
      expect(incident.sourceUrl, `${incident.id} без источника`).toMatch(/^https?:\/\//)
    }
  })

  it('у каждой записи валидный ISO-день и корректный kind скоупа', () => {
    for (const incident of incidents) {
      expect(incident.date, `${incident.id}: дата не ISO`).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(['film', 'franchise', 'rightsholder']).toContain(incident.scope.kind)
    }
  })

  it('id уникальны', () => {
    const ids = incidents.map((i) => i.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

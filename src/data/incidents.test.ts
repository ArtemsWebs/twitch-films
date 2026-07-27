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

describe('качество источников', () => {
  it('у каждого инцидента указан тип источника', () => {
    for (const inc of incidents) {
      expect(inc.sourceKind, `${inc.id} без sourceKind`).toBeTruthy()
    }
  })

  // «Заклятие» — два бана за один фильм с разницей в четыре года.
  // Повторяемость по конкретной картине — самое сильное свидетельство в базе,
  // и оно не должно потеряться при будущих правках данных.
  it('у «Заклятия» зафиксировано более одного бана', () => {
    const conjuring = incidents.filter(
      (i) => i.scope.kind === 'film' && i.scope.imdbId === 'tt1457767',
    )
    expect(conjuring.length).toBeGreaterThan(1)
  })
})

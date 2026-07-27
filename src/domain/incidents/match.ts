import type { Incident } from './types'
import { normalizeCompanyName } from './rightsholders'

/** Всё, что домен может знать о фильме для сопоставления инцидентов:
 *  его IMDb id и имена франшизы/правообладателей, которые к нему относятся.
 *  Резолвится вызывающим кодом — сам evaluate.ts этой логики не содержит,
 *  см. work order §4. */
export type FilmIncidentQuery = {
  imdbId?: string
  franchiseNames?: string[]
  rightsholderNames?: string[]
}

function normalizedSet(names: string[] | undefined): Set<string> {
  return new Set((names ?? []).map(normalizeCompanyName))
}

/** Инциденты из базы, релевантные конкретному фильму: по imdbId для скоупа
 *  «film», по нормализованному имени для «franchise» и «rightsholder».
 *  Результат — то, что дальше кладётся в VerdictContext.incidents как есть:
 *  вызывающий код уже отфильтровал совпадения, evaluate просто использует их. */
export function matchIncidents(incidents: Incident[], query: FilmIncidentQuery): Incident[] {
  const franchiseNames = normalizedSet(query.franchiseNames)
  const rightsholderNames = normalizedSet(query.rightsholderNames)

  return incidents.filter((incident) => {
    switch (incident.scope.kind) {
      case 'film':
        return query.imdbId !== undefined && incident.scope.imdbId === query.imdbId
      case 'franchise':
        return franchiseNames.has(normalizeCompanyName(incident.scope.name))
      case 'rightsholder':
        return rightsholderNames.has(normalizeCompanyName(incident.scope.name))
    }
  })
}

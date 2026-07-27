import type { FilmFacts } from '../film/types'
import type { Check } from './types'

function wikidataEvidence(id: string) {
  return { sourceUrl: `https://www.wikidata.org/wiki/${id}`, labelId: 'evidence.wikidata' }
}

export function copyrightExpired(f: FilmFacts): Check {
  const id = 'copyright-expired' as const
  if (f.copyright.wikidataStatus === 'public-domain' || f.copyright.onWikipediaPdList) {
    return { id, status: 'pass', evidence: wikidataEvidence(f.id) }
  }
  if (f.copyright.wikidataStatus === 'copyrighted') {
    return { id, status: 'fail', evidence: wikidataEvidence(f.id) }
  }
  return { id, status: 'unknown' }
}

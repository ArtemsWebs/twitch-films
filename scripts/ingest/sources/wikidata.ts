import { fetchJson, sleep, USER_AGENT } from '../http'

const ENDPOINT = 'https://query.wikidata.org/sparql'
const SILENT_FILM_QID = 'Q226730'
const PUBLIC_DOMAIN_QID = 'Q19652'
const START_YEAR = 1985
const PAGE_SIZE = 500
const DETAILS_BATCH = 200
/** Публичный WDQS ограничивает частоту, а не только объём. Без паузы между
 *  последовательными запросами он отдаёт 429 уже на второй странице. */
const WDQS_PAUSE_MS = 2_000

export type SparqlBinding = Record<string, { type: string; value: string } | undefined>
export type SparqlResponse = { results: { bindings: SparqlBinding[] } }

/** Сырая запись из Wikidata — ещё не FilmFacts, только то, что дала Wikidata. */
export type WikidataFilm = {
  id: string
  titleEn: string
  titleRu?: string
  year?: number
  copyrightStatus?: 'public-domain' | 'copyrighted'
  imdbId?: string
  durationMin?: number
  isSilent: boolean
  isColor: boolean
  iaIds: string[]
  commonsFiles: string[]
  ytIds: string[]
  directors: string[]
  genres: string[]
  countries: string[]
}

function qidFromUri(uri: string): string {
  return uri.slice(uri.lastIndexOf('/') + 1)
}

function pushUnique(list: string[], value?: string): void {
  if (value && !list.includes(value)) list.push(value)
}

function mapCopyrightStatus(uri?: string): WikidataFilm['copyrightStatus'] | undefined {
  if (!uri) return undefined
  return qidFromUri(uri) === PUBLIC_DOMAIN_QID ? 'public-domain' : 'copyrighted'
}

export function groupWikidataRows(res: SparqlResponse): WikidataFilm[] {
  const byId = new Map<string, WikidataFilm>()

  for (const row of res.results.bindings) {
    const filmUri = row.film?.value
    if (!filmUri) continue
    const id = qidFromUri(filmUri)

    let film = byId.get(id)
    if (!film) {
      film = {
        id,
        titleEn: row.labelEn?.value ?? id,
        titleRu: row.labelRu?.value,
        year: row.year ? Number(row.year.value) : undefined,
        copyrightStatus: mapCopyrightStatus(row.copyrightStatus?.value),
        imdbId: row.imdbId?.value,
        durationMin: row.durationMin ? Math.round(Number(row.durationMin.value)) : undefined,
        isSilent: false,
        isColor: !row.bw,
        iaIds: [],
        commonsFiles: [],
        ytIds: [],
        directors: [],
        genres: [],
        countries: [],
      }
      byId.set(id, film)
    }

    // Немота определяется жанром Q226730: через P31 находится 44 фильма,
    // через P136 — 1040. См. спеку, раздел 2.1.
    if (row.silentGenre && qidFromUri(row.silentGenre.value) === SILENT_FILM_QID) {
      film.isSilent = true
    }
    if (row.bw) film.isColor = false

    pushUnique(film.iaIds, row.ia?.value)
    pushUnique(film.commonsFiles, row.commons?.value)
    pushUnique(film.ytIds, row.yt?.value)
    pushUnique(film.directors, row.directorLabel?.value)
    pushUnique(film.genres, row.genreLabel?.value)
    pushUnique(film.countries, row.countryCode?.value)

    // Поля могли отсутствовать в первой строке, но прийти в следующей.
    film.titleRu ??= row.labelRu?.value
    film.copyrightStatus ??= mapCopyrightStatus(row.copyrightStatus?.value)
    film.durationMin ??= row.durationMin
      ? Math.round(Number(row.durationMin.value))
      : undefined
    film.imdbId ??= row.imdbId?.value
  }

  return [...byId.values()]
}

async function runQuery(query: string): Promise<SparqlResponse> {
  const url = `${ENDPOINT}?query=${encodeURIComponent(query)}`
  return fetchJson<SparqlResponse>(url, {
    headers: { Accept: 'application/sparql-results+json', 'User-Agent': USER_AGENT },
  })
}

/** Шаг 1: только QID. Пагинация нужна, потому что WDQS близок к таймауту. */
async function fetchFilmIds(): Promise<string[]> {
  const ids: string[] = []
  const currentYear = new Date().getUTCFullYear()
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const query = `
      SELECT DISTINCT ?film ?year WHERE {
        ?film wdt:P31 wd:Q11424 ; wdt:P577 ?pubDate .
        BIND(YEAR(?pubDate) AS ?year)
        FILTER(?year >= ${START_YEAR} && ?year <= ${currentYear})
        { ?film wdt:P724 [] } UNION { ?film wdt:P10 [] } UNION { ?film wdt:P1651 [] }
      } ORDER BY DESC(?year) ?film LIMIT ${PAGE_SIZE} OFFSET ${offset}`
    const res = await runQuery(query)
    const page = res.results.bindings
      .map((b) => b.film?.value)
      .filter((v): v is string => Boolean(v))
      .map(qidFromUri)
    ids.push(...page)
    console.log(`[wikidata] QID: ${ids.length}`)
    if (page.length < PAGE_SIZE) break
    // Пауза между страницами: публичный WDQS троттлит по частоте, а не только
    // по объёму, и без неё отдаёт 429 уже на второй странице.
    await sleep(WDQS_PAUSE_MS)
  }
  return ids
}

/** Шаг 2: детали пачками через VALUES — так фильм не рвётся между страницами. */
async function fetchDetails(ids: string[]): Promise<WikidataFilm[]> {
  const out: WikidataFilm[] = []
  for (let i = 0; i < ids.length; i += DETAILS_BATCH) {
    const batch = ids.slice(i, i + DETAILS_BATCH)
    const values = batch.map((id) => `wd:${id}`).join(' ')
    const query = `
      SELECT ?film ?labelEn ?labelRu ?year ?copyrightStatus ?imdbId ?durationMin ?silentGenre
             ?ia ?commons ?yt ?directorLabel ?genreLabel ?countryCode ?bw WHERE {
        VALUES ?film { ${values} }
        OPTIONAL { ?film rdfs:label ?labelEn FILTER(LANG(?labelEn) = "en") }
        OPTIONAL { ?film rdfs:label ?labelRu FILTER(LANG(?labelRu) = "ru") }
        OPTIONAL { ?film wdt:P577 ?pubDate . BIND(YEAR(?pubDate) AS ?year) }
        OPTIONAL { ?film wdt:P6216 ?copyrightStatus }
        OPTIONAL { ?film wdt:P345 ?imdbId }
        OPTIONAL { ?film wdt:P2047 ?durationMin }
        OPTIONAL { ?film wdt:P136 ?silentGenre FILTER(?silentGenre = wd:${SILENT_FILM_QID}) }
        OPTIONAL { ?film wdt:P724 ?ia }
        OPTIONAL { ?film wdt:P10 ?commons }
        OPTIONAL { ?film wdt:P1651 ?yt }
        OPTIONAL { ?film wdt:P57 ?director . ?director rdfs:label ?directorLabel
                   FILTER(LANG(?directorLabel) = "en") }
        OPTIONAL { ?film wdt:P136 ?genre . ?genre rdfs:label ?genreLabel
                   FILTER(LANG(?genreLabel) = "en") }
        OPTIONAL { ?film wdt:P495 ?country . ?country wdt:P297 ?countryCode }
        OPTIONAL { ?film wdt:P462 ?bw FILTER(?bw = wd:Q838368) }
      }`
    out.push(...groupWikidataRows(await runQuery(query)))
    console.log(`[wikidata] детали: ${out.length}/${ids.length}`)
    if (i + DETAILS_BATCH < ids.length) await sleep(WDQS_PAUSE_MS)
  }
  return out
}

export async function loadWikidataFilms(): Promise<WikidataFilm[]> {
  const ids = await fetchFilmIds()
  return fetchDetails(ids)
}

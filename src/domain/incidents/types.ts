/** Что известно о фильме/франшизе/правообладателе — куда «целится» инцидент. */
export type IncidentScope =
  | { kind: 'film'; imdbId: string }
  | { kind: 'franchise'; name: string }
  | { kind: 'rightsholder'; name: string }

export type IncidentKind = 'dmca-strike' | 'channel-ban' | 'vod-purge' | 'takedown-wave'

/** Задокументированный случай энфорсмента на Twitch. Только доказательство риска,
 *  никогда не разрешение — см. спеку, раздел 2.3. summaryId — ключ i18n, не текст:
 *  домен не содержит человекочитаемых строк. */
export type Incident = {
  id: string
  scope: IncidentScope
  what: IncidentKind
  date: string // ISO; неизвестный день → первое число месяца
  summaryId: string
  sourceUrl: string // обязательна; без источника запись неотличима от слуха
}

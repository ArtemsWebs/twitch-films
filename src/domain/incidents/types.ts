/** Что известно о фильме/франшизе/правообладателе — куда «целится» инцидент. */
export type IncidentScope =
  | { kind: 'film'; imdbId: string }
  | { kind: 'franchise'; name: string }
  | { kind: 'rightsholder'; name: string }

export type IncidentKind = 'dmca-strike' | 'channel-ban' | 'vod-purge' | 'takedown-wave'

/** Насколько крепко стоит запись. Не косметика: весь продукт держится на качестве
 *  доказательств, и разница между статьёй с редактурой и репостом в паблике
 *  должна жить в данных, а не в голове того, кто их вносил.
 *
 *  news-outlet — издание с редакционной ответственностью (cybersport.ru и т.п.)
 *  primary     — первоисточник: слова самого стримера, скриншот страйка, ответ Twitch
 *  aggregator  — паблик, репост, агрегатор без редактуры; правдоподобно, но не проверено
 *  platform    — официальное сообщение самой платформы или правообладателя */
export type SourceKind = 'news-outlet' | 'primary' | 'aggregator' | 'platform'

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
  sourceKind: SourceKind
}

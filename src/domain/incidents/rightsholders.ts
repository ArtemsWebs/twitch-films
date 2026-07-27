/** Правообладатель с задокументированным паттерном энфорсмента на Twitch.
 *  aliases — варианты имени, под которыми компания встречается в источниках
 *  данных (Wikidata production company, Cinemeta и т.п.). sourceUrl обязателен:
 *  запись без источника — ровно то необоснованное обвинение в агрессивности,
 *  которое этот проект не должен делать. См. спеку, раздел 2.3, и work order §3. */
export type AggressiveRightsholder = {
  id: string
  name: string
  aliases: string[]
  /** Ссылки на задокументированные случаи. Массив, а не одна ссылка, потому что
   *  утверждение «компания систематически банит» — это утверждение о паттерне,
   *  а один случай паттерна не образует. Чем длиннее список, тем сильнее
   *  основание; количество видно прямо в данных и не требует доверия к нам. */
  sourceUrls: string[]
}

/**
 * Стартовый список — только записи, для которых нашёлся конкретный, проверяемый
 * случай DMCA-энфорсмента ИМЕННО на Twitch (не на YouTube, не в целом на рынке).
 *
 * Из исходного списка кандидатов (Netflix, Disney, Warner Bros./HBO Max,
 * NBCUniversal, Paramount/Nickelodeon, Sony Pictures, Crunchyroll/Funimation,
 * Toei Animation) сначала прошли двое. Warner Bros. был отброшен как
 * неподтверждённый, а затем возвращён: подтверждение нашлось в русскоязычной
 * прессе, куда англоязычный поиск не дотягивался. Это указывает на смещение
 * метода, а не на отсутствие случаев — при дальнейшем наполнении базы
 * русскоязычные источники нужно обходить наравне с английскими.
 *
 * Отдельно отброшены и возвращению не подлежат:
 *  - Netflix — дело с «Avatar» подавала Nickelodeon/ViacomCBS, атрибуция Netflix
 *    ошибочна и широко растиражирована;
 *  - Crunchyroll/Funimation — единственный известный случай (бан Disguised Toast
 *    за «Death Note») оказался постановкой, в чём он сам признался.
 */
export const AGGRESSIVE_RIGHTSHOLDERS: AggressiveRightsholder[] = [
  {
    id: 'disney',
    name: 'Disney',
    aliases: [
      'The Walt Disney Company',
      'Walt Disney Pictures',
      'Walt Disney Studios',
      'Walt Disney Studios Motion Pictures',
      'Marvel Studios',
      'Marvel Entertainment',
      'Lucasfilm',
      'Lucasfilm Ltd.',
      'Pixar',
      'Pixar Animation Studios',
      '20th Century Studios',
      '20th Century Fox',
      'Searchlight Pictures',
    ],
    // Froste получил DMCA-страйк от Disney и 48-часовой бан за просмотр
    // Marvel «Black Panther» в эфире, 9 августа 2021.
    sourceUrls: [
      'https://www.dexerto.com/entertainment/froste-banned-on-twitch-after-disney-dmca-strike-during-subathon-1628185/',
    ],
  },
  {
    id: 'warner-bros',
    name: 'Warner Bros.',
    aliases: [
      'Warner Bros',
      'Warner Bros. Pictures',
      'Warner Bros. Entertainment',
      'Warner Bros. Discovery',
      'WarnerMedia',
      'Warner Brothers',
      'New Line Cinema',
      'HBO',
      'HBO Max',
      'Castle Rock Entertainment',
    ],
    // Два независимых случая, в обоих правообладатель назван прямо:
    //  - GUACAMOLEMOLLY, бан 48 часов 19.07.2024 за «Разлом Сан-Андреас»,
    //    «дистрибьютором которого является Warner Bros. Pictures»;
    //  - by_Owl, бан на 2 дня 01.11.2025 за «Заклятие» — «от кинокомпании
    //    Warner Bros., за картины которой часто банят на Twitch».
    sourceUrls: [
      'https://www.cybersport.ru/tags/other/idite-so-svoimi-filmami-guacamolemolly-zabanili-na-twitch',
      'https://www.cybersport.ru/tags/strimery/by-owl-poluchila-dvukhdnevnyi-ban-na-twitch',
    ],
  },
  {
    id: 'paramount',
    name: 'Paramount',
    aliases: [
      'Paramount Pictures',
      'Paramount Global',
      'ViacomCBS',
      'Viacom',
      'Nickelodeon',
      'Nickelodeon Animation Studio',
      'Nickelodeon Movies',
    ],
    // Pokimane получила бан за 10-часовой Watch Party «Avatar: The Last
    // Airbender» — претензию подала Nickelodeon (тогда ViacomCBS, ныне
    // Paramount), 7 января 2022.
    sourceUrls: [
      'https://sportskeeda.com/esports/pokimane-banned-twitch-streaming-avatar-fans-react',
    ],
  },
]

/** Хвостовые «юридические» слова, которые ничего не говорят о личности
 *  правообладателя и мешают сопоставлению разных написаний одного имени. */
const LEGAL_SUFFIXES = new Set([
  'inc',
  'incorporated',
  'llc',
  'ltd',
  'limited',
  'corp',
  'corporation',
  'co',
  'company',
  'pictures',
  'picture',
  'studios',
  'studio',
  'entertainment',
  'media',
  'animation',
  'films',
  'film',
  'productions',
  'production',
  'group',
  'global',
  'international',
  'motion',
])

/** Разбить слитный CamelCase («WarnerMedia») на слова перед нормализацией. */
function splitCamelCase(s: string): string {
  return s.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
}

/** lowercase, разбить CamelCase, убрать пунктуацию и повторяющиеся «юридические»
 *  хвосты — «Warner Bros. Pictures», «Warner Bros. Entertainment Inc.» и
 *  «WarnerMedia» после этого сравнимы. Домену это не нужно нигде, кроме
 *  сопоставления имён правообладателей — чистая строковая функция без ввода-вывода. */
export function normalizeCompanyName(raw: string): string {
  const cleaned = splitCamelCase(raw)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[.,'’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

  const words = cleaned.split(/\s+/).filter(Boolean)
  while (words.length > 1 && LEGAL_SUFFIXES.has(words[words.length - 1]!)) {
    words.pop()
  }
  return words.join(' ')
}

/** Минимальная длина нормализованного имени, ниже которой совпадение по
 *  подстроке слишком шумно (иначе «co» сматчится почти со всем). */
const MIN_MATCH_LENGTH = 4

/** Совпадает ли произвольное имя компании с одним конкретным правообладателем —
 *  по каноническому имени или любому алиасу, с учётом сокращённых
 *  корпоративных вариантов вроде «WarnerMedia» ⊂ «Warner Bros Media». */
export function matchesRightsholder(name: string, rightsholder: AggressiveRightsholder): boolean {
  const candidate = normalizeCompanyName(name)
  if (candidate.length < MIN_MATCH_LENGTH) return false

  return [rightsholder.name, ...rightsholder.aliases].some((known) => {
    const normalizedKnown = normalizeCompanyName(known)
    if (normalizedKnown.length < MIN_MATCH_LENGTH) return false
    return candidate === normalizedKnown ||
      candidate.includes(normalizedKnown) ||
      normalizedKnown.includes(candidate)
  })
}

/** Есть ли среди перечисленных компаний фильма (продюсер/дистрибьютор) хотя бы
 *  один известный агрессивный правообладатель. Список правообладателей
 *  инжектируется параметром — по умолчанию боевой AGGRESSIVE_RIGHTSHOLDERS,
 *  тесты подставляют свой. */
export function isAggressiveRightsholder(
  companyNames: string[],
  rightsholders: readonly AggressiveRightsholder[] = AGGRESSIVE_RIGHTSHOLDERS,
): boolean {
  return companyNames.some((name) =>
    rightsholders.some((rh) => matchesRightsholder(name, rh)),
  )
}

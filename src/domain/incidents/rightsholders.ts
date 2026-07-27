/** Правообладатель с задокументированным паттерном энфорсмента на Twitch.
 *  aliases — варианты имени, под которыми компания встречается в источниках
 *  данных (Wikidata production company, Cinemeta и т.п.). sourceUrl обязателен:
 *  запись без источника — ровно то необоснованное обвинение в агрессивности,
 *  которое этот проект не должен делать. См. спеку, раздел 2.3, и work order §3. */
export type AggressiveRightsholder = {
  id: string
  name: string
  aliases: string[]
  sourceUrl: string
}

/**
 * Стартовый список — только записи, для которых нашёлся конкретный, проверяемый
 * случай DMCA-энфорсмента ИМЕННО на Twitch (не на YouTube, не в целом на рынке).
 *
 * Из исходного списка кандидатов (Netflix, Disney, Warner Bros./HBO Max,
 * NBCUniversal, Paramount/Nickelodeon, Sony Pictures, Crunchyroll/Funimation,
 * Toei Animation) в этот список попали только два — остальные шесть отброшены
 * за неимением источника именно про Twitch. Подробности см. в отчёте задачи.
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
    sourceUrl:
      'https://www.dexerto.com/entertainment/froste-banned-on-twitch-after-disney-dmca-strike-during-subathon-1628185/',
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
    sourceUrl: 'https://sportskeeda.com/esports/pokimane-banned-twitch-streaming-avatar-fans-react',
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

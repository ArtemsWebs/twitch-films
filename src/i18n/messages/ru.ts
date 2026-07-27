import type { MessageKey } from './en'

export const ru: Record<MessageKey, string> = {
  'app.title': 'twitchfilms',
  'app.tagline': '{total} фильмов · {safe} безопасны для стрима',
  'app.disclaimer':
    'Это помощь в проверке, а не юридическая консультация. Итоговое решение и ответственность за стрим остаются за вами.',

  'tier.public-domain': 'Безопасный',
  'tier.needs-check': 'Требует проверки',
  'tier.no-bans-recorded': 'Копирайт активен до {year}. Банов не зафиксировано',
  'tier.no-bans-recorded.caveat':
    'Отсутствие зафиксированных банов — факт о нашей базе, а не о фильме. Претензии приходят с задержкой и выборочно — подробности в «Почему такой вердикт».',
  'tier.risk': 'Риск бана',
  'tier.blocked': 'Заблокирован',

  'filter.tier': 'Вердикт',
  'filter.sound': 'Звук',
  'filter.sound.any': 'Любой',
  'filter.sound.silent': 'Немые',
  'filter.sound.sound': 'Со звуком',
  'filter.audioKnown': 'Лицензия дорожки подтверждена',
  'filter.runtime': 'Длительность',
  'filter.genre': 'Жанр',
  'filter.years': 'Годы',
  'filter.source': 'Источник',
  'filter.search': 'Поиск по названию или режиссёру',
  'filter.sort': 'Сортировка',
  'filter.more': 'Ещё фильтры',
  'filter.drawer.title': 'Расширенные фильтры',
  'filter.drawer.close': 'Закрыть',
  'filter.runtime.min': 'Длительность от',
  'filter.runtime.max': 'Длительность до',
  'filter.years.from': 'Год от',
  'filter.years.to': 'Год до',
  'filter.reset': 'Сбросить',

  'sort.rating': 'Рейтинг',
  'sort.year': 'Год',
  'sort.runtime': 'Длительность',

  'density.normal': 'Обычно',
  'density.compact': 'Компактно',

  'check.copyright-expired': 'Копирайт истёк',
  'check.playable-source': 'Есть воспроизводимый источник',
  'check.video-license': 'Лицензия видео указана явно',
  'check.audio-license': 'Лицензия звуковой дорожки',
  'check.silent': 'Немой фильм',
  'check.pd-in-region': 'Public domain в вашем регионе',
  'check.mature-risk': 'Метка Mature Content',

  'check.copyright-expired.pass': 'Статус public domain подтверждён источником.',
  'check.copyright-expired.fail':
    'Копирайт активен. Показ на стриме грозит DMCA-страйком.',
  'check.copyright-expired.unknown': 'Подтвердить статус копирайта не удалось.',
  'check.playable-source.pass': 'Есть как минимум одна свободно доступная копия.',
  'check.playable-source.fail': 'Свободно доступной копии не найдено.',
  'check.video-license.pass': 'У копии указана Public Domain Mark 1.0 или CC0.',
  'check.video-license.fail': 'У копии указана лицензия, которая не является public domain.',
  'check.video-license.unknown': 'В метаданных копии лицензия не указана.',
  'check.audio-license.pass': 'Лицензия дорожки явно public domain.',
  'check.audio-license.fail':
    'У этой копии добавленный саундтрек со своим копирайтом. Заглуши звук и поставь свою музыку.',
  'check.audio-license.unknown':
    'Лицензия дорожки не указана. Фильм звуковой, поэтому риск audio-only претензии остаётся. Проверь дорожку вручную или заглуши звук и поставь свою музыку.',
  'check.silent.pass': 'Дорожки нет, значит претензия по звуку невозможна.',
  'check.silent.fail': 'Фильм звуковой, дорожку нужно проверить.',
  'check.pd-in-region.pass': 'Public domain в вашем регионе подтверждён.',
  'check.pd-in-region.fail':
    'Public domain в США, но в вашем регионе не подтверждён. Вердикт считается по американскому праву, потому что именно по нему работает Twitch.',
  'check.pd-in-region.unknown': 'Статус public domain по странам неизвестен.',
  'check.mature-risk.pass': 'Метка Mature Content не нужна.',
  'check.mature-risk.fail':
    'Выстави метку Mature Content в настройках стрима. Это не про копирайт, но тоже бан-риск.',

  'incident.pokimane-avatar-watchparty-ban':
    '7 января 2022 года стримершу Pokimane забанили на Twitch посреди примерно 10-часового Watch Party «Аватар: Легенда об Аанге» после DMCA-претензии от правообладателя.',
  'incident.2022-vod-purge':
    'В начале 2022 года несколько стримеров, включая Pokimane и xQc, удалили многолетние VOD\'ы и клипы, опасаясь ретроактивных DMCA-претензий за reaction-контент.',
  'incident.watch-parties-discontinued-2024':
    '2 апреля 2024 года Twitch отключил функцию Prime Video Watch Parties — один из немногих встроенных легальных способов совместного просмотра лицензированного стримингового контента на платформе.',
  'incident.leonesan-conjuring-ban':
    '10 июля 2021 года стримерша LeoneSan получила бан на Twitch, по сообщению паблика — на 2 дня, за просмотр фильма «Заклятие» кинокомпании Warner Bros. Источник — агрегатор, а не издание, поэтому длительность бана независимо не подтверждена.',
  'incident.guacamolemolly-san-andreas-ban':
    '19 июля 2024 года стример GUACAMOLEMOLLY получил бан на Twitch на 48 часов за просмотр фильма «Разлом Сан-Андреас». Дистрибьютор фильма — Warner Bros. Pictures.',
  'incident.by-owl-conjuring-ban':
    '1 ноября 2025 года стримерша by_Owl получила двухдневный бан на Twitch за нарушение авторских прав во время просмотра фильма «Заклятие» кинокомпании Warner Bros. Это был её восьмой бан.',

  'evidence.wikidata': 'Wikidata',
  'evidence.source.internet-archive': 'Internet Archive',
  'evidence.source.wikimedia-commons': 'Wikimedia Commons',
  'evidence.source.youtube': 'YouTube',
  'evidence.source.provider': 'Стриминговый сервис',

  'film.watchOn': 'Смотреть на {source}',
  'film.whereElse': 'Где ещё посмотреть',
  'film.director': 'Режиссёр',
  'film.cast': 'В ролях',
  'film.whyTier': 'Почему такой вердикт',

  'film.incidents': 'Зафиксированные случаи',
  'film.incidents.none': 'В нашей базе не зафиксировано случаев по этому фильму.',
  'film.incidents.source': 'Источник',

  'incident.sourceKind.news-outlet': 'Издание',
  'incident.sourceKind.primary': 'Первоисточник',
  'incident.sourceKind.aggregator': 'Агрегатор / репост',
  'incident.sourceKind.platform': 'Заявление платформы',

  'error.catalog': 'Не удалось загрузить каталог.',
  'error.film': 'Не удалось загрузить фильм.',
  'error.checkUnavailable':
    'Проверка фильмов временно недоступна. Каталог продолжает работать.',
  'error.retry': 'Повторить',
  'empty.noResults': 'Под эти фильтры не подходит ни один фильм.',
}

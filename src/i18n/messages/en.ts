export const en = {
  'app.title': 'twitchfilms',
  'app.tagline': '{total} films · {safe} safe to stream',
  'app.disclaimer':
    'This is a verification aid, not legal advice. The final decision and responsibility for your stream remain yours.',

  'tier.public-domain': 'Public domain',
  'tier.needs-check': 'Needs check',
  'tier.no-bans-recorded': 'Copyright active until {year}. No bans recorded',
  'tier.no-bans-recorded.caveat':
    'No recorded bans is a fact about our database, not about this film. Enforcement is delayed and selective — see "Why this verdict" for details.',
  'tier.risk': 'Incidents recorded for this franchise or rightsholder',
  'tier.blocked': 'Copyright active until {year}',

  'filter.tier': 'Verdict',
  'filter.sound': 'Sound',
  'filter.sound.any': 'Any',
  'filter.sound.silent': 'Silent',
  'filter.sound.sound': 'With soundtrack',
  'filter.audioKnown': 'Audio licence confirmed',
  'filter.runtime': 'Runtime',
  'filter.genre': 'Genre',
  'filter.years': 'Years',
  'filter.source': 'Source',
  'filter.search': 'Search by title or director',
  'filter.sort': 'Sort',
  'filter.more': 'More filters',
  'filter.drawer.title': 'Advanced filters',
  'filter.drawer.close': 'Close',
  'filter.runtime.min': 'Runtime from',
  'filter.runtime.max': 'Runtime to',
  'filter.years.from': 'Year from',
  'filter.years.to': 'Year to',
  'filter.reset': 'Reset',

  'sort.rating': 'Rating',
  'sort.year': 'Year',
  'sort.runtime': 'Runtime',

  'density.normal': 'Normal',
  'density.compact': 'Compact',

  'check.copyright-expired': 'Copyright expired',
  'check.playable-source': 'Playable source available',
  'check.video-license': 'Video licence stated explicitly',
  'check.audio-license': 'Soundtrack licence',
  'check.silent': 'Silent film',
  'check.pd-in-region': 'Public domain in your region',
  'check.mature-risk': 'Mature Content label',

  'check.copyright-expired.pass': 'Public domain status confirmed by source.',
  'check.copyright-expired.fail': 'Copyright is still active. Showing this on stream risks a DMCA strike.',
  'check.copyright-expired.unknown': 'We could not confirm the copyright status.',
  'check.playable-source.pass': 'At least one freely available copy exists.',
  'check.playable-source.fail': 'No freely available copy found.',
  'check.video-license.pass': 'The copy is marked Public Domain Mark 1.0 or CC0.',
  'check.video-license.fail': 'The copy carries a licence that is not public domain.',
  'check.video-license.unknown': 'No licence is stated in the copy metadata.',
  'check.audio-license.pass': 'The soundtrack licence is explicitly public domain.',
  'check.audio-license.fail':
    'This copy has an added score with its own copyright. Mute it and use your own music.',
  'check.audio-license.unknown':
    'The soundtrack licence is not stated. The film has sound, so an audio-only claim remains possible. Check the track manually or mute it and use your own music.',
  'check.silent.pass': 'No soundtrack, so no audio claim is possible.',
  'check.silent.fail': 'The film has sound, so the soundtrack needs checking.',
  'check.pd-in-region.pass': 'Confirmed public domain in your region.',
  'check.pd-in-region.fail':
    'Public domain in the US but not confirmed in your region. The verdict follows US law because that is what Twitch operates under.',
  'check.pd-in-region.unknown': 'Per-country public domain status is unknown.',
  'check.mature-risk.pass': 'No Mature Content label needed.',
  'check.mature-risk.fail':
    'Set the Mature Content label in your stream settings. This is not a copyright issue, but it is still a ban risk.',

  'incident.pokimane-avatar-watchparty-ban':
    'On January 7, 2022, streamer Pokimane was banned from Twitch mid-way through a roughly 10-hour Watch Party of "Avatar: The Last Airbender" after a DMCA claim from the rightsholder.',
  'incident.2022-vod-purge':
    'In early 2022, several streamers, including Pokimane and xQc, deleted years of VODs and clips over fears of retroactive DMCA claims for reaction content.',
  'incident.watch-parties-discontinued-2024':
    'On April 2, 2024, Twitch discontinued its Prime Video Watch Parties feature, removing one of the few built-in ways to legally co-watch licensed streaming content on the platform.',
  'incident.leonesan-conjuring-ban':
    'On July 10, 2021, streamer LeoneSan received a reported two-day Twitch ban for watching "The Conjuring", a Warner Bros. film. Reported by a fan aggregator rather than a news outlet, so the ban length is not independently confirmed.',
  'incident.guacamolemolly-san-andreas-ban':
    'On July 19, 2024, streamer GUACAMOLEMOLLY received a 48-hour Twitch ban for watching "San Andreas" on stream. The film is distributed by Warner Bros. Pictures.',
  'incident.by-owl-conjuring-ban':
    'On November 1, 2025, streamer by_Owl received a two-day Twitch ban for copyright infringement while watching "The Conjuring", a Warner Bros. film. It was her eighth ban.',

  'evidence.wikidata': 'Wikidata',
  'evidence.source.internet-archive': 'Internet Archive',
  'evidence.source.wikimedia-commons': 'Wikimedia Commons',
  'evidence.source.youtube': 'YouTube',
  'evidence.source.provider': 'Streaming service',

  'film.watchOn': 'Watch on {source}',
  'film.whereElse': 'Where else to watch',
  'film.director': 'Director',
  'film.cast': 'Cast',
  'film.whyTier': 'Why this verdict',

  'film.incidents': 'Recorded incidents',
  'film.incidents.none': 'No incidents recorded for this film in our database.',
  'film.incidents.source': 'Source',

  'incident.sourceKind.news-outlet': 'News outlet',
  'incident.sourceKind.primary': 'Primary source',
  'incident.sourceKind.aggregator': 'Aggregator / repost',
  'incident.sourceKind.platform': 'Platform statement',

  'error.catalog': 'Could not load the catalog.',
  'error.film': 'Could not load this film.',
  'error.checkUnavailable': 'Film lookup is temporarily unavailable. The catalog still works.',
  'error.retry': 'Retry',
  'empty.noResults': 'No films match these filters.',
} as const

export type MessageKey = keyof typeof en

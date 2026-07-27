import type { FilmFacts } from '@/domain/film/types'

/** Базовый фильм: PD подтверждён, есть источник с PD-лицензией, немой.
 *  Это заведомо зелёный фильм. Тесты меняют по одному полю. */
export function makeFacts(over: Partial<FilmFacts> = {}): FilmFacts {
  return {
    id: 'Q1',
    title: { en: 'Test Film' },
    originalTitle: 'Test Film',
    year: 1925,
    directors: [],
    cast: [],
    genres: [],
    countries: ['US'],
    isSilent: true,
    isColor: false,
    overview: { en: '' },
    copyright: {
      wikidataStatus: 'public-domain',
      publicDomainIn: ['US'],
      publishedYear: 1925,
      onWikipediaPdList: false,
    },
    sources: [
      {
        kind: 'internet-archive',
        url: 'https://archive.org/details/test',
        videoLicense: 'pd-mark-1.0',
      },
    ],
    ...over,
  }
}

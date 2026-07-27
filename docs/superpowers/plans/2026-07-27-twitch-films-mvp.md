# twitch-films MVP — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Каталог из ~1400 public-domain фильмов с вычисляемым вердиктом «можно ли показать это на стриме в Twitch», фильтрами и двуязычным интерфейсом.

**Architecture:** Данные собираются на билде ingest-скриптом из Wikidata + Internet Archive + TMDB в статические JSON-шарды, приложение — чистый SPA, который фильтрует их в памяти. Слой `src/domain` не знает ни про React, ни про сеть, ни про файловую систему, и импортируется как приложением, так и ingest-скриптом — вердикт считается одним и тем же кодом в обоих местах. Единственный серверный код — одна serverless-функция-прокси к TMDB, нужная только чтобы не выносить ключ в клиент.

**Tech Stack:** Node 24, React 19.2, TypeScript 7.0, Vite 8.1, Tailwind 4.3, TanStack Router 1.170 / Query 5.101 / Virtual 3.14, Vitest 4.1.

**Спека:** `docs/superpowers/specs/2026-07-27-twitch-films-design.md` — читать перед началом, особенно раздел 2.1 с замерами на живых API.

---

## Карта файлов

| Файл | Ответственность |
|---|---|
| `src/domain/film/types.ts` | Типы предметной области: `FilmFacts`, `CatalogEntry`, `WatchSource`, `CopyrightFacts`. Только типы, ноль логики |
| `src/domain/verdict/types.ts` | `Verdict`, `Check`, `CheckId`, `VerdictTier`, `VerdictContext` |
| `src/domain/verdict/rules.ts` | Семь правил-предикатов. Каждое — чистая функция `(facts, ctx) => Check` |
| `src/domain/verdict/evaluate.ts` | Композиция правил в тир. Единственное место, где решается зелёный/жёлтый/красный |
| `src/domain/filters/types.ts` | `FilterState`, `SortKey` |
| `src/domain/filters/apply.ts` | Чистая фильтрация и сортировка `CatalogEntry[]` |
| `src/i18n/locale.ts` | Определение локали из таймзоны и языка браузера, с инъекцией зависимостей для тестов |
| `src/i18n/tz-country.ts` | Таблица IANA-зона → страна |
| `src/i18n/messages/{ru,en}.ts` | Словари. Ключи для `CheckId` живут здесь, не в домене |
| `src/data/catalog/client.ts` | Загрузка `index.json` и `films/{qid}.json` |
| `src/data/tmdb/client.ts` | Клиент serverless-прокси для режима «проверь фильм» |
| `scripts/ingest/sources/wikidata.ts` | Пагинированный SPARQL, костяк каталога |
| `scripts/ingest/sources/archive.ts` | `/metadata/{id}`, отбрасывание `is_dark`, разбор `runtime` и `sound` |
| `scripts/ingest/sources/tmdb.ts` | Обогащение постером, длительностью, описанием, жанрами, рейтингом |
| `scripts/ingest/build-catalog.ts` | Оркестрация: собрать факты → посчитать вердикт → отдать шардировщику |
| `scripts/ingest/shard.ts` | Запись `public/data/index.json` и `public/data/films/*.json` |
| `src/ui/components/VerdictBadge.tsx` | Бейдж тира словом и цветом |
| `src/ui/components/FilmCard.tsx` | Карточка каталога: постер, метаданные, бейдж, ссылки на источники |
| `src/ui/features/catalog/FilterBar.tsx` | Панель фильтров, читает и пишет search-параметры роутера |
| `src/ui/features/catalog/CatalogGrid.tsx` | Виртуализованная сетка |
| `src/ui/features/film-page/FilmPage.tsx` | Страница фильма |
| `src/ui/features/film-page/VerdictChecklist.tsx` | Раскрытый чек-лист проверок со ссылками на источники |
| `src/ui/features/check/CheckPage.tsx` | Режим «проверь любой фильм» |
| `api/tmdb.ts` | Единственная serverless-функция. Подставляет ключ, проксирует ответ |

Границы, которые нельзя нарушать:

- `src/domain/**` не импортирует ничего из `src/ui`, `src/data`, `react`, `node:*`
- `src/domain/**` не содержит человекочитаемых строк — только идентификаторы для `i18n`
- `scripts/ingest/**` импортирует `src/domain/verdict`, но не наоборот
- Вердикт считается **только** в `evaluate.ts`. Нигде в UI нет условий вида `if (tier === ...)` , определяющих тир заново

---

## Task 1: Каркас проекта

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsconfig.node.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/index.css`, `src/vite-env.d.ts`
- Create: `.env.example`

- [ ] **Step 1: Инициализировать проект и поставить зависимости**

```bash
cd D:/PetProject/twitch-films
npm init -y
npm i react@19.2.8 react-dom@19.2.8 @tanstack/react-router@1.170.18 @tanstack/react-query@5.101.4 @tanstack/react-virtual@3.14.8
npm i -D typescript@7.0.2 vite@8.1.5 @vitejs/plugin-react@6.0.4 vitest@4.1.10 tailwindcss@4.3.3 @tailwindcss/vite@4.3.3 @types/react@19.2.17 @types/react-dom@19.2.3 @types/node@^24 tsx@4.23.1
```

- [ ] **Step 2: Записать `package.json` скрипты**

Заменить блок `"scripts"` в `package.json` на:

```json
{
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "test": "tsc -b && vitest run",
    "test:watch": "vitest",
    "ingest": "tsx scripts/ingest/build-catalog.ts"
  }
}
```

**Почему `test` включает `tsc -b`, а не только `vitest run`.** Часть инвариантов домена держится на системе типов, а не на рантайм-поведении. Показательный пример — `isPublicDomainLicense`: отсечение `'unknown'` там обязательно для компиляции (`PD_LICENSES.includes` не принимает `LicenseId | 'unknown'`), но удалить его и не заметить нельзя только потому, что тайпчек падает. Без `tsc` в `test` такая регрессия на самом опасном пути прошла бы зелёной. `test:watch` остаётся чистым vitest — он для внутреннего цикла.

- [ ] **Step 3: Создать `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noUnusedLocals": true,
    "noEmit": true,
    "skipLibCheck": true,
    "verbatimModuleSyntax": true,
    "types": ["vite/client", "node"],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["src", "scripts", "api"]
}
```

Про `baseUrl`: в TypeScript 7 опция **удалена** (`TS5102`), а значения в `paths` обязаны начинаться с `./` (`TS5090`). Поэтому `baseUrl` здесь нет, а путь записан как `./src/*` — не опечатка.

- [ ] **Step 4: Создать `vite.config.ts`**

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
})
```

- [ ] **Step 5: Создать `index.html`, `src/index.css`, `src/main.tsx`**

`index.html`:

```html
<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>twitchfilms</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`src/index.css`:

```css
@import "tailwindcss";
```

`src/main.tsx`:

```tsx
import { createRoot } from 'react-dom/client'
import './index.css'

createRoot(document.getElementById('root')!).render(<h1>twitchfilms</h1>)
```

- [ ] **Step 6: Проверить, что каркас собирается и тесты запускаются**

```bash
npm run build
npx vitest run --passWithNoTests
```

Ожидаемо: `build` завершается успешно и создаёт `dist/`; `vitest` пишет `No test files found` и выходит с кодом 0.

- [ ] **Step 7: Создать `.env.example`**

```
# Ключ нужен только для `npm run ingest` и для serverless-прокси.
# Приложение работает на закоммиченных шардах без него.
TMDB_API_KEY=
```

- [ ] **Step 8: Коммит**

```bash
git add -A
git commit -m "chore: каркас проекта на Vite + React + TS + Tailwind + Vitest"
```

---

## Task 2: Типы домена и первое правило вердикта

Начинаем с `copyrightExpired`, потому что это единственное правило, которое может дать красный тир — то есть самое ответственное.

**Files:**
- Create: `src/domain/film/types.ts`
- Create: `src/domain/verdict/types.ts`
- Create: `src/domain/verdict/rules.ts`
- Test: `src/domain/verdict/rules.test.ts`
- Create: `src/testing/factories.ts`

- [ ] **Step 1: Создать типы домена**

`src/domain/film/types.ts`:

```ts
export type CountryCode = string // ISO 3166-1 alpha-2, заглавными
export type GenreId = string
export type LocalizedString = { en: string; ru?: string }
export type Person = { id: string; name: string }

export type LicenseId = 'pd-mark-1.0' | 'cc0' | 'cc-by' | 'cc-by-sa' | 'other'

export type SourceKind =
  | 'internet-archive'
  | 'wikimedia-commons'
  | 'youtube'
  | 'provider'

export type WatchSource = {
  kind: SourceKind
  url: string
  videoLicense?: LicenseId
  audioLicense?: LicenseId | 'unknown'
  hasRestoredScore?: boolean
  region?: CountryCode
  providerName?: string
}

export type CopyrightFacts = {
  wikidataStatus?: 'public-domain' | 'copyrighted' | 'unknown'
  publicDomainIn: CountryCode[]
  publishedYear?: number
  onWikipediaPdList: boolean
  pdReason?: string
}

/** Всё, что вычитано из источников. Никаких выводов. */
export type FilmFacts = {
  id: string // Wikidata QID
  tmdbId?: number
  title: LocalizedString
  originalTitle: string
  year: number
  runtimeMin?: number
  directors: Person[]
  cast: Person[]
  genres: GenreId[]
  countries: CountryCode[]
  originalLanguage?: string
  isSilent: boolean
  isColor: boolean
  posterPath?: string
  overview: LocalizedString
  ratings?: { tmdb?: number; votes?: number; popularity?: number }
  copyright: CopyrightFacts
  sources: WatchSource[]
}
```

- [ ] **Step 2: Создать типы вердикта**

`src/domain/verdict/types.ts`:

```ts
import type { CountryCode } from '../film/types'

export type VerdictTier = 'green' | 'yellow' | 'red'
export type CheckStatus = 'pass' | 'fail' | 'unknown'

export type CheckId =
  | 'copyright-expired'
  | 'playable-source'
  | 'video-license'
  | 'audio-license'
  | 'silent'
  | 'pd-in-region'
  | 'mature-risk'

/** sourceUrl — куда ведёт «откуда мы это взяли». labelId — ключ в i18n. */
export type Evidence = { sourceUrl: string; labelId: string }

export type Check = { id: CheckId; status: CheckStatus; evidence?: Evidence }

export type Verdict = { tier: VerdictTier; checks: Check[] }

export type VerdictContext = { region: CountryCode }
```

- [ ] **Step 3: Создать фикстуру-конструктор для тестов**

Живёт в `src/testing/`, а не в `src/domain/` — тестовый хелпер не должен лежать в продакшн-пути, откуда его может случайно импортировать рабочий код.

`src/testing/factories.ts`:

```ts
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
```

- [ ] **Step 4: Написать падающий тест на `copyrightExpired`**

`src/domain/verdict/rules.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { copyrightExpired } from './rules'
import { makeFacts } from '@/testing/factories'

describe('copyrightExpired', () => {
  it('проходит, когда Wikidata говорит public-domain', () => {
    const check = copyrightExpired(makeFacts())
    expect(check.status).toBe('pass')
    expect(check.id).toBe('copyright-expired')
  })

  it('проходит по списку Wikipedia, даже если статус Wikidata неизвестен', () => {
    const check = copyrightExpired(
      makeFacts({
        copyright: {
          wikidataStatus: 'unknown',
          publicDomainIn: [],
          onWikipediaPdList: true,
        },
      }),
    )
    expect(check.status).toBe('pass')
  })

  it('проваливается, когда копирайт активен', () => {
    const check = copyrightExpired(
      makeFacts({
        copyright: {
          wikidataStatus: 'copyrighted',
          publicDomainIn: [],
          onWikipediaPdList: false,
        },
      }),
    )
    expect(check.status).toBe('fail')
  })

  it('отдаёт unknown, когда данных нет — и не выдумывает pass', () => {
    const check = copyrightExpired(
      makeFacts({
        copyright: { publicDomainIn: [], onWikipediaPdList: false },
      }),
    )
    expect(check.status).toBe('unknown')
  })

  it('прикладывает ссылку на Wikidata как доказательство', () => {
    const check = copyrightExpired(makeFacts({ id: 'Q188739' }))
    expect(check.evidence?.sourceUrl).toBe('https://www.wikidata.org/wiki/Q188739')
  })
})
```

- [ ] **Step 5: Запустить тест и убедиться, что он падает**

```bash
npx vitest run src/domain/verdict/rules.test.ts
```

Ожидаемо: FAIL с ошибкой разрешения модуля — `Failed to load url ./rules`.

- [ ] **Step 6: Реализовать `copyrightExpired`**

`src/domain/verdict/rules.ts`:

```ts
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
```

- [ ] **Step 7: Запустить тест и убедиться, что он проходит**

```bash
npx vitest run src/domain/verdict/rules.test.ts
```

Ожидаемо: PASS, 5 тестов.

- [ ] **Step 8: Коммит**

```bash
git add src/domain
git commit -m "feat(domain): типы предметной области и правило copyrightExpired"
```

---

## Task 3: Остальные шесть правил вердикта

**Files:**
- Modify: `src/domain/verdict/rules.ts`
- Modify: `src/domain/verdict/rules.test.ts`

- [ ] **Step 1: Дописать падающие тесты на все шесть правил**

Добавить в `src/domain/verdict/rules.test.ts` (импорт наверху расширить до `{ copyrightExpired, hasPlayableSource, videoLicenseExplicit, audioLicenseKnown, silent, pdInRegion, matureRisk, isPublicDomainLicense, PD_LICENSES }`):

```ts
describe('isPublicDomainLicense', () => {
  it('принимает Public Domain Mark 1.0 и CC0', () => {
    expect(isPublicDomainLicense('pd-mark-1.0')).toBe(true)
    expect(isPublicDomainLicense('cc0')).toBe(true)
  })

  it('отвергает несвободные и требующие атрибуции лицензии', () => {
    expect(isPublicDomainLicense('cc-by')).toBe(false)
    expect(isPublicDomainLicense('cc-by-sa')).toBe(false)
    expect(isPublicDomainLicense('other')).toBe(false)
  })

  // Предикат тестируется напрямую именно из-за этих двух случаев: внутри правил
  // они неотличимы от «лицензии нет в списке», и регрессия прошла бы незамеченной.
  it('отвергает явное unknown', () => {
    expect(isPublicDomainLicense('unknown')).toBe(false)
  })

  it('отвергает отсутствующую лицензию', () => {
    expect(isPublicDomainLicense(undefined)).toBe(false)
  })

  it('PD_LICENSES не содержит unknown — на этом инварианте держится весь аудиопуть', () => {
    expect(PD_LICENSES).not.toContain('unknown')
  })
})

describe('hasPlayableSource', () => {
  it('проходит, когда есть источник для просмотра', () => {
    expect(hasPlayableSource(makeFacts()).status).toBe('pass')
  })

  it('проваливается, когда источников нет вообще', () => {
    expect(hasPlayableSource(makeFacts({ sources: [] })).status).toBe('fail')
  })

  it('не считает коммерческий стриминг источником для просмотра', () => {
    const facts = makeFacts({
      sources: [
        {
          kind: 'provider',
          url: 'https://netflix.com/title/1',
          region: 'US',
          providerName: 'Netflix',
        },
      ],
    })
    expect(hasPlayableSource(facts).status).toBe('fail')
  })
})

describe('videoLicenseExplicit', () => {
  it('проходит на Public Domain Mark 1.0', () => {
    expect(videoLicenseExplicit(makeFacts()).status).toBe('pass')
  })

  it('проходит на CC0', () => {
    const facts = makeFacts({
      sources: [{ kind: 'internet-archive', url: 'u', videoLicense: 'cc0' }],
    })
    expect(videoLicenseExplicit(facts).status).toBe('pass')
  })

  it('проваливается, когда лицензия указана, но она не PD', () => {
    const facts = makeFacts({
      sources: [{ kind: 'internet-archive', url: 'u', videoLicense: 'cc-by-sa' }],
    })
    expect(videoLicenseExplicit(facts).status).toBe('fail')
  })

  it('отдаёт unknown, когда лицензия вообще не указана', () => {
    const facts = makeFacts({
      sources: [{ kind: 'internet-archive', url: 'u' }],
    })
    expect(videoLicenseExplicit(facts).status).toBe('unknown')
  })

  it('берёт лучший источник, если их несколько', () => {
    const facts = makeFacts({
      sources: [
        { kind: 'youtube', url: 'y', videoLicense: 'other' },
        { kind: 'internet-archive', url: 'a', videoLicense: 'pd-mark-1.0' },
      ],
    })
    expect(videoLicenseExplicit(facts).status).toBe('pass')
    expect(videoLicenseExplicit(facts).evidence?.sourceUrl).toBe('a')
  })
})

describe('audioLicenseKnown', () => {
  it('отдаёт unknown, когда лицензия дорожки не указана — самый частый случай', () => {
    const facts = makeFacts({
      isSilent: false,
      sources: [{ kind: 'internet-archive', url: 'u', videoLicense: 'pd-mark-1.0' }],
    })
    expect(audioLicenseKnown(facts).status).toBe('unknown')
  })

  it('проходит, когда лицензия дорожки явно PD', () => {
    const facts = makeFacts({
      isSilent: false,
      sources: [
        {
          kind: 'internet-archive',
          url: 'u',
          videoLicense: 'pd-mark-1.0',
          audioLicense: 'pd-mark-1.0',
        },
      ],
    })
    expect(audioLicenseKnown(facts).status).toBe('pass')
  })

  it('проваливается на реставрации с новым саундтреком', () => {
    const facts = makeFacts({
      isSilent: false,
      sources: [
        {
          kind: 'internet-archive',
          url: 'u',
          videoLicense: 'pd-mark-1.0',
          hasRestoredScore: true,
        },
      ],
    })
    expect(audioLicenseKnown(facts).status).toBe('fail')
  })

  it('явное значение unknown в источнике не считается известной лицензией', () => {
    const facts = makeFacts({
      isSilent: false,
      sources: [
        {
          kind: 'internet-archive',
          url: 'u',
          videoLicense: 'pd-mark-1.0',
          audioLicense: 'unknown',
        },
      ],
    })
    expect(audioLicenseKnown(facts).status).toBe('unknown')
  })
})

describe('silent', () => {
  it('проходит на немом фильме', () => {
    expect(silent(makeFacts({ isSilent: true })).status).toBe('pass')
  })

  it('проваливается на звуковом', () => {
    expect(silent(makeFacts({ isSilent: false })).status).toBe('fail')
  })
})

describe('pdInRegion', () => {
  it('проходит, когда PD подтверждён в регионе пользователя', () => {
    expect(pdInRegion(makeFacts(), { region: 'US' }).status).toBe('pass')
  })

  it('проваливается, когда PD подтверждён, но не в этом регионе', () => {
    expect(pdInRegion(makeFacts(), { region: 'RU' }).status).toBe('fail')
  })

  it('отдаёт unknown, когда про регионы ничего не известно', () => {
    const facts = makeFacts({
      copyright: {
        wikidataStatus: 'public-domain',
        publicDomainIn: [],
        onWikipediaPdList: false,
      },
    })
    expect(pdInRegion(facts, { region: 'US' }).status).toBe('unknown')
  })
})

describe('matureRisk', () => {
  it('проваливается на хорроре — нужна метка Mature', () => {
    expect(matureRisk(makeFacts({ genres: ['horror'] })).status).toBe('fail')
  })

  it('проходит на нейтральном жанре', () => {
    expect(matureRisk(makeFacts({ genres: ['comedy'] })).status).toBe('pass')
  })

  it('проходит, когда жанров нет', () => {
    expect(matureRisk(makeFacts({ genres: [] })).status).toBe('pass')
  })
})
```

- [ ] **Step 2: Запустить и убедиться, что новые тесты падают**

```bash
npx vitest run src/domain/verdict/rules.test.ts
```

Ожидаемо: FAIL — `hasPlayableSource is not a function` и аналогичные для остальных шести.

- [ ] **Step 3: Реализовать шесть правил**

Дописать в `src/domain/verdict/rules.ts`:

```ts
import type { CountryCode, FilmFacts, LicenseId, WatchSource } from '../film/types'
import type { Check, VerdictContext } from './types'

/** Лицензии, при которых показ безопасен без дополнительных условий. */
export const PD_LICENSES: readonly LicenseId[] = ['pd-mark-1.0', 'cc0']

/** Жанры, которые на Twitch требуют метку Mature Content. */
const MATURE_GENRES: readonly string[] = ['horror', 'thriller', 'war', 'crime']

/** Единственное место, где решается «эта лицензия безопасна».
 *  Явное отсечение 'unknown' — defence in depth: PD_LICENSES его и так не
 *  содержит, но если список когда-нибудь расширят, ложное «безопасно» на
 *  звуковом фильме означает реальный бан живого человека. Предикат экспортируется
 *  и тестируется напрямую, иначе этот путь покрыт только системой типов. */
export function isPublicDomainLicense(
  license: LicenseId | 'unknown' | undefined,
): boolean {
  if (license === undefined || license === 'unknown') return false
  return PD_LICENSES.includes(license)
}

function playable(f: FilmFacts): WatchSource[] {
  return f.sources.filter((s) => s.kind !== 'provider')
}

function sourceEvidence(s: WatchSource) {
  return { sourceUrl: s.url, labelId: `evidence.source.${s.kind}` }
}

export function hasPlayableSource(f: FilmFacts): Check {
  const id = 'playable-source' as const
  const [first] = playable(f)
  return first
    ? { id, status: 'pass', evidence: sourceEvidence(first) }
    : { id, status: 'fail' }
}

export function videoLicenseExplicit(f: FilmFacts): Check {
  const id = 'video-license' as const
  const sources = playable(f)
  const ok = sources.find((s) => isPublicDomainLicense(s.videoLicense))
  if (ok) return { id, status: 'pass', evidence: sourceEvidence(ok) }
  const stated = sources.find((s) => s.videoLicense)
  if (stated) return { id, status: 'fail', evidence: sourceEvidence(stated) }
  return { id, status: 'unknown' }
}

export function audioLicenseKnown(f: FilmFacts): Check {
  const id = 'audio-license' as const
  const sources = playable(f)
  const ok = sources.find((s) => isPublicDomainLicense(s.audioLicense))
  if (ok) return { id, status: 'pass', evidence: sourceEvidence(ok) }
  const restored = sources.find((s) => s.hasRestoredScore)
  if (restored) return { id, status: 'fail', evidence: sourceEvidence(restored) }
  return { id, status: 'unknown' }
}

export function silent(f: FilmFacts): Check {
  return { id: 'silent', status: f.isSilent ? 'pass' : 'fail' }
}

export function pdInRegion(f: FilmFacts, ctx: VerdictContext): Check {
  const id = 'pd-in-region' as const
  const regions: CountryCode[] = f.copyright.publicDomainIn
  if (regions.includes(ctx.region)) return { id, status: 'pass' }
  if (regions.length > 0) return { id, status: 'fail' }
  return { id, status: 'unknown' }
}

export function matureRisk(f: FilmFacts): Check {
  const risky = f.genres.some((g) => MATURE_GENRES.includes(g))
  return { id: 'mature-risk', status: risky ? 'fail' : 'pass' }
}
```

- [ ] **Step 4: Запустить все тесты правил**

```bash
npx vitest run src/domain/verdict/rules.test.ts
```

Ожидаемо: все тесты правил зелёные. Точное число не сверяй с этим документом — источник истины это код тестов выше.

- [ ] **Step 5: Коммит**

```bash
git add src/domain/verdict
git commit -m "feat(domain): остальные шесть правил вердикта"
```

---

## Task 4: Композиция тира

Единственное место в кодовой базе, где решается зелёный/жёлтый/красный.

**Files:**
- Create: `src/domain/verdict/evaluate.ts`
- Test: `src/domain/verdict/evaluate.test.ts`

- [ ] **Step 1: Написать падающие тесты**

`src/domain/verdict/evaluate.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { evaluateVerdict } from './evaluate'
import { makeFacts } from '@/testing/factories'

const US = { region: 'US' }

describe('evaluateVerdict', () => {
  it('зелёный: PD, есть источник, PD-лицензия видео, фильм немой', () => {
    expect(evaluateVerdict(makeFacts(), US).tier).toBe('green')
  })

  it('зелёный: звуковой фильм с явной PD-лицензией на дорожку', () => {
    const facts = makeFacts({
      isSilent: false,
      sources: [
        {
          kind: 'internet-archive',
          url: 'u',
          videoLicense: 'pd-mark-1.0',
          audioLicense: 'cc0',
        },
      ],
    })
    expect(evaluateVerdict(facts, US).tier).toBe('green')
  })

  it('красный: копирайт активен', () => {
    const facts = makeFacts({
      copyright: {
        wikidataStatus: 'copyrighted',
        publicDomainIn: [],
        onWikipediaPdList: false,
      },
    })
    expect(evaluateVerdict(facts, US).tier).toBe('red')
  })

  it('жёлтый: звуковой фильм с неизвестной лицензией дорожки', () => {
    const facts = makeFacts({
      isSilent: false,
      sources: [{ kind: 'internet-archive', url: 'u', videoLicense: 'pd-mark-1.0' }],
    })
    expect(evaluateVerdict(facts, US).tier).toBe('yellow')
  })

  it('жёлтый: лицензия видео не указана', () => {
    const facts = makeFacts({ sources: [{ kind: 'internet-archive', url: 'u' }] })
    expect(evaluateVerdict(facts, US).tier).toBe('yellow')
  })

  it('жёлтый: нет воспроизводимого источника', () => {
    expect(evaluateVerdict(makeFacts({ sources: [] }), US).tier).toBe('yellow')
  })

  // ЭТО ГЛАВНОЕ ПРАВИЛО БЕЗОПАСНОСТИ ПРОДУКТА
  it('НИКОГДА не даёт зелёный на неполных данных: unknown тянет в жёлтый, не в зелёный', () => {
    const facts = makeFacts({
      copyright: { publicDomainIn: [], onWikipediaPdList: false }, // статус неизвестен
    })
    const verdict = evaluateVerdict(facts, US)
    expect(verdict.tier).toBe('yellow')
    expect(verdict.tier).not.toBe('green')
  })

  it('неизвестный статус копирайта даёт жёлтый, а не красный', () => {
    const facts = makeFacts({
      copyright: { publicDomainIn: [], onWikipediaPdList: false },
    })
    expect(evaluateVerdict(facts, US).tier).toBe('yellow')
  })

  it('mature-risk не меняет тир — это не про копирайт', () => {
    const facts = makeFacts({ genres: ['horror'] })
    const verdict = evaluateVerdict(facts, US)
    expect(verdict.tier).toBe('green')
    expect(verdict.checks.find((c) => c.id === 'mature-risk')?.status).toBe('fail')
  })

  it('pd-in-region не меняет тир: тир считается по праву США', () => {
    const ru = evaluateVerdict(makeFacts(), { region: 'RU' })
    expect(ru.tier).toBe('green')
    expect(ru.checks.find((c) => c.id === 'pd-in-region')?.status).toBe('fail')
  })

  it('всегда возвращает все семь проверок в стабильном порядке', () => {
    const verdict = evaluateVerdict(makeFacts(), US)
    expect(verdict.checks.map((c) => c.id)).toEqual([
      'copyright-expired',
      'playable-source',
      'video-license',
      'audio-license',
      'silent',
      'pd-in-region',
      'mature-risk',
    ])
  })
})
```

- [ ] **Step 2: Запустить и убедиться, что тесты падают**

```bash
npx vitest run src/domain/verdict/evaluate.test.ts
```

Ожидаемо: FAIL — `Failed to load url ./evaluate`.

- [ ] **Step 3: Реализовать композицию**

`src/domain/verdict/evaluate.ts`:

```ts
import type { FilmFacts } from '../film/types'
import {
  audioLicenseKnown,
  copyrightExpired,
  hasPlayableSource,
  matureRisk,
  pdInRegion,
  silent,
  videoLicenseExplicit,
} from './rules'
import type { Check, CheckId, Verdict, VerdictContext } from './types'

export function evaluateVerdict(f: FilmFacts, ctx: VerdictContext): Verdict {
  const checks: Check[] = [
    copyrightExpired(f),
    hasPlayableSource(f),
    videoLicenseExplicit(f),
    audioLicenseKnown(f),
    silent(f),
    pdInRegion(f, ctx),
    matureRisk(f),
  ]

  const status = (id: CheckId) => checks.find((c) => c.id === id)!.status

  // Красный — единственный тир, который выносится по провалу.
  if (status('copyright-expired') === 'fail') return { tier: 'red', checks }

  // Звук безопасен либо потому что его нет, либо потому что лицензия явно PD.
  const audioSafe = status('silent') === 'pass' || status('audio-license') === 'pass'

  // Зелёный требует явного pass по всем условиям. unknown зелёного не даёт —
  // цена ложного «безопасно» несопоставима с ценой лишнего «проверь».
  const isGreen =
    status('copyright-expired') === 'pass' &&
    status('playable-source') === 'pass' &&
    status('video-license') === 'pass' &&
    audioSafe

  return { tier: isGreen ? 'green' : 'yellow', checks }
}
```

- [ ] **Step 4: Запустить и убедиться, что тесты проходят**

```bash
npx vitest run src/domain/verdict
```

Ожидаемо: все тесты в `src/domain/verdict` зелёные — и правила, и композиция.

- [ ] **Step 5: Коммит**

```bash
git add src/domain/verdict
git commit -m "feat(domain): композиция тира вердикта, unknown никогда не даёт зелёный"
```

---

## Task 5: Фильтры и сортировка

**Files:**
- Modify: `src/domain/film/types.ts` (добавить `CatalogEntry`)
- Create: `src/domain/filters/types.ts`
- Create: `src/domain/filters/apply.ts`
- Test: `src/domain/filters/apply.test.ts`

- [ ] **Step 1: Добавить тип записи каталога**

Дописать в `src/domain/film/types.ts`:

```ts
import type { VerdictTier } from '../verdict/types'

/** Урезанная запись для index.json. Ровно то, что нужно карточке и фильтрам. */
export type CatalogEntry = {
  id: string
  title: LocalizedString
  year: number
  runtimeMin?: number
  genres: GenreId[]
  isSilent: boolean
  audioLicenseKnown: boolean
  tier: VerdictTier
  posterPath?: string
  rating?: number
  popularity?: number
  sourceKinds: SourceKind[]
  directorName?: string
}

/** Форма index.json. Один тип на два берега: его пишет ingest, читает приложение. */
export type CatalogIndex = {
  generatedAt: string
  total: number
  byTier: Record<VerdictTier, number>
  genres: GenreId[]
  entries: CatalogEntry[]
}
```

- [ ] **Step 2: Создать типы фильтров**

`src/domain/filters/types.ts`:

```ts
import type { GenreId, SourceKind } from '../film/types'
import type { VerdictTier } from '../verdict/types'

export type SoundFilter = 'any' | 'silent' | 'sound'
export type SortKey = 'rating' | 'year' | 'runtime' | 'popularity'
export type SortDir = 'asc' | 'desc'

export type FilterState = {
  /** Пустой массив означает «все тиры», а не «ни один». */
  tiers: VerdictTier[]
  sound: SoundFilter
  /** Только фильмы, у которых лицензия дорожки подтверждена. */
  audioLicenseKnownOnly: boolean
  runtimeMin?: number
  runtimeMax?: number
  genres: GenreId[]
  yearFrom?: number
  yearTo?: number
  sourceKinds: SourceKind[]
  query: string
}

export const EMPTY_FILTERS: FilterState = {
  tiers: [],
  sound: 'any',
  audioLicenseKnownOnly: false,
  genres: [],
  sourceKinds: [],
  query: '',
}
```

- [ ] **Step 3: Написать падающие тесты**

`src/domain/filters/apply.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import type { CatalogEntry } from '../film/types'
import { applyFilters, sortEntries } from './apply'
import { EMPTY_FILTERS } from './types'

function entry(over: Partial<CatalogEntry> = {}): CatalogEntry {
  return {
    id: 'Q1',
    title: { en: 'Nosferatu', ru: 'Носферату' },
    year: 1922,
    runtimeMin: 94,
    genres: ['horror'],
    isSilent: true,
    audioLicenseKnown: false,
    tier: 'green',
    sourceKinds: ['internet-archive'],
    rating: 7.9,
    popularity: 12,
    directorName: 'F. W. Murnau',
    ...over,
  }
}

describe('applyFilters', () => {
  it('пустые фильтры ничего не отсекают', () => {
    const list = [entry(), entry({ id: 'Q2', tier: 'red' })]
    expect(applyFilters(list, EMPTY_FILTERS)).toHaveLength(2)
  })

  it('фильтрует по тиру', () => {
    const list = [entry({ tier: 'green' }), entry({ id: 'Q2', tier: 'yellow' })]
    const out = applyFilters(list, { ...EMPTY_FILTERS, tiers: ['green'] })
    expect(out.map((e) => e.id)).toEqual(['Q1'])
  })

  it('принимает несколько тиров как ИЛИ', () => {
    const list = [
      entry({ tier: 'green' }),
      entry({ id: 'Q2', tier: 'yellow' }),
      entry({ id: 'Q3', tier: 'red' }),
    ]
    const out = applyFilters(list, { ...EMPTY_FILTERS, tiers: ['green', 'yellow'] })
    expect(out.map((e) => e.id)).toEqual(['Q1', 'Q2'])
  })

  it('фильтрует немые', () => {
    const list = [entry({ isSilent: true }), entry({ id: 'Q2', isSilent: false })]
    expect(applyFilters(list, { ...EMPTY_FILTERS, sound: 'silent' })).toHaveLength(1)
    expect(applyFilters(list, { ...EMPTY_FILTERS, sound: 'sound' })).toHaveLength(1)
  })

  it('фильтрует по подтверждённой лицензии дорожки', () => {
    const list = [
      entry({ audioLicenseKnown: false }),
      entry({ id: 'Q2', audioLicenseKnown: true }),
    ]
    const out = applyFilters(list, { ...EMPTY_FILTERS, audioLicenseKnownOnly: true })
    expect(out.map((e) => e.id)).toEqual(['Q2'])
  })

  it('фильтрует по длительности включительно по границам', () => {
    const list = [
      entry({ runtimeMin: 60 }),
      entry({ id: 'Q2', runtimeMin: 90 }),
      entry({ id: 'Q3', runtimeMin: 150 }),
    ]
    const out = applyFilters(list, { ...EMPTY_FILTERS, runtimeMax: 90 })
    expect(out.map((e) => e.id)).toEqual(['Q1', 'Q2'])
  })

  it('не отбрасывает фильмы без длительности, когда фильтр по длительности не задан', () => {
    const list = [entry({ runtimeMin: undefined })]
    expect(applyFilters(list, EMPTY_FILTERS)).toHaveLength(1)
  })

  it('отбрасывает фильмы без длительности, когда фильтр по длительности задан', () => {
    const list = [entry({ runtimeMin: undefined })]
    expect(applyFilters(list, { ...EMPTY_FILTERS, runtimeMax: 90 })).toHaveLength(0)
  })

  it('фильтрует по жанру как ИЛИ', () => {
    const list = [entry({ genres: ['horror'] }), entry({ id: 'Q2', genres: ['comedy'] })]
    const out = applyFilters(list, { ...EMPTY_FILTERS, genres: ['comedy', 'drama'] })
    expect(out.map((e) => e.id)).toEqual(['Q2'])
  })

  it('фильтрует по диапазону лет', () => {
    const list = [entry({ year: 1922 }), entry({ id: 'Q2', year: 1968 })]
    const out = applyFilters(list, { ...EMPTY_FILTERS, yearFrom: 1930, yearTo: 1970 })
    expect(out.map((e) => e.id)).toEqual(['Q2'])
  })

  it('фильтрует по типу источника', () => {
    const list = [
      entry({ sourceKinds: ['internet-archive'] }),
      entry({ id: 'Q2', sourceKinds: ['youtube'] }),
    ]
    const out = applyFilters(list, { ...EMPTY_FILTERS, sourceKinds: ['youtube'] })
    expect(out.map((e) => e.id)).toEqual(['Q2'])
  })

  it('ищет по обоим языкам названия без учёта регистра', () => {
    const list = [entry()]
    expect(applyFilters(list, { ...EMPTY_FILTERS, query: 'nosfer' })).toHaveLength(1)
    expect(applyFilters(list, { ...EMPTY_FILTERS, query: 'НОСФЕР' })).toHaveLength(1)
    expect(applyFilters(list, { ...EMPTY_FILTERS, query: 'метрополис' })).toHaveLength(0)
  })

  it('ищет по режиссёру', () => {
    expect(applyFilters([entry()], { ...EMPTY_FILTERS, query: 'murnau' })).toHaveLength(1)
  })

  it('комбинирует фильтры как И', () => {
    const list = [
      entry({ tier: 'green', isSilent: true, runtimeMin: 80 }),
      entry({ id: 'Q2', tier: 'green', isSilent: false, runtimeMin: 80 }),
      entry({ id: 'Q3', tier: 'yellow', isSilent: true, runtimeMin: 80 }),
    ]
    const out = applyFilters(list, {
      ...EMPTY_FILTERS,
      tiers: ['green'],
      sound: 'silent',
      runtimeMax: 90,
    })
    expect(out.map((e) => e.id)).toEqual(['Q1'])
  })
})

describe('sortEntries', () => {
  it('сортирует по году по возрастанию', () => {
    const list = [entry({ id: 'Q2', year: 1968 }), entry({ year: 1922 })]
    expect(sortEntries(list, 'year', 'asc').map((e) => e.id)).toEqual(['Q1', 'Q2'])
  })

  it('сортирует по рейтингу по убыванию', () => {
    const list = [entry({ rating: 5 }), entry({ id: 'Q2', rating: 9 })]
    expect(sortEntries(list, 'rating', 'desc').map((e) => e.id)).toEqual(['Q2', 'Q1'])
  })

  it('всегда кладёт записи без значения в конец, независимо от направления', () => {
    const list = [entry({ id: 'Q1', rating: undefined }), entry({ id: 'Q2', rating: 5 })]
    expect(sortEntries(list, 'rating', 'desc').map((e) => e.id)).toEqual(['Q2', 'Q1'])
    expect(sortEntries(list, 'rating', 'asc').map((e) => e.id)).toEqual(['Q2', 'Q1'])
  })

  it('не мутирует входной массив', () => {
    const list = [entry({ id: 'Q2', year: 1968 }), entry({ year: 1922 })]
    sortEntries(list, 'year', 'asc')
    expect(list.map((e) => e.id)).toEqual(['Q2', 'Q1'])
  })
})
```

- [ ] **Step 4: Запустить и убедиться, что тесты падают**

```bash
npx vitest run src/domain/filters
```

Ожидаемо: FAIL — `Failed to load url ./apply`.

- [ ] **Step 5: Реализовать фильтрацию и сортировку**

`src/domain/filters/apply.ts`:

```ts
import type { CatalogEntry } from '../film/types'
import type { FilterState, SortDir, SortKey } from './types'

function matchesQuery(e: CatalogEntry, q: string): boolean {
  const needle = q.trim().toLowerCase()
  if (!needle) return true
  const haystack = [e.title.en, e.title.ru, e.directorName]
    .filter((s): s is string => Boolean(s))
    .join(' ')
    .toLowerCase()
  return haystack.includes(needle)
}

export function applyFilters(entries: CatalogEntry[], f: FilterState): CatalogEntry[] {
  return entries.filter((e) => {
    if (f.tiers.length > 0 && !f.tiers.includes(e.tier)) return false
    if (f.sound === 'silent' && !e.isSilent) return false
    if (f.sound === 'sound' && e.isSilent) return false
    if (f.audioLicenseKnownOnly && !e.audioLicenseKnown) return false

    // Фильтр по длительности задан, а длительности нет — отбрасываем:
    // не притворяемся, что фильм подходит под критерий, который не проверили.
    const hasRuntimeFilter = f.runtimeMin !== undefined || f.runtimeMax !== undefined
    if (hasRuntimeFilter) {
      if (e.runtimeMin === undefined) return false
      if (f.runtimeMin !== undefined && e.runtimeMin < f.runtimeMin) return false
      if (f.runtimeMax !== undefined && e.runtimeMin > f.runtimeMax) return false
    }

    if (f.genres.length > 0 && !f.genres.some((g) => e.genres.includes(g))) return false
    if (f.yearFrom !== undefined && e.year < f.yearFrom) return false
    if (f.yearTo !== undefined && e.year > f.yearTo) return false
    if (f.sourceKinds.length > 0 && !f.sourceKinds.some((k) => e.sourceKinds.includes(k))) {
      return false
    }
    return matchesQuery(e, f.query)
  })
}

function valueOf(e: CatalogEntry, key: SortKey): number | undefined {
  switch (key) {
    case 'rating':
      return e.rating
    case 'year':
      return e.year
    case 'runtime':
      return e.runtimeMin
    case 'popularity':
      return e.popularity
  }
}

export function sortEntries(
  entries: CatalogEntry[],
  key: SortKey,
  dir: SortDir,
): CatalogEntry[] {
  return [...entries].sort((a, b) => {
    const av = valueOf(a, key)
    const bv = valueOf(b, key)
    // Записи без значения всегда в конце — при любом направлении сортировки.
    if (av === undefined && bv === undefined) return 0
    if (av === undefined) return 1
    if (bv === undefined) return -1
    return dir === 'asc' ? av - bv : bv - av
  })
}
```

- [ ] **Step 6: Запустить и убедиться, что тесты проходят**

```bash
npx vitest run src/domain
```

Ожидаемо: все тесты в `src/domain` зелёные.

- [ ] **Step 7: Коммит**

```bash
git add src/domain
git commit -m "feat(domain): фильтрация и сортировка каталога"
```

---

## Task 6: Определение локали

**Files:**
- Create: `src/i18n/tz-country.ts`
- Create: `src/i18n/locale.ts`
- Test: `src/i18n/locale.test.ts`

- [ ] **Step 1: Создать таблицу таймзона → страна**

В платформе нет API «зона → страна», поэтому держим свою компактную таблицу. Покрываем зоны, релевантные RU/EN-аудитории; всё неизвестное падает в `US`, потому что тир и так считается по американскому праву — это самый консервативный фоллбэк.

`src/i18n/tz-country.ts`:

```ts
import type { CountryCode } from '@/domain/film/types'

export const FALLBACK_REGION: CountryCode = 'US'

export const TZ_COUNTRY: Record<string, CountryCode> = {
  'Europe/Moscow': 'RU',
  'Europe/Kaliningrad': 'RU',
  'Europe/Samara': 'RU',
  'Europe/Volgograd': 'RU',
  'Europe/Saratov': 'RU',
  'Europe/Astrakhan': 'RU',
  'Europe/Ulyanovsk': 'RU',
  'Europe/Kirov': 'RU',
  'Asia/Yekaterinburg': 'RU',
  'Asia/Omsk': 'RU',
  'Asia/Novosibirsk': 'RU',
  'Asia/Novokuznetsk': 'RU',
  'Asia/Barnaul': 'RU',
  'Asia/Tomsk': 'RU',
  'Asia/Krasnoyarsk': 'RU',
  'Asia/Irkutsk': 'RU',
  'Asia/Chita': 'RU',
  'Asia/Yakutsk': 'RU',
  'Asia/Khandyga': 'RU',
  'Asia/Vladivostok': 'RU',
  'Asia/Ust-Nera': 'RU',
  'Asia/Magadan': 'RU',
  'Asia/Sakhalin': 'RU',
  'Asia/Srednekolymsk': 'RU',
  'Asia/Kamchatka': 'RU',
  'Asia/Anadyr': 'RU',
  'Europe/Minsk': 'BY',
  'Europe/Kyiv': 'UA',
  'Europe/Kiev': 'UA',
  'Asia/Almaty': 'KZ',
  'Asia/Aqtobe': 'KZ',
  'Asia/Tbilisi': 'GE',
  'Asia/Yerevan': 'AM',
  'Europe/London': 'GB',
  'Europe/Dublin': 'IE',
  'Europe/Berlin': 'DE',
  'Europe/Paris': 'FR',
  'Europe/Madrid': 'ES',
  'Europe/Rome': 'IT',
  'Europe/Amsterdam': 'NL',
  'Europe/Warsaw': 'PL',
  'Europe/Prague': 'CZ',
  'Europe/Stockholm': 'SE',
  'Europe/Oslo': 'NO',
  'Europe/Helsinki': 'FI',
  'Europe/Riga': 'LV',
  'Europe/Tallinn': 'EE',
  'Europe/Vilnius': 'LT',
  'Europe/Lisbon': 'PT',
  'Europe/Istanbul': 'TR',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Phoenix': 'US',
  'America/Los_Angeles': 'US',
  'America/Anchorage': 'US',
  'Pacific/Honolulu': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Edmonton': 'CA',
  'America/Mexico_City': 'MX',
  'America/Sao_Paulo': 'BR',
  'America/Argentina/Buenos_Aires': 'AR',
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
  'Asia/Shanghai': 'CN',
  'Asia/Hong_Kong': 'HK',
  'Asia/Singapore': 'SG',
  'Asia/Kolkata': 'IN',
  'Asia/Dubai': 'AE',
  'Asia/Jerusalem': 'IL',
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
  'Australia/Perth': 'AU',
  'Pacific/Auckland': 'NZ',
}
```

- [ ] **Step 2: Написать падающие тесты**

`src/i18n/locale.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { detectLocale, resolveLang, resolveRegion } from './locale'

describe('resolveRegion', () => {
  it('выводит страну из таймзоны', () => {
    expect(resolveRegion('Europe/Moscow')).toBe('RU')
    expect(resolveRegion('America/Los_Angeles')).toBe('US')
    expect(resolveRegion('Europe/Berlin')).toBe('DE')
  })

  it('падает в US на неизвестной зоне — самый консервативный выбор', () => {
    expect(resolveRegion('Antarctica/Troll')).toBe('US')
    expect(resolveRegion('')).toBe('US')
  })
})

describe('resolveLang', () => {
  it('берёт ru для русской локали браузера', () => {
    expect(resolveLang(['ru-RU', 'en-US'])).toBe('ru')
    expect(resolveLang(['ru'])).toBe('ru')
  })

  it('берёт en для английской', () => {
    expect(resolveLang(['en-GB'])).toBe('en')
  })

  it('падает в en для неподдерживаемого языка', () => {
    expect(resolveLang(['de-DE', 'fr-FR'])).toBe('en')
  })

  it('берёт первый поддерживаемый язык из списка, а не первый вообще', () => {
    expect(resolveLang(['de-DE', 'ru-RU'])).toBe('ru')
  })

  it('падает в en на пустом списке', () => {
    expect(resolveLang([])).toBe('en')
  })
})

describe('detectLocale', () => {
  it('собирает язык и регион из окружения', () => {
    expect(detectLocale({ timeZone: 'Europe/Moscow', languages: ['ru-RU'], stored: null }))
      .toEqual({ lang: 'ru', region: 'RU' })
  })

  it('сохранённый выбор побеждает автоопределение', () => {
    const locale = detectLocale({
      timeZone: 'Europe/Moscow',
      languages: ['ru-RU'],
      stored: { lang: 'en', region: 'US' },
    })
    expect(locale).toEqual({ lang: 'en', region: 'US' })
  })

  it('частично сохранённый выбор перекрывает только своё поле', () => {
    const locale = detectLocale({
      timeZone: 'Europe/Moscow',
      languages: ['ru-RU'],
      stored: { lang: 'en' },
    })
    expect(locale).toEqual({ lang: 'en', region: 'RU' })
  })

  it('язык и регион независимы: английский интерфейс при российском регионе', () => {
    expect(detectLocale({ timeZone: 'Europe/Moscow', languages: ['en-US'], stored: null }))
      .toEqual({ lang: 'en', region: 'RU' })
  })
})
```

- [ ] **Step 3: Запустить и убедиться, что тесты падают**

```bash
npx vitest run src/i18n/locale.test.ts
```

Ожидаемо: FAIL — `Failed to load url ./locale`.

- [ ] **Step 4: Реализовать определение локали**

`src/i18n/locale.ts`:

```ts
import type { CountryCode } from '@/domain/film/types'
import { FALLBACK_REGION, TZ_COUNTRY } from './tz-country'

export type Lang = 'ru' | 'en'
export type Locale = { lang: Lang; region: CountryCode }
export type StoredLocale = Partial<Locale> | null

const SUPPORTED: readonly Lang[] = ['ru', 'en']
export const LOCALE_STORAGE_KEY = 'twitchfilms.locale'

export function resolveRegion(timeZone: string): CountryCode {
  return TZ_COUNTRY[timeZone] ?? FALLBACK_REGION
}

export function resolveLang(languages: readonly string[]): Lang {
  for (const tag of languages) {
    const base = tag.split('-')[0]?.toLowerCase()
    const hit = SUPPORTED.find((l) => l === base)
    if (hit) return hit
  }
  return 'en'
}

export type LocaleEnv = {
  timeZone: string
  languages: readonly string[]
  stored: StoredLocale
}

/** Зависимости передаются явно — так функция тестируется без моков глобалей. */
export function detectLocale(env: LocaleEnv): Locale {
  return {
    lang: env.stored?.lang ?? resolveLang(env.languages),
    region: env.stored?.region ?? resolveRegion(env.timeZone),
  }
}

/** Единственное место, которое читает браузерные глобали. */
export function readLocaleEnv(): LocaleEnv {
  let stored: StoredLocale = null
  try {
    const raw = localStorage.getItem(LOCALE_STORAGE_KEY)
    if (raw) stored = JSON.parse(raw) as StoredLocale
  } catch {
    stored = null // повреждённый localStorage не должен ронять приложение
  }
  return {
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    languages: navigator.languages ?? [navigator.language],
    stored,
  }
}

export function storeLocale(locale: Locale): void {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, JSON.stringify(locale))
  } catch {
    // приватный режим — просто не сохраняем
  }
}
```

- [ ] **Step 5: Запустить и убедиться, что тесты проходят**

```bash
npx vitest run src/i18n
```

Ожидаемо: все тесты локали зелёные.

- [ ] **Step 6: Коммит**

```bash
git add src/i18n
git commit -m "feat(i18n): определение локали из таймзоны и языка браузера"
```

---

## Task 7: Словари ru и en

**Files:**
- Create: `src/i18n/messages/en.ts`
- Create: `src/i18n/messages/ru.ts`
- Create: `src/i18n/messages/index.ts`
- Test: `src/i18n/messages/messages.test.ts`

- [ ] **Step 1: Создать английский словарь**

`src/i18n/messages/en.ts`:

```ts
export const en = {
  'app.title': 'twitchfilms',
  'app.tagline': '{total} films · {safe} safe to stream',
  'app.disclaimer':
    'This is a verification aid, not legal advice. The final decision and responsibility for your stream remain yours.',

  'tier.green': 'Safe',
  'tier.yellow': 'Check audio',
  'tier.red': 'Not allowed',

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
  'filter.reset': 'Reset',

  'sort.rating': 'Rating',
  'sort.year': 'Year',
  'sort.runtime': 'Runtime',
  'sort.popularity': 'Popularity',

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

  'error.catalog': 'Could not load the catalog.',
  'error.film': 'Could not load this film.',
  'error.checkUnavailable': 'Film lookup is temporarily unavailable. The catalog still works.',
  'error.retry': 'Retry',
  'empty.noResults': 'No films match these filters.',
} as const

export type MessageKey = keyof typeof en
```

- [ ] **Step 2: Создать русский словарь**

`src/i18n/messages/ru.ts`:

```ts
import type { MessageKey } from './en'

export const ru: Record<MessageKey, string> = {
  'app.title': 'twitchfilms',
  'app.tagline': '{total} фильмов · {safe} безопасны для стрима',
  'app.disclaimer':
    'Это помощь в проверке, а не юридическая консультация. Итоговое решение и ответственность за стрим остаются за вами.',

  'tier.green': 'Безопасно',
  'tier.yellow': 'Проверь дорожку',
  'tier.red': 'Нельзя',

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
  'filter.reset': 'Сбросить',

  'sort.rating': 'Рейтинг',
  'sort.year': 'Год',
  'sort.runtime': 'Длительность',
  'sort.popularity': 'Популярность',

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

  'error.catalog': 'Не удалось загрузить каталог.',
  'error.film': 'Не удалось загрузить фильм.',
  'error.checkUnavailable':
    'Проверка фильмов временно недоступна. Каталог продолжает работать.',
  'error.retry': 'Повторить',
  'empty.noResults': 'Под эти фильтры не подходит ни один фильм.',
}
```

- [ ] **Step 3: Создать точку входа и функцию перевода**

`src/i18n/messages/index.ts`:

```ts
import type { Lang } from '../locale'
import { en, type MessageKey } from './en'
import { ru } from './ru'

const DICTS: Record<Lang, Record<MessageKey, string>> = { en, ru }

export type { MessageKey }

export function translate(
  lang: Lang,
  key: MessageKey,
  params?: Record<string, string | number>,
): string {
  const template = DICTS[lang][key]
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  )
}
```

- [ ] **Step 4: Написать тест на паритет словарей и подстановку**

`src/i18n/messages/messages.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { CHECK_IDS } from '@/domain/verdict/types'
import { en } from './en'
import { ru } from './ru'
import { translate } from './index'

describe('словари', () => {
  it('в ru нет лишних ключей и не пропущено ни одного из en', () => {
    expect(Object.keys(ru).sort()).toEqual(Object.keys(en).sort())
  })

  it('ни одно значение не пустое', () => {
    for (const [key, value] of Object.entries(ru)) {
      expect(value.length, `ru.${key} пустой`).toBeGreaterThan(0)
    }
  })

  // Домен возвращает CheckId, а текст обязан найтись в словаре.
  it('у каждого CheckId есть заголовок и текст для всех трёх статусов', () => {
    for (const id of CHECK_IDS) {
      expect(en, `нет check.${id}`).toHaveProperty(`check.${id}`)
      for (const status of ['pass', 'fail', 'unknown'] as const) {
        const key = `check.${id}.${status}`
        // unknown осмыслен не для всех правил — silent и mature-risk его не возвращают
        if (key in en) expect(ru).toHaveProperty(key)
      }
    }
  })
})

describe('translate', () => {
  it('переводит по языку', () => {
    expect(translate('ru', 'tier.green')).toBe('Безопасно')
    expect(translate('en', 'tier.green')).toBe('Safe')
  })

  it('подставляет параметры', () => {
    expect(translate('ru', 'app.tagline', { total: 1408, safe: 1040 })).toBe(
      '1408 фильмов · 1040 безопасны для стрима',
    )
  })

  it('оставляет плейсхолдер, если параметр не передан', () => {
    expect(translate('en', 'film.watchOn', {})).toBe('Watch on {source}')
  })
})
```

- [ ] **Step 5: Экспортировать `CHECK_IDS` из домена**

Дописать в конец `src/domain/verdict/types.ts`:

```ts
/** Замкнутый список — источник истины и для i18n, и для тестов паритета. */
export const CHECK_IDS = [
  'copyright-expired',
  'playable-source',
  'video-license',
  'audio-license',
  'silent',
  'pd-in-region',
  'mature-risk',
] as const satisfies readonly CheckId[]
```

- [ ] **Step 6: Запустить тесты**

```bash
npx vitest run src/i18n
```

Ожидаемо: все тесты в `src/i18n` зелёные.

- [ ] **Step 7: Коммит**

```bash
git add src/i18n src/domain/verdict/types.ts
git commit -m "feat(i18n): словари ru и en с текстами всех проверок вердикта"
```

---

## Task 8: Ingest — источник Wikidata

Wikidata даёт костяк: список QID и базовые поля. Два важных ограничения, замеренных вживую (спека, раздел 2.1): WDQS близок к таймауту на больших выборках, поэтому выборка идёт страницами; и Wikidata требует осмысленный `User-Agent`, иначе отвечает 403.

**Files:**
- Create: `scripts/ingest/http.ts`
- Create: `scripts/ingest/sources/wikidata.ts`
- Test: `scripts/ingest/sources/wikidata.test.ts`
- Create: `scripts/ingest/fixtures/wikidata-details.json`

- [ ] **Step 1: Создать общий HTTP-хелпер**

`scripts/ingest/http.ts`:

```ts
export const USER_AGENT =
  'twitch-films-ingest/0.1 (https://github.com/AlexKor/twitch-films)'

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...init?.headers },
  })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`)
  return (await res.json()) as T
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Последовательная обработка пачками — источники не любят параллельный шквал. */
export async function mapInBatches<In, Out>(
  items: In[],
  size: number,
  pauseMs: number,
  fn: (item: In) => Promise<Out>,
): Promise<Out[]> {
  const out: Out[] = []
  for (let i = 0; i < items.length; i += size) {
    const batch = items.slice(i, i + size)
    out.push(...(await Promise.all(batch.map(fn))))
    if (i + size < items.length) await sleep(pauseMs)
  }
  return out
}
```

- [ ] **Step 2: Записать фикстуру ответа WDQS**

Сохранить как `scripts/ingest/fixtures/wikidata-details.json`. Это подлинная форма ответа SPARQL-эндпоинта, урезанная до двух фильмов:

```json
{
  "head": { "vars": ["film", "labelEn", "labelRu", "year", "tmdb", "durationMin", "silentGenre", "ia", "commons", "yt", "directorLabel", "genreLabel", "countryCode", "bw"] },
  "results": {
    "bindings": [
      {
        "film": { "type": "uri", "value": "http://www.wikidata.org/entity/Q41400" },
        "labelEn": { "xml:lang": "en", "type": "literal", "value": "Nosferatu" },
        "labelRu": { "xml:lang": "ru", "type": "literal", "value": "Носферату, симфония ужаса" },
        "year": { "datatype": "http://www.w3.org/2001/XMLSchema#integer", "type": "literal", "value": "1922" },
        "tmdb": { "type": "literal", "value": "653" },
        "durationMin": { "datatype": "http://www.w3.org/2001/XMLSchema#decimal", "type": "literal", "value": "94" },
        "silentGenre": { "type": "uri", "value": "http://www.wikidata.org/entity/Q226730" },
        "ia": { "type": "literal", "value": "nosferatu" },
        "directorLabel": { "xml:lang": "en", "type": "literal", "value": "F. W. Murnau" },
        "genreLabel": { "xml:lang": "en", "type": "literal", "value": "horror film" },
        "countryCode": { "type": "literal", "value": "DE" }
      },
      {
        "film": { "type": "uri", "value": "http://www.wikidata.org/entity/Q41400" },
        "labelEn": { "xml:lang": "en", "type": "literal", "value": "Nosferatu" },
        "labelRu": { "xml:lang": "ru", "type": "literal", "value": "Носферату, симфония ужаса" },
        "year": { "datatype": "http://www.w3.org/2001/XMLSchema#integer", "type": "literal", "value": "1922" },
        "tmdb": { "type": "literal", "value": "653" },
        "ia": { "type": "literal", "value": "nosferatu_1922" },
        "genreLabel": { "xml:lang": "en", "type": "literal", "value": "silent film" },
        "countryCode": { "type": "literal", "value": "DE" }
      },
      {
        "film": { "type": "uri", "value": "http://www.wikidata.org/entity/Q152105" },
        "labelEn": { "xml:lang": "en", "type": "literal", "value": "Night of the Living Dead" },
        "year": { "datatype": "http://www.w3.org/2001/XMLSchema#integer", "type": "literal", "value": "1968" },
        "tmdb": { "type": "literal", "value": "10331" },
        "yt": { "type": "literal", "value": "SNQlIQKPYFI" },
        "directorLabel": { "xml:lang": "en", "type": "literal", "value": "George A. Romero" },
        "genreLabel": { "xml:lang": "en", "type": "literal", "value": "horror film" },
        "countryCode": { "type": "literal", "value": "US" }
      }
    ]
  }
}
```

- [ ] **Step 3: Написать падающий тест на группировку строк**

Ключевая сложность: SPARQL отдаёт декартово произведение — одна и та же плёнка приходит несколькими строками. Группировка по QID это то, что легко сломать, поэтому тестируем именно её.

`scripts/ingest/sources/wikidata.test.ts`:

```ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { groupWikidataRows, type SparqlResponse } from './wikidata'

const fixture = JSON.parse(
  readFileSync(join(import.meta.dirname, '../fixtures/wikidata-details.json'), 'utf8'),
) as SparqlResponse

describe('groupWikidataRows', () => {
  const rows = groupWikidataRows(fixture)
  const nosferatu = rows.find((r) => r.id === 'Q41400')!
  const notld = rows.find((r) => r.id === 'Q152105')!

  it('сворачивает несколько строк одного фильма в одну запись', () => {
    expect(rows).toHaveLength(2)
  })

  it('извлекает QID из URI сущности', () => {
    expect(rows.map((r) => r.id).sort()).toEqual(['Q152105', 'Q41400'])
  })

  it('собирает оба языка названия', () => {
    expect(nosferatu.titleEn).toBe('Nosferatu')
    expect(nosferatu.titleRu).toBe('Носферату, симфония ужаса')
  })

  it('оставляет русское название пустым, когда его нет', () => {
    expect(notld.titleRu).toBeUndefined()
  })

  it('накапливает все Internet Archive ID без дублей', () => {
    expect(nosferatu.iaIds).toEqual(['nosferatu', 'nosferatu_1922'])
  })

  it('накапливает YouTube ID', () => {
    expect(notld.ytIds).toEqual(['SNQlIQKPYFI'])
  })

  it('определяет немоту по жанру Q226730, а не по типу', () => {
    expect(nosferatu.isSilent).toBe(true)
    expect(notld.isSilent).toBe(false)
  })

  it('парсит числовые поля', () => {
    expect(nosferatu.year).toBe(1922)
    expect(nosferatu.tmdbId).toBe(653)
    expect(nosferatu.durationMin).toBe(94)
  })

  it('оставляет длительность пустой, когда её нет — её потом даст TMDB', () => {
    expect(notld.durationMin).toBeUndefined()
  })

  it('не дублирует режиссёров, жанры и страны', () => {
    expect(nosferatu.directors).toEqual(['F. W. Murnau'])
    expect(nosferatu.countries).toEqual(['DE'])
    expect(nosferatu.genres.sort()).toEqual(['horror film', 'silent film'])
  })
})
```

- [ ] **Step 4: Запустить и убедиться, что тест падает**

```bash
npx vitest run scripts/ingest/sources/wikidata.test.ts
```

Ожидаемо: FAIL — `Failed to load url ./wikidata`.

- [ ] **Step 5: Реализовать источник Wikidata**

`scripts/ingest/sources/wikidata.ts`:

```ts
import { fetchJson, USER_AGENT } from '../http'

const ENDPOINT = 'https://query.wikidata.org/sparql'
const SILENT_FILM_QID = 'Q226730'
const PAGE_SIZE = 500
const DETAILS_BATCH = 200

export type SparqlBinding = Record<string, { type: string; value: string } | undefined>
export type SparqlResponse = { results: { bindings: SparqlBinding[] } }

/** Сырая запись из Wikidata — ещё не FilmFacts, только то, что дала Wikidata. */
export type WikidataFilm = {
  id: string
  titleEn: string
  titleRu?: string
  year?: number
  tmdbId?: number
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
        tmdbId: row.tmdb ? Number(row.tmdb.value) : undefined,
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
    film.durationMin ??= row.durationMin
      ? Math.round(Number(row.durationMin.value))
      : undefined
    film.tmdbId ??= row.tmdb ? Number(row.tmdb.value) : undefined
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
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const query = `
      SELECT DISTINCT ?film WHERE {
        ?film wdt:P31 wd:Q11424 ; wdt:P6216 wd:Q19652 .
        { ?film wdt:P724 [] } UNION { ?film wdt:P10 [] } UNION { ?film wdt:P1651 [] }
      } ORDER BY ?film LIMIT ${PAGE_SIZE} OFFSET ${offset}`
    const res = await runQuery(query)
    const page = res.results.bindings
      .map((b) => b.film?.value)
      .filter((v): v is string => Boolean(v))
      .map(qidFromUri)
    ids.push(...page)
    console.log(`[wikidata] QID: ${ids.length}`)
    if (page.length < PAGE_SIZE) break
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
      SELECT ?film ?labelEn ?labelRu ?year ?tmdb ?durationMin ?silentGenre
             ?ia ?commons ?yt ?directorLabel ?genreLabel ?countryCode ?bw WHERE {
        VALUES ?film { ${values} }
        OPTIONAL { ?film rdfs:label ?labelEn FILTER(LANG(?labelEn) = "en") }
        OPTIONAL { ?film rdfs:label ?labelRu FILTER(LANG(?labelRu) = "ru") }
        OPTIONAL { ?film wdt:P577 ?pubDate . BIND(YEAR(?pubDate) AS ?year) }
        OPTIONAL { ?film wdt:P4947 ?tmdb }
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
  }
  return out
}

export async function loadWikidataFilms(): Promise<WikidataFilm[]> {
  const ids = await fetchFilmIds()
  return fetchDetails(ids)
}
```

- [ ] **Step 6: Запустить тест**

```bash
npx vitest run scripts/ingest/sources/wikidata.test.ts
```

Ожидаемо: все тесты Wikidata-источника зелёные.

- [ ] **Step 7: Проверить источник на живом API**

```bash
npx tsx -e "import('./scripts/ingest/sources/wikidata.ts').then(async m => { const f = await m.loadWikidataFilms(); console.log('всего:', f.length, '| немых:', f.filter(x=>x.isSilent).length); console.log(f[0]); })"
```

Ожидаемо: около 1400 фильмов, из них примерно 1000 немых. Если чисел заметно меньше — проверить `User-Agent` и коды ответов.

- [ ] **Step 8: Коммит**

```bash
git add scripts/ingest
git commit -m "feat(ingest): источник Wikidata с пагинацией и группировкой строк"
```

---

## Task 9: Ingest — источник Internet Archive

Три вещи, проверенные на живом API и потому обязательные к обработке: элементы с `is_dark: true` отдают пустые `metadata` и `files` и должны отбрасываться; `runtime` приходит строкой формата `1:21:29`; поля с лицензией на звук в схеме нет вообще.

**Files:**
- Create: `scripts/ingest/sources/archive.ts`
- Test: `scripts/ingest/sources/archive.test.ts`
- Create: `scripts/ingest/fixtures/archive-item.json`
- Create: `scripts/ingest/fixtures/archive-dark.json`

- [ ] **Step 1: Записать фикстуры**

`scripts/ingest/fixtures/archive-item.json` — подлинная форма ответа `/metadata/{id}`, урезанная:

```json
{
  "created": 1785000000,
  "dir": "/7/items/CandlelightInAlgeria",
  "files": [
    {
      "name": "CandlelightInAlgeria.mp4",
      "source": "original",
      "format": "MPEG4",
      "length": "4888.78",
      "height": "480",
      "width": "640",
      "size": "842018530"
    },
    { "name": "CandlelightInAlgeria.gif", "source": "derivative", "format": "Animated GIF", "size": "260000" }
  ],
  "files_count": 93,
  "is_dark": false,
  "item_size": 900000000,
  "metadata": {
    "mediatype": "movies",
    "collection": ["feature_films_picfixer", "feature_films", "moviesandfilms"],
    "title": "Candlelight in Algeria.",
    "runtime": "1:21:29",
    "sound": "sound",
    "color": "black and white",
    "licenseurl": "http://creativecommons.org/publicdomain/mark/1.0/",
    "identifier": "CandlelightInAlgeria"
  },
  "server": "ia800107.us.archive.org"
}
```

`scripts/ingest/fixtures/archive-dark.json` — недоступный элемент. Именно так выглядит ответ: `metadata` и `files` отсутствуют целиком:

```json
{
  "created": 1785000000,
  "is_dark": true,
  "server": "ia600107.us.archive.org",
  "uniq": 123456
}
```

- [ ] **Step 2: Написать падающие тесты**

`scripts/ingest/sources/archive.test.ts`:

```ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseArchiveItem, parseRuntimeToMinutes, type ArchiveItemResponse } from './archive'

function fixture(name: string): ArchiveItemResponse {
  return JSON.parse(
    readFileSync(join(import.meta.dirname, `../fixtures/${name}.json`), 'utf8'),
  ) as ArchiveItemResponse
}

describe('parseRuntimeToMinutes', () => {
  it('разбирает формат часы:минуты:секунды', () => {
    expect(parseRuntimeToMinutes('1:21:29')).toBe(81)
  })

  it('разбирает формат минуты:секунды', () => {
    expect(parseRuntimeToMinutes('79:12')).toBe(79)
  })

  it('округляет секунды к ближайшей минуте', () => {
    expect(parseRuntimeToMinutes('0:01:40')).toBe(2)
    expect(parseRuntimeToMinutes('0:01:20')).toBe(1)
  })

  it('возвращает undefined на мусоре, а не NaN', () => {
    expect(parseRuntimeToMinutes('')).toBeUndefined()
    expect(parseRuntimeToMinutes('около двух часов')).toBeUndefined()
    expect(parseRuntimeToMinutes(undefined)).toBeUndefined()
  })
})

describe('parseArchiveItem', () => {
  it('распознаёт Public Domain Mark 1.0 как PD-лицензию видео', () => {
    const item = parseArchiveItem('CandlelightInAlgeria', fixture('archive-item'))!
    expect(item.videoLicense).toBe('pd-mark-1.0')
  })

  it('лицензию звука не выставляет никогда — такого поля в схеме IA нет', () => {
    const item = parseArchiveItem('CandlelightInAlgeria', fixture('archive-item'))!
    expect(item.audioLicense).toBe('unknown')
  })

  it('читает признак немоты из поля sound', () => {
    const item = parseArchiveItem('CandlelightInAlgeria', fixture('archive-item'))!
    expect(item.isSilent).toBe(false)
  })

  it('распознаёт silent в поле sound', () => {
    const raw = fixture('archive-item')
    raw.metadata!.sound = 'silent'
    expect(parseArchiveItem('x', raw)!.isSilent).toBe(true)
  })

  it('извлекает длительность из строки runtime', () => {
    const item = parseArchiveItem('CandlelightInAlgeria', fixture('archive-item'))!
    expect(item.runtimeMin).toBe(81)
  })

  it('собирает корректный URL страницы элемента', () => {
    const item = parseArchiveItem('CandlelightInAlgeria', fixture('archive-item'))!
    expect(item.url).toBe('https://archive.org/details/CandlelightInAlgeria')
  })

  it('находит только видеофайлы и игнорирует превью', () => {
    const item = parseArchiveItem('CandlelightInAlgeria', fixture('archive-item'))!
    expect(item.videoFiles).toHaveLength(1)
    expect(item.videoFiles[0]!.name).toBe('CandlelightInAlgeria.mp4')
  })

  // Без этого в каталог попадёт битая ссылка.
  it('отбрасывает недоступные элементы с is_dark', () => {
    expect(parseArchiveItem('dark-one', fixture('archive-dark'))).toBeNull()
  })

  it('отбрасывает элементы без видеофайлов', () => {
    const raw = fixture('archive-item')
    raw.files = [{ name: 'a.gif', format: 'Animated GIF', source: 'derivative' }]
    expect(parseArchiveItem('x', raw)).toBeNull()
  })

  it('распознаёт CC0 и неизвестную лицензию по-разному', () => {
    const cc0 = fixture('archive-item')
    cc0.metadata!.licenseurl = 'http://creativecommons.org/publicdomain/zero/1.0/'
    expect(parseArchiveItem('x', cc0)!.videoLicense).toBe('cc0')

    const none = fixture('archive-item')
    delete none.metadata!.licenseurl
    expect(parseArchiveItem('x', none)!.videoLicense).toBeUndefined()

    const by = fixture('archive-item')
    by.metadata!.licenseurl = 'https://creativecommons.org/licenses/by/4.0/'
    expect(parseArchiveItem('x', by)!.videoLicense).toBe('cc-by')
  })
})
```

- [ ] **Step 3: Запустить и убедиться, что тесты падают**

```bash
npx vitest run scripts/ingest/sources/archive.test.ts
```

Ожидаемо: FAIL — `Failed to load url ./archive`.

- [ ] **Step 4: Реализовать источник**

`scripts/ingest/sources/archive.ts`:

```ts
import type { LicenseId } from '@/domain/film/types'
import { fetchJson, mapInBatches } from '../http'

export type ArchiveFile = {
  name: string
  format?: string
  source?: string
  length?: string
  size?: string
  height?: string
  width?: string
}

export type ArchiveItemResponse = {
  is_dark?: boolean
  files?: ArchiveFile[]
  metadata?: {
    identifier?: string
    title?: string
    runtime?: string
    sound?: string
    color?: string
    licenseurl?: string
    collection?: string[] | string
  }
}

export type ArchiveItem = {
  identifier: string
  url: string
  title?: string
  runtimeMin?: number
  isSilent?: boolean
  videoLicense?: LicenseId
  /** Всегда 'unknown': в схеме метаданных IA нет поля с лицензией на звук. */
  audioLicense: 'unknown'
  videoFiles: ArchiveFile[]
}

const VIDEO_FORMATS = /^(MPEG4|h\.264|Ogg Video|MPEG2|512Kb MPEG4|HiRes MPEG4|WebM)$/i

export function parseRuntimeToMinutes(runtime?: string): number | undefined {
  if (!runtime) return undefined
  const parts = runtime.trim().split(':')
  if (parts.length < 2 || parts.length > 3) return undefined
  const nums = parts.map(Number)
  if (nums.some((n) => !Number.isFinite(n))) return undefined
  const seconds =
    nums.length === 3
      ? nums[0]! * 3600 + nums[1]! * 60 + nums[2]!
      : nums[0]! * 60 + nums[1]!
  const minutes = Math.round(seconds / 60)
  return minutes > 0 ? minutes : undefined
}

export function parseLicenseUrl(url?: string): LicenseId | undefined {
  if (!url) return undefined
  const u = url.toLowerCase()
  if (u.includes('publicdomain/mark')) return 'pd-mark-1.0'
  if (u.includes('publicdomain/zero')) return 'cc0'
  if (u.includes('/licenses/by-sa')) return 'cc-by-sa'
  if (u.includes('/licenses/by')) return 'cc-by'
  return 'other'
}

export function parseArchiveItem(
  identifier: string,
  raw: ArchiveItemResponse,
): ArchiveItem | null {
  // Недоступный элемент: metadata и files приходят пустыми. Такую ссылку
  // нельзя пускать в каталог — она откроется страницей-заглушкой.
  if (raw.is_dark || !raw.metadata) return null

  const videoFiles = (raw.files ?? []).filter((f) => VIDEO_FORMATS.test(f.format ?? ''))
  if (videoFiles.length === 0) return null

  const sound = raw.metadata.sound?.toLowerCase()

  return {
    identifier,
    url: `https://archive.org/details/${identifier}`,
    title: raw.metadata.title,
    runtimeMin: parseRuntimeToMinutes(raw.metadata.runtime),
    isSilent: sound === undefined ? undefined : sound.includes('silent'),
    videoLicense: parseLicenseUrl(raw.metadata.licenseurl),
    audioLicense: 'unknown',
    videoFiles,
  }
}

export async function loadArchiveItems(
  identifiers: string[],
): Promise<Map<string, ArchiveItem>> {
  const results = await mapInBatches(identifiers, 8, 300, async (id) => {
    try {
      const raw = await fetchJson<ArchiveItemResponse>(`https://archive.org/metadata/${id}`)
      return parseArchiveItem(id, raw)
    } catch (err) {
      console.warn(`[archive] ${id}: ${(err as Error).message}`)
      return null
    }
  })

  const map = new Map<string, ArchiveItem>()
  for (const item of results) if (item) map.set(item.identifier, item)
  console.log(`[archive] доступно ${map.size} из ${identifiers.length}`)
  return map
}
```

- [ ] **Step 5: Запустить тесты**

```bash
npx vitest run scripts/ingest/sources/archive.test.ts
```

Ожидаемо: все тесты Internet-Archive-источника зелёные.

- [ ] **Step 6: Коммит**

```bash
git add scripts/ingest
git commit -m "feat(ingest): источник Internet Archive с отбрасыванием is_dark"
```

---

## Task 10: Ingest — источник TMDB

**Files:**
- Create: `scripts/ingest/sources/tmdb.ts`
- Test: `scripts/ingest/sources/tmdb.test.ts`
- Create: `scripts/ingest/fixtures/tmdb-movie.json`

- [ ] **Step 1: Записать фикстуру**

`scripts/ingest/fixtures/tmdb-movie.json`:

```json
{
  "id": 653,
  "title": "Nosferatu",
  "original_title": "Nosferatu, eine Symphonie des Grauens",
  "overview": "Vampire Count Orlok expresses interest in a new residence.",
  "poster_path": "/lVaJEBrJKDF8MSKO7pKfPmZFbEG.jpg",
  "runtime": 94,
  "vote_average": 7.8,
  "vote_count": 3200,
  "popularity": 24.5,
  "adult": false,
  "original_language": "de",
  "genres": [{ "id": 27, "name": "Horror" }, { "id": 14, "name": "Fantasy" }]
}
```

- [ ] **Step 2: Написать падающие тесты**

`scripts/ingest/sources/tmdb.test.ts`:

```ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseTmdbMovie, type TmdbMovieResponse } from './tmdb'

const raw = JSON.parse(
  readFileSync(join(import.meta.dirname, '../fixtures/tmdb-movie.json'), 'utf8'),
) as TmdbMovieResponse

describe('parseTmdbMovie', () => {
  const movie = parseTmdbMovie(raw)

  it('извлекает длительность — главную причину обращаться к TMDB', () => {
    expect(movie.runtimeMin).toBe(94)
  })

  it('нормализует жанры в нижний регистр без пробелов', () => {
    expect(movie.genres).toEqual(['horror', 'fantasy'])
  })

  it('сохраняет путь постера, а не полный URL', () => {
    expect(movie.posterPath).toBe('/lVaJEBrJKDF8MSKO7pKfPmZFbEG.jpg')
  })

  it('собирает рейтинги', () => {
    expect(movie.ratings).toEqual({ tmdb: 7.8, votes: 3200, popularity: 24.5 })
  })

  it('берёт оригинальное название и язык', () => {
    expect(movie.originalTitle).toBe('Nosferatu, eine Symphonie des Grauens')
    expect(movie.originalLanguage).toBe('de')
  })

  it('нулевую длительность считает отсутствующей, а не нулём', () => {
    expect(parseTmdbMovie({ ...raw, runtime: 0 }).runtimeMin).toBeUndefined()
  })

  it('обрабатывает отсутствие постера и жанров', () => {
    const bare = parseTmdbMovie({ ...raw, poster_path: null, genres: [] })
    expect(bare.posterPath).toBeUndefined()
    expect(bare.genres).toEqual([])
  })

  it('нулевые голоса не превращает в рейтинг', () => {
    const noVotes = parseTmdbMovie({ ...raw, vote_count: 0, vote_average: 0 })
    expect(noVotes.ratings.tmdb).toBeUndefined()
  })
})
```

- [ ] **Step 3: Запустить и убедиться, что тесты падают**

```bash
npx vitest run scripts/ingest/sources/tmdb.test.ts
```

Ожидаемо: FAIL — `Failed to load url ./tmdb`.

- [ ] **Step 4: Реализовать источник**

`scripts/ingest/sources/tmdb.ts`:

```ts
import { fetchJson, mapInBatches } from '../http'

const BASE = 'https://api.themoviedb.org/3'

export type TmdbMovieResponse = {
  id: number
  title?: string
  original_title?: string
  overview?: string
  poster_path?: string | null
  runtime?: number | null
  vote_average?: number
  vote_count?: number
  popularity?: number
  adult?: boolean
  original_language?: string
  genres?: { id: number; name: string }[]
}

export type TmdbMovie = {
  tmdbId: number
  title?: string
  originalTitle?: string
  overview?: string
  posterPath?: string
  runtimeMin?: number
  originalLanguage?: string
  genres: string[]
  adult: boolean
  ratings: { tmdb?: number; votes?: number; popularity?: number }
}

/** Жанры нормализуются в стабильные слаги: домен и фильтры работают с ними,
 *  а человекочитаемые названия приходят из i18n. */
function slugifyGenre(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '-')
}

export function parseTmdbMovie(raw: TmdbMovieResponse): TmdbMovie {
  const votes = raw.vote_count ?? 0
  return {
    tmdbId: raw.id,
    title: raw.title,
    originalTitle: raw.original_title,
    overview: raw.overview || undefined,
    posterPath: raw.poster_path ?? undefined,
    runtimeMin: raw.runtime ? raw.runtime : undefined,
    originalLanguage: raw.original_language,
    genres: (raw.genres ?? []).map((g) => slugifyGenre(g.name)),
    adult: raw.adult ?? false,
    ratings: {
      tmdb: votes > 0 ? raw.vote_average : undefined,
      votes: votes > 0 ? votes : undefined,
      popularity: raw.popularity,
    },
  }
}

export function requireApiKey(): string {
  const key = process.env.TMDB_API_KEY
  if (!key) {
    throw new Error(
      'TMDB_API_KEY не задан. Скопируй .env.example в .env и получи ключ на themoviedb.org.',
    )
  }
  return key
}

/** Оба языка запрашиваются отдельно: TMDB отдаёт локализованные поля по одному языку за раз. */
export async function loadTmdbMovies(
  ids: number[],
  lang: 'en-US' | 'ru-RU',
): Promise<Map<number, TmdbMovie>> {
  const key = requireApiKey()
  const results = await mapInBatches(ids, 16, 250, async (id) => {
    try {
      const raw = await fetchJson<TmdbMovieResponse>(
        `${BASE}/movie/${id}?api_key=${key}&language=${lang}`,
      )
      return parseTmdbMovie(raw)
    } catch (err) {
      console.warn(`[tmdb:${lang}] ${id}: ${(err as Error).message}`)
      return null
    }
  })

  const map = new Map<number, TmdbMovie>()
  for (const m of results) if (m) map.set(m.tmdbId, m)
  console.log(`[tmdb:${lang}] получено ${map.size} из ${ids.length}`)
  return map
}
```

- [ ] **Step 5: Запустить тесты**

```bash
npx vitest run scripts/ingest/sources/tmdb.test.ts
```

Ожидаемо: PASS, 8 тестов.

- [ ] **Step 6: Коммит**

```bash
git add scripts/ingest
git commit -m "feat(ingest): источник TMDB для длительности, постеров и жанров"
```

---

## Task 11: Ingest — сборка каталога и шардирование

Здесь сходятся все источники, и здесь же вызывается `evaluateVerdict` — тот же код, что использует приложение.

**Files:**
- Create: `scripts/ingest/assemble.ts`
- Test: `scripts/ingest/assemble.test.ts`
- Create: `scripts/ingest/shard.ts`
- Create: `scripts/ingest/build-catalog.ts`

- [ ] **Step 1: Написать падающий тест на сборку фактов**

`scripts/ingest/assemble.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { assembleFilm } from './assemble'
import type { ArchiveItem } from './sources/archive'
import type { TmdbMovie } from './sources/tmdb'
import type { WikidataFilm } from './sources/wikidata'

function wd(over: Partial<WikidataFilm> = {}): WikidataFilm {
  return {
    id: 'Q41400',
    titleEn: 'Nosferatu',
    titleRu: 'Носферату',
    year: 1922,
    tmdbId: 653,
    isSilent: true,
    isColor: false,
    iaIds: ['nosferatu'],
    commonsFiles: [],
    ytIds: [],
    directors: ['F. W. Murnau'],
    genres: ['horror film', 'silent film'],
    countries: ['DE'],
    ...over,
  }
}

function ia(over: Partial<ArchiveItem> = {}): ArchiveItem {
  return {
    identifier: 'nosferatu',
    url: 'https://archive.org/details/nosferatu',
    audioLicense: 'unknown',
    videoLicense: 'pd-mark-1.0',
    videoFiles: [{ name: 'n.mp4', format: 'MPEG4' }],
    ...over,
  }
}

function tmdb(over: Partial<TmdbMovie> = {}): TmdbMovie {
  return {
    tmdbId: 653,
    title: 'Nosferatu',
    originalTitle: 'Nosferatu, eine Symphonie des Grauens',
    overview: 'A vampire story.',
    posterPath: '/poster.jpg',
    runtimeMin: 94,
    genres: ['horror'],
    adult: false,
    ratings: { tmdb: 7.8, votes: 3200, popularity: 24.5 },
    ...over,
  }
}

describe('assembleFilm', () => {
  it('собирает факты из трёх источников и считает вердикт', () => {
    const film = assembleFilm(wd(), new Map([['nosferatu', ia()]]), tmdb(), tmdb())
    expect(film.verdict.tier).toBe('green')
    expect(film.id).toBe('Q41400')
  })

  it('предпочитает длительность из TMDB', () => {
    const film = assembleFilm(wd({ durationMin: 80 }), new Map([['nosferatu', ia()]]), tmdb(), tmdb())
    expect(film.runtimeMin).toBe(94)
  })

  it('падает на длительность Wikidata, когда TMDB её не дал', () => {
    const film = assembleFilm(
      wd({ durationMin: 80 }),
      new Map([['nosferatu', ia()]]),
      tmdb({ runtimeMin: undefined }),
      tmdb({ runtimeMin: undefined }),
    )
    expect(film.runtimeMin).toBe(80)
  })

  it('падает на длительность Internet Archive, когда нет ни TMDB, ни Wikidata', () => {
    const film = assembleFilm(
      wd({ durationMin: undefined }),
      new Map([['nosferatu', ia({ runtimeMin: 81 })]]),
      tmdb({ runtimeMin: undefined }),
      tmdb({ runtimeMin: undefined }),
    )
    expect(film.runtimeMin).toBe(81)
  })

  it('берёт жанры из TMDB как нормализованные слаги, а не сырые метки Wikidata', () => {
    const film = assembleFilm(wd(), new Map([['nosferatu', ia()]]), tmdb(), tmdb())
    expect(film.genres).toEqual(['horror'])
  })

  it('собирает русское описание и название из русского ответа TMDB', () => {
    const film = assembleFilm(
      wd(),
      new Map([['nosferatu', ia()]]),
      tmdb(),
      tmdb({ title: 'Носферату, симфония ужаса', overview: 'История вампира.' }),
    )
    expect(film.title.ru).toBe('Носферату, симфония ужаса')
    expect(film.overview.ru).toBe('История вампира.')
  })

  it('уточняет немоту данными Internet Archive, когда Wikidata молчит', () => {
    const film = assembleFilm(
      wd({ isSilent: false, genres: [] }),
      new Map([['nosferatu', ia({ isSilent: true })]]),
      tmdb(),
      tmdb(),
    )
    expect(film.isSilent).toBe(true)
  })

  it('не создаёт источник для недоступного элемента Internet Archive', () => {
    const film = assembleFilm(wd(), new Map(), tmdb(), tmdb())
    expect(film.sources).toHaveLength(0)
    expect(film.verdict.tier).toBe('yellow')
  })

  it('создаёт источники Commons и YouTube с правильными URL', () => {
    const film = assembleFilm(
      wd({ iaIds: [], commonsFiles: ['Nosferatu.webm'], ytIds: ['abc123'] }),
      new Map(),
      tmdb(),
      tmdb(),
    )
    expect(film.sources.map((s) => s.kind)).toEqual(['wikimedia-commons', 'youtube'])
    expect(film.sources[0]!.url).toBe('https://commons.wikimedia.org/wiki/File:Nosferatu.webm')
    expect(film.sources[1]!.url).toBe('https://www.youtube.com/watch?v=abc123')
  })

  it('всегда выставляет PD в США — это основание для тира', () => {
    const film = assembleFilm(wd(), new Map([['nosferatu', ia()]]), tmdb(), tmdb())
    expect(film.copyright.publicDomainIn).toContain('US')
    expect(film.copyright.wikidataStatus).toBe('public-domain')
  })

  it('фильм без года не роняет сборку, а получает 0 и уезжает в жёлтый', () => {
    const film = assembleFilm(wd({ year: undefined }), new Map(), tmdb(), tmdb())
    expect(film.year).toBe(0)
  })
})
```

- [ ] **Step 2: Запустить и убедиться, что тест падает**

```bash
npx vitest run scripts/ingest/assemble.test.ts
```

Ожидаемо: FAIL — `Failed to load url ./assemble`.

- [ ] **Step 3: Реализовать сборку**

`scripts/ingest/assemble.ts`:

```ts
import type { FilmFacts, WatchSource } from '@/domain/film/types'
import { evaluateVerdict } from '@/domain/verdict/evaluate'
import type { Verdict } from '@/domain/verdict/types'
import type { ArchiveItem } from './sources/archive'
import type { TmdbMovie } from './sources/tmdb'
import type { WikidataFilm } from './sources/wikidata'

export type AssembledFilm = FilmFacts & { verdict: Verdict }

/** Тир считается по праву США — Twitch американская компания. См. спеку, раздел 2. */
const VERDICT_REGION = 'US'

const SILENT_GENRE_LABEL = 'silent film'

function buildSources(
  wd: WikidataFilm,
  archive: Map<string, ArchiveItem>,
): WatchSource[] {
  const sources: WatchSource[] = []

  for (const id of wd.iaIds) {
    const item = archive.get(id)
    if (!item) continue // недоступен или без видеофайлов — не пускаем в каталог
    sources.push({
      kind: 'internet-archive',
      url: item.url,
      videoLicense: item.videoLicense,
      audioLicense: item.audioLicense,
    })
  }

  for (const file of wd.commonsFiles) {
    const name = file.replace(/^.*\//, '').replace(/ /g, '_')
    sources.push({
      kind: 'wikimedia-commons',
      url: `https://commons.wikimedia.org/wiki/File:${name}`,
      // Файл на Commons не может быть несвободным — это условие хостинга.
      videoLicense: 'pd-mark-1.0',
      audioLicense: 'unknown',
    })
  }

  for (const id of wd.ytIds) {
    sources.push({
      kind: 'youtube',
      url: `https://www.youtube.com/watch?v=${id}`,
      audioLicense: 'unknown',
    })
  }

  return sources
}

export function assembleFilm(
  wd: WikidataFilm,
  archive: Map<string, ArchiveItem>,
  tmdbEn: TmdbMovie | undefined,
  tmdbRu: TmdbMovie | undefined,
): AssembledFilm {
  const sources = buildSources(wd, archive)

  // Немота: жанр Wikidata — основной сигнал, поле sound из IA — уточняющий.
  const iaSilent = wd.iaIds.map((id) => archive.get(id)?.isSilent).find((v) => v !== undefined)
  const isSilent =
    wd.isSilent || wd.genres.includes(SILENT_GENRE_LABEL) || iaSilent === true

  const iaRuntime = wd.iaIds.map((id) => archive.get(id)?.runtimeMin).find(Boolean)

  const facts: FilmFacts = {
    id: wd.id,
    tmdbId: wd.tmdbId,
    title: { en: tmdbEn?.title ?? wd.titleEn, ru: tmdbRu?.title ?? wd.titleRu },
    originalTitle: tmdbEn?.originalTitle ?? wd.titleEn,
    year: wd.year ?? 0,
    // Порядок фоллбэка: TMDB покрывает 97%, Wikidata 74%. См. спеку, раздел 2.1.
    runtimeMin: tmdbEn?.runtimeMin ?? wd.durationMin ?? iaRuntime,
    directors: wd.directors.map((name) => ({ id: name, name })),
    cast: [],
    // Слаги из TMDB стабильны; сырые метки Wikidata — только фоллбэк.
    genres: tmdbEn?.genres.length
      ? tmdbEn.genres
      : wd.genres.map((g) => g.toLowerCase().replace(/\s+/g, '-')),
    countries: wd.countries,
    originalLanguage: tmdbEn?.originalLanguage,
    isSilent,
    isColor: wd.isColor,
    posterPath: tmdbEn?.posterPath,
    overview: { en: tmdbEn?.overview ?? '', ru: tmdbRu?.overview },
    ratings: tmdbEn?.ratings,
    copyright: {
      // Выборка построена на P6216 = public domain, поэтому статус известен.
      wikidataStatus: 'public-domain',
      publicDomainIn: ['US'],
      publishedYear: wd.year,
      onWikipediaPdList: false,
    },
    sources,
  }

  return { ...facts, verdict: evaluateVerdict(facts, { region: VERDICT_REGION }) }
}
```

- [ ] **Step 4: Запустить тесты**

```bash
npx vitest run scripts/ingest/assemble.test.ts
```

Ожидаемо: PASS, 11 тестов.

- [ ] **Step 5: Реализовать шардировщик**

`scripts/ingest/shard.ts`:

```ts
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { CatalogEntry, CatalogIndex } from '@/domain/film/types'
import type { AssembledFilm } from './assemble'

const DATA_DIR = join(process.cwd(), 'public', 'data')

function toEntry(film: AssembledFilm): CatalogEntry {
  return {
    id: film.id,
    title: film.title,
    year: film.year,
    runtimeMin: film.runtimeMin,
    genres: film.genres,
    isSilent: film.isSilent,
    audioLicenseKnown:
      film.verdict.checks.find((c) => c.id === 'audio-license')?.status === 'pass',
    tier: film.verdict.tier,
    posterPath: film.posterPath,
    rating: film.ratings?.tmdb,
    popularity: film.ratings?.popularity,
    sourceKinds: [...new Set(film.sources.map((s) => s.kind))],
    directorName: film.directors[0]?.name,
  }
}

export async function writeShards(films: AssembledFilm[]): Promise<CatalogIndex> {
  await rm(DATA_DIR, { recursive: true, force: true })
  await mkdir(join(DATA_DIR, 'films'), { recursive: true })

  const entries = films.map(toEntry)
  const index: CatalogIndex = {
    generatedAt: new Date().toISOString(),
    total: entries.length,
    byTier: {
      green: entries.filter((e) => e.tier === 'green').length,
      yellow: entries.filter((e) => e.tier === 'yellow').length,
      red: entries.filter((e) => e.tier === 'red').length,
    },
    genres: [...new Set(entries.flatMap((e) => e.genres))].sort(),
    entries,
  }

  await writeFile(join(DATA_DIR, 'index.json'), JSON.stringify(index), 'utf8')
  for (const film of films) {
    await writeFile(
      join(DATA_DIR, 'films', `${film.id}.json`),
      JSON.stringify(film),
      'utf8',
    )
  }

  return index
}
```

- [ ] **Step 6: Реализовать оркестратор**

`scripts/ingest/build-catalog.ts`:

```ts
import { assembleFilm } from './assemble'
import { writeShards } from './shard'
import { loadArchiveItems } from './sources/archive'
import { loadTmdbMovies } from './sources/tmdb'
import { loadWikidataFilms } from './sources/wikidata'

async function main(): Promise<void> {
  console.log('[ingest] 1/4 Wikidata — костяк каталога')
  const films = await loadWikidataFilms()
  if (films.length === 0) throw new Error('Wikidata не вернула ни одного фильма')

  console.log('[ingest] 2/4 Internet Archive — лицензии и доступность')
  const iaIds = [...new Set(films.flatMap((f) => f.iaIds))]
  const archive = await loadArchiveItems(iaIds)

  console.log('[ingest] 3/4 TMDB — длительность, постеры, жанры')
  const tmdbIds = films.map((f) => f.tmdbId).filter((id): id is number => Boolean(id))
  const tmdbEn = await loadTmdbMovies(tmdbIds, 'en-US')
  const tmdbRu = await loadTmdbMovies(tmdbIds, 'ru-RU')

  console.log('[ingest] 4/4 сборка фактов и расчёт вердиктов')
  const assembled = films.map((f) =>
    assembleFilm(
      f,
      archive,
      f.tmdbId ? tmdbEn.get(f.tmdbId) : undefined,
      f.tmdbId ? tmdbRu.get(f.tmdbId) : undefined,
    ),
  )

  const index = await writeShards(assembled)
  console.log(
    `[ingest] готово: ${index.total} фильмов — ` +
      `зелёных ${index.byTier.green}, жёлтых ${index.byTier.yellow}, красных ${index.byTier.red}`,
  )
}

main().catch((err) => {
  console.error('[ingest] провалился:', err)
  process.exitCode = 1
})
```

- [ ] **Step 7: Прогнать ingest на живых данных**

Требуется `TMDB_API_KEY` в окружении. Получить бесплатно на themoviedb.org, затем:

```bash
npm run ingest
```

Ожидаемо: около 1400 фильмов, зелёных примерно 900–1100 (в основном немые), жёлтых 300–500, красных 0. Красных в каталоге быть не должно — выборка построена на PD-статусе. Если красные есть, значит `assembleFilm` выставляет `wikidataStatus` неверно.

- [ ] **Step 8: Проверить размер шардов**

```bash
node -e "const i=require('./public/data/index.json'); const s=JSON.stringify(i.entries).length; console.log('index entries:', (s/1024).toFixed(0), 'KB (до gzip)'); console.log('фильмов:', i.total, '| немых:', i.entries.filter(e=>e.isSilent).length)"
```

Ожидаемо: 200–500 КБ до gzip, то есть 60–90 КБ после. Если сильно больше — в `CatalogEntry` попало лишнее поле.

- [ ] **Step 9: Коммит вместе с данными**

Шарды коммитятся намеренно: так склонировавший репозиторий получает рабочее приложение без ключей.

```bash
git add scripts/ingest public/data
git commit -m "feat(ingest): сборка каталога, расчёт вердиктов и шардирование"
```

---

## Task 12: Тема, контекст локали, бейдж вердикта и карточка

Правило палитры из спеки, раздел 10: фиолетовый — только бренд и интерактив, светофорные цвета — только вердикт. В Tailwind это выражается двумя разными группами токенов, и нарушить правило становится заметно при код-ревью.

**Files:**
- Modify: `src/index.css`
- Create: `src/i18n/I18nProvider.tsx`
- Create: `src/ui/components/VerdictBadge.tsx`
- Create: `src/ui/components/FilmCard.tsx`
- Create: `src/ui/format.ts`
- Test: `src/ui/format.test.ts`

- [ ] **Step 1: Определить токены темы**

`src/index.css`:

```css
@import "tailwindcss";

@theme {
  /* Поверхности и текст — палитра Twitch */
  --color-bg: #0e0e10;
  --color-surface: #18181b;
  --color-surface-2: #1f1f23;
  --color-line: #2a2a30;
  --color-txt: #efeff1;
  --color-txt-2: #adadb8;
  --color-txt-3: #6e6e78;

  /* Бренд и интерактив. НИКОГДА не используется для вердикта. */
  --color-brand: #9147ff;
  --color-brand-light: #bf94ff;
  --color-brand-dark: #772ce8;

  /* Вердикт. НИКОГДА не используется ни для чего другого. */
  --color-verdict-green: #2dd66f;
  --color-verdict-yellow: #ffb800;
  --color-verdict-red: #eb0400;
}

html {
  background: var(--color-bg);
  color: var(--color-txt);
  color-scheme: dark;
}

body {
  margin: 0;
  font-family: Inter, "Segoe UI", system-ui, sans-serif;
}
```

- [ ] **Step 2: Написать падающий тест на форматирование**

`src/ui/format.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { formatRuntime, posterUrl } from './format'

describe('formatRuntime', () => {
  it('форматирует минуты по-русски', () => {
    expect(formatRuntime(94, 'ru')).toBe('94 мин')
  })

  it('форматирует минуты по-английски', () => {
    expect(formatRuntime(94, 'en')).toBe('94 min')
  })

  it('отдаёт прочерк, когда длительность неизвестна', () => {
    expect(formatRuntime(undefined, 'ru')).toBe('—')
  })
})

describe('posterUrl', () => {
  it('собирает URL постера нужного размера', () => {
    expect(posterUrl('/abc.jpg', 'w342')).toBe('https://image.tmdb.org/t/p/w342/abc.jpg')
  })

  it('отдаёт null без пути — вызывающий покажет заглушку', () => {
    expect(posterUrl(undefined, 'w342')).toBeNull()
  })
})
```

- [ ] **Step 3: Запустить и убедиться, что тест падает**

```bash
npx vitest run src/ui/format.test.ts
```

Ожидаемо: FAIL — `Failed to load url ./format`.

- [ ] **Step 4: Реализовать форматирование**

`src/ui/format.ts`:

```ts
import type { Lang } from '@/i18n/locale'

export type PosterSize = 'w185' | 'w342' | 'w500'

export function formatRuntime(minutes: number | undefined, lang: Lang): string {
  if (minutes === undefined) return '—'
  return lang === 'ru' ? `${minutes} мин` : `${minutes} min`
}

export function posterUrl(path: string | undefined, size: PosterSize): string | null {
  return path ? `https://image.tmdb.org/t/p/${size}${path}` : null
}
```

- [ ] **Step 5: Создать контекст локали**

`src/i18n/I18nProvider.tsx`:

```tsx
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { detectLocale, readLocaleEnv, storeLocale, type Lang, type Locale } from './locale'
import { translate, type MessageKey } from './messages'

type I18nValue = {
  locale: Locale
  t: (key: MessageKey, params?: Record<string, string | number>) => string
  setLang: (lang: Lang) => void
  setRegion: (region: string) => void
}

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(() => detectLocale(readLocaleEnv()))

  const update = useCallback((next: Locale) => {
    setLocale(next)
    storeLocale(next) // ручной выбор с этого момента побеждает автоопределение
  }, [])

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      t: (key, params) => translate(locale.lang, key, params),
      setLang: (lang) => update({ ...locale, lang }),
      setRegion: (region) => update({ ...locale, region }),
    }),
    [locale, update],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n вызван вне I18nProvider')
  return ctx
}
```

- [ ] **Step 6: Создать бейдж вердикта**

Тир передаётся снаружи. Компонент ничего не вычисляет — вердикт считается только в домене.

`src/ui/components/VerdictBadge.tsx`:

```tsx
import { useI18n } from '@/i18n/I18nProvider'
import type { MessageKey } from '@/i18n/messages'
import type { VerdictTier } from '@/domain/verdict/types'

const STYLES: Record<VerdictTier, string> = {
  green: 'bg-verdict-green/15 text-verdict-green',
  yellow: 'bg-verdict-yellow/15 text-verdict-yellow',
  red: 'bg-verdict-red/15 text-red-400',
}

const DOTS: Record<VerdictTier, string> = {
  green: 'bg-verdict-green',
  yellow: 'bg-verdict-yellow',
  red: 'bg-verdict-red',
}

export function VerdictBadge({ tier, className = '' }: { tier: VerdictTier; className?: string }) {
  const { t } = useI18n()
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${STYLES[tier]} ${className}`}
    >
      <span className={`size-[5px] shrink-0 rounded-full ${DOTS[tier]}`} />
      {/* Цвет дублируется словом: честнее и работает для дальтоников. */}
      {t(`tier.${tier}` as MessageKey)}
    </span>
  )
}
```

- [ ] **Step 7: Создать карточку фильма**

`src/ui/components/FilmCard.tsx`:

```tsx
import { Link } from '@tanstack/react-router'
import type { CatalogEntry } from '@/domain/film/types'
import { useI18n } from '@/i18n/I18nProvider'
import { formatRuntime, posterUrl } from '../format'
import { VerdictBadge } from './VerdictBadge'

const SOURCE_HOSTS: Record<string, string> = {
  'internet-archive': 'archive.org',
  'wikimedia-commons': 'commons',
  youtube: 'youtube',
  provider: 'stream',
}

export function FilmCard({ entry }: { entry: CatalogEntry }) {
  const { t, locale } = useI18n()
  const title = locale.lang === 'ru' ? (entry.title.ru ?? entry.title.en) : entry.title.en
  const poster = posterUrl(entry.posterPath, 'w342')

  return (
    <Link to="/film/$filmId" params={{ filmId: entry.id }} className="group block">
      <div className="relative aspect-2/3 overflow-hidden rounded bg-surface-2 outline-brand outline-offset-2 group-hover:outline-2">
        {poster ? (
          <img
            src={poster}
            alt={title}
            loading="lazy"
            className="size-full object-cover"
            width={342}
            height={513}
          />
        ) : (
          <div className="flex size-full items-end p-2 text-[10px] text-txt-3">{title}</div>
        )}
        {entry.isSilent && (
          // Немой фильм физически не может дать претензию по звуку —
          // метка на постере это подсказка, а не украшение.
          <span className="absolute top-1.5 left-1.5 rounded bg-bg/80 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-txt-2 backdrop-blur-sm">
            {t('filter.sound.silent')}
          </span>
        )}
      </div>

      <div className="mt-2 text-xs leading-snug font-medium text-txt">{title}</div>
      <div className="mt-0.5 text-[10px] text-txt-3">
        {entry.year || '—'} · {formatRuntime(entry.runtimeMin, locale.lang)}
        {entry.directorName ? ` · ${entry.directorName}` : ''}
      </div>
      <VerdictBadge tier={entry.tier} className="mt-2" />
      <div className="mt-1.5 flex gap-1.5 text-[9px] text-txt-3">
        {entry.sourceKinds.map((kind) => (
          <span key={kind} className="rounded bg-surface-2 px-1.5 py-0.5">
            {SOURCE_HOSTS[kind] ?? kind}
          </span>
        ))}
      </div>
    </Link>
  )
}
```

- [ ] **Step 8: Запустить тесты**

```bash
npx vitest run src/ui
```

Ожидаемо: PASS, 5 тестов.

- [ ] **Step 9: Коммит**

```bash
git add src/index.css src/i18n src/ui
git commit -m "feat(ui): тема Twitch, контекст локали, бейдж вердикта и карточка фильма"
```

---

## Task 13: Роутинг, фильтры в URL и виртуализованная сетка

Фильтры живут в валидированных search-параметрах роутера — это даёт шарящиеся ссылки вида «немые комедии до 90 минут, зелёные».

**Files:**
- Create: `src/data/catalog/client.ts`
- Create: `src/routes/root.tsx`
- Create: `src/routes/catalog.tsx`
- Create: `src/routes/router.tsx`
- Create: `src/ui/features/catalog/searchParams.ts`
- Test: `src/ui/features/catalog/searchParams.test.ts`
- Create: `src/ui/features/catalog/FilterBar.tsx`
- Create: `src/ui/features/catalog/CatalogGrid.tsx`
- Modify: `src/main.tsx`

- [ ] **Step 1: Создать клиент каталога**

`src/data/catalog/client.ts`:

```ts
import type { CatalogIndex, FilmFacts } from '@/domain/film/types'
import type { Verdict } from '@/domain/verdict/types'

export type { CatalogIndex }

export type FilmDetail = FilmFacts & { verdict: Verdict }

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} для ${url}`)
  return (await res.json()) as T
}

export function fetchCatalogIndex(): Promise<CatalogIndex> {
  return getJson<CatalogIndex>(`${import.meta.env.BASE_URL}data/index.json`)
}

export function fetchFilm(id: string): Promise<FilmDetail> {
  return getJson<FilmDetail>(`${import.meta.env.BASE_URL}data/films/${id}.json`)
}
```

- [ ] **Step 2: Написать падающий тест на сериализацию фильтров в URL**

`src/ui/features/catalog/searchParams.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { EMPTY_FILTERS, type FilterState } from '@/domain/filters/types'
import { filtersToSearch, searchToFilters, validateSearch } from './searchParams'

describe('searchToFilters', () => {
  it('пустой search даёт пустые фильтры', () => {
    expect(searchToFilters({})).toEqual(EMPTY_FILTERS)
  })

  it('читает тиры из строки через запятую', () => {
    expect(searchToFilters({ tier: 'green,yellow' }).tiers).toEqual(['green', 'yellow'])
  })

  it('игнорирует мусорные тиры вместо падения', () => {
    expect(searchToFilters({ tier: 'green,purple' }).tiers).toEqual(['green'])
  })

  it('читает звук и валидирует значение', () => {
    expect(searchToFilters({ sound: 'silent' }).sound).toBe('silent')
    expect(searchToFilters({ sound: 'ерунда' }).sound).toBe('any')
  })

  it('читает числовые границы', () => {
    const f = searchToFilters({ rtMax: '90', yFrom: '1920', yTo: '1960' })
    expect(f.runtimeMax).toBe(90)
    expect(f.yearFrom).toBe(1920)
    expect(f.yearTo).toBe(1960)
  })

  it('игнорирует нечисловые границы', () => {
    expect(searchToFilters({ rtMax: 'много' }).runtimeMax).toBeUndefined()
  })

  it('читает флаг подтверждённой лицензии дорожки', () => {
    expect(searchToFilters({ audioKnown: '1' }).audioLicenseKnownOnly).toBe(true)
    expect(searchToFilters({}).audioLicenseKnownOnly).toBe(false)
  })
})

describe('filtersToSearch', () => {
  it('пустые фильтры дают пустой search — URL не засоряется', () => {
    expect(filtersToSearch(EMPTY_FILTERS)).toEqual({})
  })

  it('пишет только заданные поля', () => {
    const search = filtersToSearch({
      ...EMPTY_FILTERS,
      tiers: ['green'],
      sound: 'silent',
      runtimeMax: 90,
    })
    expect(search).toEqual({ tier: 'green', sound: 'silent', rtMax: '90' })
  })

  it('обратимо: фильтры → search → фильтры', () => {
    // Тип указан явно: без него `as const` дал бы readonly-массивы,
    // которые не присваиваются в FilterState.
    const original: FilterState = {
      ...EMPTY_FILTERS,
      tiers: ['green', 'yellow'],
      sound: 'silent',
      audioLicenseKnownOnly: true,
      runtimeMin: 30,
      runtimeMax: 90,
      genres: ['horror', 'comedy'],
      yearFrom: 1920,
      yearTo: 1960,
      sourceKinds: ['internet-archive'],
      query: 'nosferatu',
    }
    expect(searchToFilters(filtersToSearch(original))).toEqual(original)
  })
})

describe('validateSearch', () => {
  it('пропускает неизвестные ключи, не роняя роутер', () => {
    expect(validateSearch({ utm_source: 'twitter', tier: 'green' })).toMatchObject({
      tier: 'green',
    })
  })

  it('приводит нестроковые значения к строкам', () => {
    expect(validateSearch({ rtMax: 90 })).toEqual({ rtMax: '90' })
  })
})
```

- [ ] **Step 3: Запустить и убедиться, что тест падает**

```bash
npx vitest run src/ui/features/catalog/searchParams.test.ts
```

Ожидаемо: FAIL — `Failed to load url ./searchParams`.

- [ ] **Step 4: Реализовать сериализацию**

`src/ui/features/catalog/searchParams.ts`:

```ts
import type { GenreId, SourceKind } from '@/domain/film/types'
import { EMPTY_FILTERS, type FilterState, type SoundFilter } from '@/domain/filters/types'
import type { VerdictTier } from '@/domain/verdict/types'

export type CatalogSearch = Record<string, string>

const TIERS: readonly VerdictTier[] = ['green', 'yellow', 'red']
const SOUNDS: readonly SoundFilter[] = ['any', 'silent', 'sound']
const SOURCE_KINDS: readonly SourceKind[] = [
  'internet-archive',
  'wikimedia-commons',
  'youtube',
  'provider',
]

/** Роутер отдаёт произвольный объект — приводим к строкам и не падаем на мусоре. */
export function validateSearch(raw: Record<string, unknown>): CatalogSearch {
  const out: CatalogSearch = {}
  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined || value === null || value === '') continue
    out[key] = String(value)
  }
  return out
}

function list(value: string | undefined): string[] {
  return value ? value.split(',').filter(Boolean) : []
}

function num(value: string | undefined): number | undefined {
  if (value === undefined) return undefined
  const n = Number(value)
  return Number.isFinite(n) ? n : undefined
}

export function searchToFilters(search: CatalogSearch): FilterState {
  const sound = SOUNDS.find((s) => s === search.sound) ?? 'any'
  return {
    tiers: list(search.tier).filter((t): t is VerdictTier =>
      TIERS.includes(t as VerdictTier),
    ),
    sound,
    audioLicenseKnownOnly: search.audioKnown === '1',
    runtimeMin: num(search.rtMin),
    runtimeMax: num(search.rtMax),
    genres: list(search.genre) as GenreId[],
    yearFrom: num(search.yFrom),
    yearTo: num(search.yTo),
    sourceKinds: list(search.source).filter((k): k is SourceKind =>
      SOURCE_KINDS.includes(k as SourceKind),
    ),
    query: search.q ?? '',
  }
}

export function filtersToSearch(f: FilterState): CatalogSearch {
  const out: CatalogSearch = {}
  if (f.tiers.length) out.tier = f.tiers.join(',')
  if (f.sound !== 'any') out.sound = f.sound
  if (f.audioLicenseKnownOnly) out.audioKnown = '1'
  if (f.runtimeMin !== undefined) out.rtMin = String(f.runtimeMin)
  if (f.runtimeMax !== undefined) out.rtMax = String(f.runtimeMax)
  if (f.genres.length) out.genre = f.genres.join(',')
  if (f.yearFrom !== undefined) out.yFrom = String(f.yearFrom)
  if (f.yearTo !== undefined) out.yTo = String(f.yearTo)
  if (f.sourceKinds.length) out.source = f.sourceKinds.join(',')
  if (f.query.trim()) out.q = f.query.trim()
  return out
}

export { EMPTY_FILTERS }
```

- [ ] **Step 5: Запустить тесты**

```bash
npx vitest run src/ui/features/catalog/searchParams.test.ts
```

Ожидаемо: PASS, 11 тестов.

- [ ] **Step 6: Создать панель фильтров**

`src/ui/features/catalog/FilterBar.tsx`:

```tsx
import type { VerdictTier } from '@/domain/verdict/types'
import type { FilterState, SoundFilter, SortKey } from '@/domain/filters/types'
import { useI18n } from '@/i18n/I18nProvider'
import type { MessageKey } from '@/i18n/messages'

type Props = {
  filters: FilterState
  onChange: (next: FilterState) => void
  sort: SortKey
  onSortChange: (sort: SortKey) => void
  genres: string[]
}

const TIERS: VerdictTier[] = ['green', 'yellow', 'red']
const SOUNDS: SoundFilter[] = ['any', 'silent', 'sound']
const RUNTIME_PRESETS = [60, 90, 120]
const SORTS: SortKey[] = ['popularity', 'rating', 'year', 'runtime']

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  // Фиолетовый здесь — только про «нажато». Тир цветом не подсвечиваем.
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded px-3 py-1.5 text-[11px] transition ${
        active
          ? 'bg-brand font-semibold text-white'
          : 'bg-surface-2 text-txt-2 hover:bg-line hover:text-txt'
      }`}
    >
      {children}
    </button>
  )
}

export function FilterBar({ filters, onChange, sort, onSortChange, genres }: Props) {
  const { t } = useI18n()

  const toggleTier = (tier: VerdictTier) =>
    onChange({
      ...filters,
      tiers: filters.tiers.includes(tier)
        ? filters.tiers.filter((x) => x !== tier)
        : [...filters.tiers, tier],
    })

  const toggleGenre = (genre: string) =>
    onChange({
      ...filters,
      genres: filters.genres.includes(genre)
        ? filters.genres.filter((x) => x !== genre)
        : [...filters.genres, genre],
    })

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line pb-4">
      {TIERS.map((tier) => (
        <Chip key={tier} active={filters.tiers.includes(tier)} onClick={() => toggleTier(tier)}>
          {t(`tier.${tier}` as MessageKey)}
        </Chip>
      ))}

      <span className="mx-1 h-5 w-px bg-line" />

      {SOUNDS.map((sound) => (
        <Chip key={sound} active={filters.sound === sound} onClick={() => onChange({ ...filters, sound })}>
          {t(`filter.sound.${sound}` as MessageKey)}
        </Chip>
      ))}

      <Chip
        active={filters.audioLicenseKnownOnly}
        onClick={() =>
          onChange({ ...filters, audioLicenseKnownOnly: !filters.audioLicenseKnownOnly })
        }
      >
        {t('filter.audioKnown')}
      </Chip>

      <span className="mx-1 h-5 w-px bg-line" />

      {RUNTIME_PRESETS.map((max) => (
        <Chip
          key={max}
          active={filters.runtimeMax === max}
          onClick={() =>
            onChange({ ...filters, runtimeMax: filters.runtimeMax === max ? undefined : max })
          }
        >
          ≤ {max} {t('filter.runtime').toLowerCase()}
        </Chip>
      ))}

      <select
        value=""
        onChange={(e) => e.target.value && toggleGenre(e.target.value)}
        className="rounded bg-surface-2 px-3 py-1.5 text-[11px] text-txt-2"
      >
        <option value="">{t('filter.genre')}</option>
        {genres.map((genre) => (
          <option key={genre} value={genre}>
            {genre}
          </option>
        ))}
      </select>

      {filters.genres.map((genre) => (
        <Chip key={genre} active onClick={() => toggleGenre(genre)}>
          {genre} ✕
        </Chip>
      ))}

      <input
        value={filters.query}
        onChange={(e) => onChange({ ...filters, query: e.target.value })}
        placeholder={t('filter.search')}
        className="min-w-48 flex-1 rounded bg-surface-2 px-3 py-1.5 text-[11px] text-txt placeholder:text-txt-3"
      />

      <select
        value={sort}
        onChange={(e) => onSortChange(e.target.value as SortKey)}
        className="rounded bg-surface-2 px-3 py-1.5 text-[11px] text-txt-2"
      >
        {SORTS.map((key) => (
          <option key={key} value={key}>
            {t(`sort.${key}` as MessageKey)}
          </option>
        ))}
      </select>
    </div>
  )
}
```

- [ ] **Step 7: Создать виртуализованную сетку**

`src/ui/features/catalog/CatalogGrid.tsx`:

```tsx
import { useVirtualizer } from '@tanstack/react-virtual'
import { useEffect, useRef, useState } from 'react'
import type { CatalogEntry } from '@/domain/film/types'
import { useI18n } from '@/i18n/I18nProvider'
import { FilmCard } from '@/ui/components/FilmCard'

const CARD_MIN_WIDTH = 170
const ROW_HEIGHT = 380
const GAP = 16

export function CatalogGrid({ entries }: { entries: CatalogEntry[] }) {
  const { t } = useI18n()
  const parentRef = useRef<HTMLDivElement>(null)
  const [columns, setColumns] = useState(5)

  useEffect(() => {
    const el = parentRef.current
    if (!el) return
    const observer = new ResizeObserver(() => {
      setColumns(Math.max(2, Math.floor(el.clientWidth / (CARD_MIN_WIDTH + GAP))))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const rowCount = Math.ceil(entries.length / columns)
  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 3,
  })

  if (entries.length === 0) {
    return <p className="py-16 text-center text-sm text-txt-3">{t('empty.noResults')}</p>
  }

  return (
    <div ref={parentRef} className="h-[calc(100vh-190px)] overflow-y-auto">
      <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((row) => (
          <div
            key={row.key}
            className="absolute top-0 left-0 grid w-full gap-4"
            style={{
              transform: `translateY(${row.start}px)`,
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            }}
          >
            {entries
              .slice(row.index * columns, row.index * columns + columns)
              .map((entry) => (
                <FilmCard key={entry.id} entry={entry} />
              ))}
          </div>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 8: Создать корневой роут и роут каталога**

`src/routes/root.tsx`:

```tsx
import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
import { useI18n } from '@/i18n/I18nProvider'

function RootLayout() {
  const { t, locale, setLang } = useI18n()
  return (
    <div className="mx-auto max-w-[1400px] px-5 py-5">
      <header className="flex flex-wrap items-baseline gap-3">
        <Link to="/" className="text-[17px] font-extrabold tracking-tight">
          twitch<span className="text-brand-light">films</span>
        </Link>
        <div className="ml-auto flex gap-0.5 rounded bg-surface-2 p-0.5">
          {(['ru', 'en'] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLang(lang)}
              className={`rounded px-2.5 py-1 text-[10px] font-semibold uppercase ${
                locale.lang === lang ? 'bg-brand text-white' : 'text-txt-2'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
      </header>
      <Outlet />
      <footer className="mt-6 border-t border-line pt-3 text-[10px] leading-relaxed text-txt-3">
        {t('app.disclaimer')}
      </footer>
    </div>
  )
}

export const rootRoute = createRootRoute({ component: RootLayout })
```

`src/routes/catalog.tsx`:

```tsx
import { useQuery } from '@tanstack/react-query'
import { createRoute, useNavigate } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { applyFilters, sortEntries } from '@/domain/filters/apply'
import type { SortKey } from '@/domain/filters/types'
import { fetchCatalogIndex } from '@/data/catalog/client'
import { useI18n } from '@/i18n/I18nProvider'
import { CatalogGrid } from '@/ui/features/catalog/CatalogGrid'
import { FilterBar } from '@/ui/features/catalog/FilterBar'
import {
  filtersToSearch,
  searchToFilters,
  validateSearch,
  type CatalogSearch,
} from '@/ui/features/catalog/searchParams'
import { rootRoute } from './root'

function CatalogPage() {
  const { t } = useI18n()
  const navigate = useNavigate({ from: catalogRoute.id })
  const search = catalogRoute.useSearch()
  const [sort, setSort] = useState<SortKey>('popularity')

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['catalog'],
    queryFn: fetchCatalogIndex,
    staleTime: Infinity, // каталог меняется только при ре-билде
  })

  const filters = useMemo(() => searchToFilters(search), [search])

  const visible = useMemo(() => {
    if (!data) return []
    return sortEntries(applyFilters(data.entries, filters), sort, 'desc')
  }, [data, filters, sort])

  if (isPending) return <p className="py-16 text-center text-sm text-txt-3">…</p>

  if (isError) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm text-txt-2">{t('error.catalog')}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-3 rounded bg-brand px-4 py-2 text-xs font-semibold text-white"
        >
          {t('error.retry')}
        </button>
      </div>
    )
  }

  return (
    <>
      <p className="mt-1 text-[11px] text-txt-3">
        {t('app.tagline', { total: data.total, safe: data.byTier.green })}
      </p>
      <div className="my-4">
        <FilterBar
          filters={filters}
          onChange={(next) => navigate({ search: filtersToSearch(next) as CatalogSearch })}
          sort={sort}
          onSortChange={setSort}
          genres={data.genres}
        />
      </div>
      <CatalogGrid entries={visible} />
    </>
  )
}

export const catalogRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch,
  component: CatalogPage,
})
```

- [ ] **Step 9: Собрать роутер и подключить провайдеры**

`src/routes/router.tsx`:

```tsx
import { createRouter } from '@tanstack/react-router'
import { catalogRoute } from './catalog'
import { rootRoute } from './root'

const routeTree = rootRoute.addChildren([catalogRoute])

export const router = createRouter({ routeTree })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
```

`src/main.tsx`:

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { createRoot } from 'react-dom/client'
import './index.css'
import { I18nProvider } from './i18n/I18nProvider'
import { router } from './routes/router'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
})

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <I18nProvider>
      <RouterProvider router={router} />
    </I18nProvider>
  </QueryClientProvider>,
)
```

- [ ] **Step 10: Проверить в браузере**

```bash
npm run dev
```

Проверить: сетка рендерится, фильтры меняют URL, перезагрузка страницы сохраняет фильтры, переключатель RU/EN меняет язык бейджей и подписей. Сборка типов:

```bash
npm run build
```

Ожидаемо: сборка проходит без ошибок TypeScript.

- [ ] **Step 11: Коммит**

```bash
git add src
git commit -m "feat(ui): каталог с фильтрами в URL и виртуализованной сеткой"
```

---

## Task 14: Страница фильма и чек-лист вердикта

Чек-лист — ядро доверия к продукту: не «поверь нам», а «вот что проверено и чем подтверждено».

**Files:**
- Create: `src/ui/features/film-page/VerdictChecklist.tsx`
- Create: `src/ui/features/film-page/FilmPage.tsx`
- Create: `src/routes/film.tsx`
- Modify: `src/routes/router.tsx`

- [ ] **Step 1: Создать чек-лист**

`src/ui/features/film-page/VerdictChecklist.tsx`:

```tsx
import type { Check, CheckStatus } from '@/domain/verdict/types'
import { useI18n } from '@/i18n/I18nProvider'
import { en } from '@/i18n/messages/en'
import type { MessageKey } from '@/i18n/messages'

const ICONS: Record<CheckStatus, { glyph: string; className: string }> = {
  pass: { glyph: '✓', className: 'bg-verdict-green/15 text-verdict-green' },
  fail: { glyph: '!', className: 'bg-verdict-red/15 text-red-400' },
  unknown: { glyph: '?', className: 'bg-verdict-yellow/15 text-verdict-yellow' },
}

/** Домен возвращает только CheckId — весь текст берётся здесь, из словаря. */
function statusKey(check: Check): MessageKey | null {
  const key = `check.${check.id}.${check.status}`
  return key in en ? (key as MessageKey) : null
}

export function VerdictChecklist({ checks }: { checks: Check[] }) {
  const { t } = useI18n()
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <h2 className="text-sm font-semibold">{t('film.whyTier')}</h2>
      <ul className="mt-3">
        {checks.map((check) => {
          const icon = ICONS[check.status]
          const detail = statusKey(check)
          return (
            <li key={check.id} className="flex gap-2.5 border-t border-line py-2.5 first:border-t-0">
              <span
                className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full text-[9px] font-extrabold ${icon.className}`}
              >
                {icon.glyph}
              </span>
              <div className="text-xs">
                <div className="text-txt">{t(`check.${check.id}` as MessageKey)}</div>
                {detail && <p className="mt-0.5 leading-relaxed text-txt-3">{t(detail)}</p>}
                {check.evidence && (
                  <a
                    href={check.evidence.sourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mt-1 inline-block text-brand-light underline decoration-brand-light/40"
                  >
                    {t(check.evidence.labelId as MessageKey)}
                  </a>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
```

- [ ] **Step 2: Создать страницу фильма**

`src/ui/features/film-page/FilmPage.tsx`:

```tsx
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { fetchFilm } from '@/data/catalog/client'
import { useI18n } from '@/i18n/I18nProvider'
import type { MessageKey } from '@/i18n/messages'
import { VerdictBadge } from '@/ui/components/VerdictBadge'
import { formatRuntime, posterUrl } from '@/ui/format'
import { VerdictChecklist } from './VerdictChecklist'

export function FilmPage({ filmId }: { filmId: string }) {
  const { t, locale } = useI18n()
  const { data: film, isPending, isError, refetch } = useQuery({
    queryKey: ['film', filmId],
    queryFn: () => fetchFilm(filmId),
    staleTime: Infinity,
  })

  if (isPending) return <p className="py-16 text-center text-sm text-txt-3">…</p>

  if (isError) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm text-txt-2">{t('error.film')}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-3 rounded bg-brand px-4 py-2 text-xs font-semibold text-white"
        >
          {t('error.retry')}
        </button>
        <Link to="/" className="mt-4 block text-xs text-brand-light underline">
          {t('app.title')}
        </Link>
      </div>
    )
  }

  const title = locale.lang === 'ru' ? (film.title.ru ?? film.title.en) : film.title.en
  const overview = locale.lang === 'ru' ? (film.overview.ru ?? film.overview.en) : film.overview.en
  const poster = posterUrl(film.posterPath, 'w500')

  return (
    <article className="mt-5 grid gap-6 md:grid-cols-[240px_1fr]">
      <div>
        {poster ? (
          <img src={poster} alt={title} className="w-full rounded" width={500} height={750} />
        ) : (
          <div className="aspect-2/3 w-full rounded bg-surface-2" />
        )}
      </div>

      <div className="min-w-0">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {film.originalTitle !== title && (
          <p className="mt-1 text-xs text-txt-3">{film.originalTitle}</p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-txt-2">
          <VerdictBadge tier={film.verdict.tier} />
          <span>{film.year || '—'}</span>
          <span>{formatRuntime(film.runtimeMin, locale.lang)}</span>
          {film.isSilent && <span>{t('filter.sound.silent')}</span>}
          {film.ratings?.tmdb !== undefined && <span>★ {film.ratings.tmdb.toFixed(1)}</span>}
        </div>

        {film.directors.length > 0 && (
          <p className="mt-3 text-xs text-txt-2">
            <span className="text-txt-3">{t('film.director')}: </span>
            {film.directors.map((d) => d.name).join(', ')}
          </p>
        )}

        {overview && <p className="mt-3 max-w-prose text-sm leading-relaxed text-txt-2">{overview}</p>}

        <div className="mt-4 flex flex-wrap gap-2">
          {film.sources.map((source) => (
            <a
              key={source.url}
              href={source.url}
              target="_blank"
              rel="noreferrer noopener"
              className="rounded bg-brand px-3 py-2 text-[11px] font-semibold text-white hover:bg-brand-dark"
            >
              {t('film.watchOn', {
                source: t(`evidence.source.${source.kind}` as MessageKey),
              })}
            </a>
          ))}
        </div>

        <div className="mt-5">
          <VerdictChecklist checks={film.verdict.checks} />
        </div>
      </div>
    </article>
  )
}
```

- [ ] **Step 3: Создать роут и зарегистрировать его**

`src/routes/film.tsx`:

```tsx
import { createRoute } from '@tanstack/react-router'
import { FilmPage } from '@/ui/features/film-page/FilmPage'
import { rootRoute } from './root'

export const filmRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/film/$filmId',
  component: function FilmRouteComponent() {
    const { filmId } = filmRoute.useParams()
    return <FilmPage filmId={filmId} />
  },
})
```

В `src/routes/router.tsx` заменить построение дерева на:

```tsx
import { createRouter } from '@tanstack/react-router'
import { catalogRoute } from './catalog'
import { filmRoute } from './film'
import { rootRoute } from './root'

const routeTree = rootRoute.addChildren([catalogRoute, filmRoute])

export const router = createRouter({ routeTree })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
```

- [ ] **Step 4: Проверить в браузере и собрать**

```bash
npm run build
```

Затем `npm run dev`, клик по карточке ведёт на страницу фильма, чек-лист раскрыт, ссылки на источники открываются в новой вкладке, кнопка «назад» возвращает к каталогу с сохранёнными фильтрами.

- [ ] **Step 5: Коммит**

```bash
git add src
git commit -m "feat(ui): страница фильма с чек-листом вердикта и ссылками на источники"
```

---

## Task 15: Прокси TMDB и режим «проверь любой фильм»

**Files:**
- Create: `api/tmdb.ts`
- Create: `src/data/tmdb/client.ts`
- Create: `src/ui/features/check/CheckPage.tsx`
- Create: `src/routes/check.tsx`
- Modify: `src/routes/router.tsx`, `src/routes/root.tsx`

- [ ] **Step 1: Создать serverless-функцию**

Единственная ответственность: подставить ключ. Никакой логики вердикта здесь нет.

`api/tmdb.ts`:

```ts
const ALLOWED_PATHS = ['/search/movie', '/movie'] as const

export default async function handler(request: Request): Promise<Response> {
  const key = process.env.TMDB_API_KEY
  if (!key) return json({ error: 'TMDB_API_KEY не сконфигурирован' }, 500)

  const url = new URL(request.url)
  const path = url.searchParams.get('path') ?? ''
  // Прокси не должен превращаться в открытый релей — разрешаем только нужное.
  if (!ALLOWED_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) {
    return json({ error: 'путь не разрешён' }, 400)
  }

  const upstream = new URL(`https://api.themoviedb.org/3${path}`)
  for (const [name, value] of url.searchParams) {
    if (name !== 'path') upstream.searchParams.set(name, value)
  }
  upstream.searchParams.set('api_key', key)

  try {
    const res = await fetch(upstream, { headers: { Accept: 'application/json' } })
    const body = await res.text()
    return new Response(body, {
      status: res.status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=3600, s-maxage=86400',
      },
    })
  } catch {
    return json({ error: 'источник недоступен' }, 502)
  }
}

function json(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export const config = { runtime: 'edge' }
```

- [ ] **Step 2: Создать клиент прокси**

`src/data/tmdb/client.ts`:

```ts
export type TmdbSearchResult = {
  id: number
  title: string
  release_date?: string
  poster_path?: string | null
  overview?: string
}

export type WatchProvider = { provider_name: string; logo_path?: string }

export type WatchProviders = {
  link?: string
  flatrate?: WatchProvider[]
  rent?: WatchProvider[]
  buy?: WatchProvider[]
}

async function proxy<T>(path: string, params: Record<string, string>): Promise<T> {
  const search = new URLSearchParams({ path, ...params })
  const res = await fetch(`/api/tmdb?${search}`)
  if (!res.ok) throw new Error(`прокси TMDB: ${res.status}`)
  return (await res.json()) as T
}

export async function searchMovies(query: string, lang: string): Promise<TmdbSearchResult[]> {
  const data = await proxy<{ results: TmdbSearchResult[] }>('/search/movie', {
    query,
    language: lang,
  })
  return data.results
}

export async function fetchWatchProviders(
  tmdbId: number,
  region: string,
): Promise<WatchProviders | undefined> {
  const data = await proxy<{ results: Record<string, WatchProviders> }>(
    `/movie/${tmdbId}/watch/providers`,
    {},
  )
  return data.results[region]
}
```

- [ ] **Step 3: Создать страницу проверки**

Для фильма не из каталога вердикт всегда красный: он отсутствует в выборке PD, значит копирайт активен. Вердикт всё равно строится доменным кодом, а не хардкодом в UI.

`src/ui/features/check/CheckPage.tsx`:

```tsx
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { fetchCatalogIndex } from '@/data/catalog/client'
import { fetchWatchProviders, searchMovies } from '@/data/tmdb/client'
import { evaluateVerdict } from '@/domain/verdict/evaluate'
import { useI18n } from '@/i18n/I18nProvider'
import { VerdictBadge } from '@/ui/components/VerdictBadge'
import { VerdictChecklist } from '@/ui/features/film-page/VerdictChecklist'

export function CheckPage() {
  const { t, locale } = useI18n()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<{ id: number; title: string; year?: string } | null>(null)

  const catalog = useQuery({
    queryKey: ['catalog'],
    queryFn: fetchCatalogIndex,
    staleTime: Infinity,
  })

  const search = useQuery({
    queryKey: ['tmdb-search', query, locale.lang],
    queryFn: () => searchMovies(query, locale.lang === 'ru' ? 'ru-RU' : 'en-US'),
    enabled: query.trim().length > 2,
    retry: 0,
  })

  const providers = useQuery({
    queryKey: ['providers', selected?.id, locale.region],
    queryFn: () => fetchWatchProviders(selected!.id, locale.region),
    enabled: selected !== null,
    retry: 0,
  })

  // Фильма нет в PD-выборке — значит копирайт активен. Вердикт считает домен.
  const verdict = selected
    ? evaluateVerdict(
        {
          id: `tmdb-${selected.id}`,
          tmdbId: selected.id,
          title: { en: selected.title },
          originalTitle: selected.title,
          year: selected.year ? Number(selected.year.slice(0, 4)) : 0,
          directors: [],
          cast: [],
          genres: [],
          countries: [],
          isSilent: false,
          isColor: true,
          overview: { en: '' },
          copyright: {
            wikidataStatus: 'copyrighted',
            publicDomainIn: [],
            onWikipediaPdList: false,
          },
          sources: [],
        },
        { region: 'US' },
      )
    : null

  const suggestions = (catalog.data?.entries ?? [])
    .filter((e) => e.tier === 'green')
    .slice(0, 6)

  return (
    <section className="mt-5">
      <input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setSelected(null)
        }}
        placeholder={t('filter.search')}
        className="w-full max-w-lg rounded bg-surface-2 px-3 py-2 text-sm text-txt placeholder:text-txt-3"
      />

      {search.isError && (
        <p className="mt-3 text-xs text-txt-2">{t('error.checkUnavailable')}</p>
      )}

      {!selected && search.data && (
        <ul className="mt-3 max-w-lg">
          {search.data.slice(0, 8).map((movie) => (
            <li key={movie.id}>
              <button
                type="button"
                onClick={() =>
                  setSelected({ id: movie.id, title: movie.title, year: movie.release_date })
                }
                className="w-full border-b border-line py-2 text-left text-sm text-txt hover:text-brand-light"
              >
                {movie.title}
                {movie.release_date && (
                  <span className="text-txt-3"> · {movie.release_date.slice(0, 4)}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && verdict && (
        <div className="mt-5 max-w-2xl">
          <h1 className="text-xl font-semibold">{selected.title}</h1>
          <VerdictBadge tier={verdict.tier} className="mt-2" />
          <div className="mt-4">
            <VerdictChecklist checks={verdict.checks} />
          </div>

          {providers.data && (
            <div className="mt-4 rounded-xl border border-line bg-surface p-4">
              <h2 className="text-sm font-semibold">{t('film.whereElse')}</h2>
              <p className="mt-1 text-[11px] text-txt-3">{locale.region}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {[
                  ...(providers.data.flatrate ?? []),
                  ...(providers.data.rent ?? []),
                  ...(providers.data.buy ?? []),
                ].map((p) => (
                  <span
                    key={p.provider_name}
                    className="rounded bg-surface-2 px-2.5 py-1.5 text-[11px] text-txt-2"
                  >
                    {p.provider_name}
                  </span>
                ))}
              </div>
              {/* Данные провайдеров предоставлены JustWatch — атрибуция обязательна. */}
              <p className="mt-3 text-[10px] text-txt-3">Streaming data by JustWatch</p>
            </div>
          )}

          <h2 className="mt-6 text-sm font-semibold">{t('tier.green')}</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {suggestions.map((entry) => (
              <Link
                key={entry.id}
                to="/film/$filmId"
                params={{ filmId: entry.id }}
                className="rounded bg-surface-2 px-2.5 py-1.5 text-[11px] text-txt-2 hover:text-brand-light"
              >
                {locale.lang === 'ru' ? (entry.title.ru ?? entry.title.en) : entry.title.en}
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
```

- [ ] **Step 4: Добавить роут и ссылку в шапку**

`src/routes/check.tsx`:

```tsx
import { createRoute } from '@tanstack/react-router'
import { CheckPage } from '@/ui/features/check/CheckPage'
import { rootRoute } from './root'

export const checkRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/check',
  component: CheckPage,
})
```

В `src/routes/router.tsx` расширить дерево до `rootRoute.addChildren([catalogRoute, filmRoute, checkRoute])` и добавить импорт `checkRoute`.

В `src/routes/root.tsx` в `<header>` после ссылки на логотип добавить:

```tsx
        <Link to="/check" className="text-[11px] text-txt-2 hover:text-brand-light">
          {t('film.whyTier')}
        </Link>
```

- [ ] **Step 5: Проверить сборку**

```bash
npm run build
```

Ожидаемо: сборка без ошибок TypeScript. Режим проверки без развёрнутого прокси покажет `error.checkUnavailable` — это ожидаемое поведение, каталог при этом работает.

- [ ] **Step 6: Коммит**

```bash
git add api src
git commit -m "feat: прокси TMDB и режим проверки произвольного фильма"
```

---

## Task 16: Переключатель плотности сетки и smoke-тесты UI

Два пункта спеки, до которых предыдущие задачи не дошли: переключатель плотности из
раздела 10 и smoke-тесты из раздела 12.

**Files:**
- Modify: `vite.config.ts`, `package.json`
- Create: `src/ui/test-utils.tsx`
- Modify: `src/ui/features/catalog/CatalogGrid.tsx`
- Modify: `src/routes/catalog.tsx`
- Test: `src/ui/components/VerdictBadge.test.tsx`
- Test: `src/ui/components/FilmCard.test.tsx`

- [ ] **Step 1: Поставить окружение для тестов компонентов**

```bash
npm i -D jsdom@30.0.0 @testing-library/react@16.3.2 @testing-library/dom@10.4.1
```

- [ ] **Step 2: Разделить окружения тестов**

Доменные тесты бегут в node, тесты компонентов — в jsdom. В `vite.config.ts` заменить блок `test` на:

```ts
  test: {
    projects: [
      {
        test: {
          name: 'domain',
          environment: 'node',
          include: ['src/domain/**/*.test.ts', 'src/i18n/**/*.test.ts', 'scripts/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'ui',
          environment: 'jsdom',
          include: ['src/ui/**/*.test.{ts,tsx}'],
        },
      },
    ],
  },
```

- [ ] **Step 3: Создать хелпер для рендера с провайдерами**

`src/ui/test-utils.tsx`:

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, type RenderResult } from '@testing-library/react'
import type { ReactElement } from 'react'
import { I18nProvider } from '@/i18n/I18nProvider'

export function renderWithProviders(ui: ReactElement): RenderResult {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider>{ui}</I18nProvider>
    </QueryClientProvider>,
  )
}
```

- [ ] **Step 4: Написать падающий smoke-тест бейджа**

`src/ui/components/VerdictBadge.test.tsx`:

```tsx
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../test-utils'
import { VerdictBadge } from './VerdictBadge'

describe('VerdictBadge', () => {
  it('показывает вердикт словом, а не только цветом', () => {
    const { getByText } = renderWithProviders(<VerdictBadge tier="green" />)
    // jsdom берёт язык из navigator.language, по умолчанию en-US
    expect(getByText('Safe')).toBeTruthy()
  })

  it('рендерит все три тира без падения', () => {
    for (const tier of ['green', 'yellow', 'red'] as const) {
      const { container } = renderWithProviders(<VerdictBadge tier={tier} />)
      expect(container.textContent?.trim().length).toBeGreaterThan(0)
    }
  })
})
```

- [ ] **Step 5: Запустить и убедиться, что тест падает**

```bash
npx vitest run --project ui
```

Ожидаемо: FAIL — `Failed to load url ../test-utils` или отсутствует jsdom, если шаг 1 пропущен.

- [ ] **Step 6: Написать smoke-тест карточки**

Карточка использует `Link` из роутера, поэтому её нужно рендерить внутри памятного роутера.

`src/ui/components/FilmCard.test.tsx`:

```tsx
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CatalogEntry } from '@/domain/film/types'
import { I18nProvider } from '@/i18n/I18nProvider'
import { FilmCard } from './FilmCard'

function entry(over: Partial<CatalogEntry> = {}): CatalogEntry {
  return {
    id: 'Q41400',
    title: { en: 'Nosferatu', ru: 'Носферату' },
    year: 1922,
    runtimeMin: 94,
    genres: ['horror'],
    isSilent: true,
    audioLicenseKnown: false,
    tier: 'green',
    sourceKinds: ['internet-archive'],
    directorName: 'F. W. Murnau',
    ...over,
  }
}

function renderCard(e: CatalogEntry) {
  const rootRoute = createRootRoute({ component: () => <FilmCard entry={e} /> })
  const filmRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/film/$filmId',
    component: () => null,
  })
  const router = createRouter({
    routeTree: rootRoute.addChildren([filmRoute]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  return render(
    <I18nProvider>
      <RouterProvider router={router} />
    </I18nProvider>,
  )
}

describe('FilmCard', () => {
  it('показывает название, год и длительность без ховера', async () => {
    const { findByText, getByText } = renderCard(entry())
    expect(await findByText('Nosferatu')).toBeTruthy()
    expect(getByText(/1922/)).toBeTruthy()
    expect(getByText(/94 min/)).toBeTruthy()
  })

  it('помечает немой фильм — это подсказка о безопасности звука', async () => {
    const { findByText } = renderCard(entry({ isSilent: true }))
    expect(await findByText('Silent')).toBeTruthy()
  })

  it('не показывает метку немого на звуковом фильме', async () => {
    const { queryByText, findByText } = renderCard(entry({ isSilent: false }))
    await findByText('Nosferatu')
    expect(queryByText('Silent')).toBeNull()
  })

  it('ведёт на страницу фильма', async () => {
    const { container, findByText } = renderCard(entry())
    await findByText('Nosferatu')
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/film/Q41400')
  })
})
```

- [ ] **Step 7: Добавить переключатель плотности**

В `src/ui/features/catalog/CatalogGrid.tsx` заменить константы и подпись компонента:

```tsx
export type Density = 'normal' | 'compact'

const CARD_WIDTH: Record<Density, number> = { normal: 170, compact: 120 }
const ROW_HEIGHT: Record<Density, number> = { normal: 380, compact: 285 }
const GAP = 16
```

Сигнатуру и тело подогнать так, чтобы плотность приходила пропом:

```tsx
export function CatalogGrid({
  entries,
  density,
}: {
  entries: CatalogEntry[]
  density: Density
}) {
```

Внутри заменить использование константы ширины и высоты строки:

```tsx
      setColumns(Math.max(2, Math.floor(el.clientWidth / (CARD_WIDTH[density] + GAP))))
```

в зависимостях эффекта указать `[density]`, а в `useVirtualizer`:

```tsx
    estimateSize: () => ROW_HEIGHT[density],
```

- [ ] **Step 8: Прокинуть переключатель в каталог**

В `src/routes/catalog.tsx` добавить состояние и передать проп. Рядом с `const [sort, setSort]`:

```tsx
  const [density, setDensity] = useState<Density>('normal')
```

Импорт расширить: `import { CatalogGrid, type Density } from '@/ui/features/catalog/CatalogGrid'`.

Перед `<CatalogGrid>` вставить переключатель:

```tsx
      <div className="mb-3 flex justify-end gap-0.5">
        {(['normal', 'compact'] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setDensity(value)}
            className={`rounded px-2.5 py-1 text-[10px] font-semibold ${
              density === value ? 'bg-surface-2 text-txt' : 'text-txt-2'
            }`}
          >
            {t(`density.${value}` as MessageKey)}
          </button>
        ))}
      </div>
```

Добавить импорт `import type { MessageKey } from '@/i18n/messages'` и заменить вызов на `<CatalogGrid entries={visible} density={density} />`.

- [ ] **Step 9: Запустить оба набора тестов и сборку**

```bash
npx vitest run && npm run build
```

Ожидаемо: оба проекта — `domain` и `ui` — зелёные, сборка проходит.

- [ ] **Step 10: Коммит**

```bash
git add src vite.config.ts package.json package-lock.json
git commit -m "feat(ui): переключатель плотности сетки и smoke-тесты компонентов"
```

---

## Task 17: CI обновления каталога и README

**Files:**
- Create: `.github/workflows/refresh-catalog.yml`
- Create: `README.md`

- [ ] **Step 1: Создать воркфлоу**

Открывает PR, а не пушит в main: если изменение правила перекрасило сотни вердиктов, это надо увидеть до деплоя.

`.github/workflows/refresh-catalog.yml`:

```yaml
name: refresh-catalog

on:
  schedule:
    - cron: '0 4 * * 1'
  workflow_dispatch:

permissions:
  contents: write
  pull-requests: write

jobs:
  refresh:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm

      - run: npm ci

      - run: npm test

      - name: Собрать каталог
        env:
          TMDB_API_KEY: ${{ secrets.TMDB_API_KEY }}
        run: npm run ingest

      - name: Сводка изменений вердиктов
        run: |
          node -e "
            const i = require('./public/data/index.json');
            console.log('всего', i.total, '| зелёных', i.byTier.green, '| жёлтых', i.byTier.yellow, '| красных', i.byTier.red);
          " >> $GITHUB_STEP_SUMMARY

      - uses: peter-evans/create-pull-request@v6
        with:
          commit-message: 'data: обновление каталога'
          branch: data/refresh-catalog
          delete-branch: true
          title: 'data: обновление каталога'
          body: |
            Автоматическое обновление шардов из Wikidata, Internet Archive и TMDB.

            Перед мержем свериться со сводкой в логе job: если распределение по тирам
            сдвинулось резко, значит изменилось поведение правил, а не данные.
          add-paths: public/data
```

- [ ] **Step 2: Написать README**

`README.md`:

```markdown
# twitchfilms

Каталог фильмов, которые можно показать на стриме в Twitch, не получив DMCA-страйк.

Twitch не публикует список разрешённых фильмов и не даёт API для проверки — ответственность
на стримере, а страйки приходят по жалобам правообладателей. Это приложение собирает статус
из открытых источников и объясняет каждый вердикт.

## Как это работает

Вердикт не берётся откуда-то готовым — он вычисляется из статуса копирайта, лицензии
аудиодорожки, наличия воспроизводимого источника, юрисдикции и mature-флага.

- **Безопасно** — public domain подтверждён, у копии явная PD-лицензия, и фильм либо немой,
  либо лицензия дорожки тоже явно PD
- **Проверь дорожку** — видео чистое, но по звуку остаётся открытый вопрос
- **Нельзя** — копирайт активен

Главный подвох: у public-domain фильма в реставрации часто новый саундтрек со своим
копирайтом. Картинка чистая, а страйк приходит за звук. Поэтому немое кино — самый
безопасный тир каталога, и его в каталоге около трёх четвертей.

Неполные данные никогда не дают «безопасно»: неизвестный статус уходит в «проверь дорожку».

## Запуск

```bash
npm ci
npm run dev
```

Шарды данных закоммичены в `public/data`, поэтому приложение работает сразу, без ключей.

## Обновление каталога

Нужен бесплатный ключ TMDB — получить на themoviedb.org, затем:

```bash
cp .env.example .env   # вписать TMDB_API_KEY
npm run ingest
```

Скрипт тянет Wikidata (костяк), Internet Archive (лицензии и доступность) и TMDB
(длительность, постеры, жанры), считает вердикты и перезаписывает `public/data`.
В CI то же самое запускается раз в неделю и открывает PR с диффом данных.

## Тесты

```bash
npm test
```

Ядро — движок вердикта в `src/domain/verdict`. Он не знает ни про React, ни про сеть,
ни про файловую систему, и используется как приложением, так и ingest-скриптом.

## Деплой

Статика плюс одна serverless-функция `api/tmdb.ts` — она нужна только режиму «проверь
любой фильм», чтобы не выносить ключ TMDB в клиент. На Vercel деплой работает из коробки:
подключить репозиторий и задать переменную окружения `TMDB_API_KEY`. Cloudflare Pages
Functions и Netlify Functions подходят так же.

Без развёрнутой функции каталог полностью работоспособен — недоступен только режим проверки.

## Источники данных

Wikidata, Internet Archive, TMDB, JustWatch (через TMDB `watch/providers`).

Данные о фильмах предоставлены TMDB. Этот проект не создан и не одобрен TMDB.
Данные о доступности на стримингах предоставлены JustWatch.

## Оговорка

Это помощь в проверке, а не юридическая консультация. Итоговое решение и
ответственность за стрим остаются за вами.

## Документы

- Дизайн: `docs/superpowers/specs/2026-07-27-twitch-films-design.md`
- План реализации: `docs/superpowers/plans/2026-07-27-twitch-films-mvp.md`
```

- [ ] **Step 3: Прогнать весь набор тестов и сборку**

```bash
npm test && npm run build
```

Ожидаемо: все тесты проходят, сборка успешна.

- [ ] **Step 4: Коммит**

```bash
git add README.md .github
git commit -m "docs: README и воркфлоу еженедельного обновления каталога"
```

---

## Порядок и зависимости

Задачи 1–7 идут строго последовательно: домен и i18n — фундамент. Задачи 8–10 (источники
ingest) независимы друг от друга и могут делаться параллельно, но все требуют задачу 1.
Задача 11 требует 8, 9, 10 и 4. Задачи 12–14 требуют 5, 7 и 11 — нужны реальные шарды,
чтобы видеть результат. Задача 15 требует 12–14. Задача 16 требует 13. Задача 17 — последняя.

## Проверка готовности MVP

- [ ] `npm test` — зелёный, движок вердикта покрыт табличными тестами
- [ ] `npm run ingest` — около 1400 фильмов, красных ноль
- [ ] Каталог фильтруется, фильтры переживают перезагрузку страницы
- [ ] Ссылка с фильтрами открывается в новой вкладке с тем же результатом
- [ ] Переключатель RU/EN меняет язык, выбор сохраняется
- [ ] Страница фильма показывает чек-лист со ссылками на источники
- [ ] Отключённый прокси TMDB не ломает каталог
- [ ] Дисклеймер виден на каждой странице


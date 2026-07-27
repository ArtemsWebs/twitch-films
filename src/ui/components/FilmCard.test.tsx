import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { CatalogEntry } from '@/domain/film/types'
import { I18nProvider } from '@/i18n/I18nProvider'
import { FilmCard } from './FilmCard'

afterEach(() => cleanup())

function entry(over: Partial<CatalogEntry> = {}): CatalogEntry {
  return {
    id: 'Q41400',
    title: { en: 'Nosferatu', ru: 'Носферату' },
    year: 1922,
    runtimeMin: 94,
    genres: ['horror'],
    isSilent: true,
    audioLicenseKnown: false,
    tier: 'public-domain',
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
  it('показывает название и базовую мета-информацию', async () => {
    const { findAllByText, getByText } = renderCard(entry())
    expect((await findAllByText(/Nosferatu|Носферату/)).length).toBeGreaterThan(0)
    expect(getByText(/1922/)).toBeTruthy()
    expect(getByText(/F\. W\. Murnau/)).toBeTruthy()
  })

  it('помечает немой фильм', async () => {
    const { findByText } = renderCard(entry({ isSilent: true }))
    expect(await findByText(/Silent|Немые/)).toBeTruthy()
  })

  it('не показывает метку немого на звуковом фильме', async () => {
    const { queryByText, findAllByText } = renderCard(entry({ isSilent: false }))
    await findAllByText(/Nosferatu|Носферату/)
    expect(queryByText(/Silent|Немые/)).toBeNull()
  })

  it('ведёт на страницу фильма', async () => {
    const { container, findAllByText } = renderCard(entry())
    await findAllByText(/Nosferatu|Носферату/)
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/film/Q41400')
  })
})

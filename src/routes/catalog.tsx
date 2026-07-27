import { useQuery } from '@tanstack/react-query'
import { createRoute, useNavigate } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { applyFilters, sortEntries } from '@/domain/filters/apply'
import type { SortKey } from '@/domain/filters/types'
import { fetchCatalogIndex } from '@/data/catalog/client'
import { useI18n } from '@/i18n/I18nProvider'
import type { MessageKey } from '@/i18n/messages'
import { Button } from '@/components/ui/button'
import { CatalogGrid, type Density } from '@/ui/features/catalog/CatalogGrid'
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
  const [sort, setSort] = useState<SortKey>('rating')
  const [density, setDensity] = useState<Density>('normal')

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
        {t('app.tagline', { total: data.total, safe: data.byTier['public-domain'] })}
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
      <div className="mb-3 flex justify-end gap-0.5">
        {(['normal', 'compact'] as const).map((value) => (
          <Button
            key={value}
            type="button"
            onClick={() => setDensity(value)}
            size="xs"
            variant={density === value ? 'secondary' : 'ghost'}
            className="px-2.5 py-1 text-[10px]"
          >
            {t(`density.${value}` as MessageKey)}
          </Button>
        ))}
      </div>
      <CatalogGrid entries={visible} density={density} />
    </>
  )
}

export const catalogRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch,
  component: CatalogPage,
})

import { useVirtualizer } from '@tanstack/react-virtual'
import { useEffect, useRef, useState } from 'react'
import type { CatalogEntry } from '@/domain/film/types'
import { useI18n } from '@/i18n/I18nProvider'
import { FilmCard } from '@/ui/components/FilmCard'

export type Density = 'normal' | 'compact'

const CARD_WIDTH: Record<Density, number> = { normal: 170, compact: 120 }
const ROW_HEIGHT: Record<Density, number> = { normal: 380, compact: 285 }
const GAP = 16

export function CatalogGrid({
  entries,
  density,
}: {
  entries: CatalogEntry[]
  density: Density
}) {
  const { t } = useI18n()
  const parentRef = useRef<HTMLDivElement>(null)
  const [columns, setColumns] = useState(5)

  useEffect(() => {
    const el = parentRef.current
    if (!el) return
    const observer = new ResizeObserver(() => {
      setColumns(Math.max(2, Math.floor(el.clientWidth / (CARD_WIDTH[density] + GAP))))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [density])

  const rowCount = Math.ceil(entries.length / columns)
  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT[density],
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

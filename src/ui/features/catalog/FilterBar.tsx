import type { VerdictTier } from '@/domain/verdict/types'
import type { FilterState, SoundFilter, SortKey } from '@/domain/filters/types'
import { useState } from 'react'
import { useI18n } from '@/i18n/I18nProvider'
import type { MessageKey } from '@/i18n/messages'

type Props = {
  filters: FilterState
  onChange: (next: FilterState) => void
  sort: SortKey
  onSortChange: (sort: SortKey) => void
  genres: string[]
}

const TIERS: VerdictTier[] = [
  'public-domain',
  'needs-check',
  'no-bans-recorded',
  'risk',
  'blocked',
]
const SOUNDS: SoundFilter[] = ['any', 'silent', 'sound']
const RUNTIME_PRESETS = [60, 90, 120]
const SORTS: SortKey[] = ['rating', 'year', 'runtime']
const SOURCE_KINDS = ['internet-archive', 'wikimedia-commons', 'youtube', 'provider'] as const

function Chip({
  active,
  onClick,
  wide = false,
  children,
}: {
  active: boolean
  onClick: () => void
  wide?: boolean
  children: React.ReactNode
}) {
  // Фиолетовый здесь — только про «нажато». Тир этим цветом не подсвечиваем:
  // тир и так уже показан своим цветом в бейдже карточки, а активный фильтр
  // должен читаться как «я это выбрал», а не как повтор вердикта.
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded px-3 py-1.5 text-left text-[11px] leading-snug transition ${wide ? 'max-w-50 whitespace-normal' : ''} ${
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
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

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

  const toggleSource = (sourceKind: (typeof SOURCE_KINDS)[number]) =>
    onChange({
      ...filters,
      sourceKinds: filters.sourceKinds.includes(sourceKind)
        ? filters.sourceKinds.filter((x) => x !== sourceKind)
        : [...filters.sourceKinds, sourceKind],
    })

  const setNum =
    (key: 'runtimeMin' | 'runtimeMax' | 'yearFrom' | 'yearTo') =>
    (value: string): void => {
      const n = Number(value)
      onChange({
        ...filters,
        [key]: value.trim() === '' || !Number.isFinite(n) ? undefined : n,
      })
    }

  const hasAdvancedFilters =
    filters.sound !== 'any' ||
    filters.audioLicenseKnownOnly ||
    filters.runtimeMin !== undefined ||
    filters.runtimeMax !== undefined ||
    filters.yearFrom !== undefined ||
    filters.yearTo !== undefined ||
    filters.sourceKinds.length > 0 ||
    sort !== 'rating'

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-4">
        {TIERS.map((tier) => (
          <Chip
            key={tier}
            wide
            active={filters.tiers.includes(tier)}
            onClick={() => toggleTier(tier)}
          >
            {/* Тексты тиров с {year} (no-bans-recorded, blocked) не привязаны
                к конкретному фильму в фильтре — год подставить нечем, поэтому
                явный прочерк вместо утечки литерала «{year}» в интерфейс. */}
            {t(`tier.${tier}` as MessageKey, { year: '—' })}
          </Chip>
        ))}

        <span className="mx-1 h-5 w-px bg-line" />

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
          className="min-w-52 flex-1 rounded bg-surface-2 px-3 py-1.5 text-[11px] text-txt placeholder:text-txt-3"
        />

        <button
          type="button"
          onClick={() => setIsDrawerOpen(true)}
          className={`rounded border px-3 py-1.5 text-[11px] font-semibold transition ${
            hasAdvancedFilters
              ? 'border-brand bg-brand/15 text-brand-light'
              : 'border-line bg-surface-2 text-txt-2 hover:bg-line hover:text-txt'
          }`}
        >
          {t('filter.more')}
        </button>
      </div>

      {isDrawerOpen && (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 bg-bg/75"
            aria-label={t('filter.drawer.close')}
            onClick={() => setIsDrawerOpen(false)}
          />
          <aside className="absolute top-0 right-0 flex h-full w-full max-w-sm flex-col border-l border-line bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="text-sm font-semibold text-txt">{t('filter.drawer.title')}</h2>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="rounded bg-surface-2 px-2 py-1 text-[11px] text-txt-2 hover:bg-line hover:text-txt"
              >
                {t('filter.drawer.close')}
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
              <section>
                <p className="mb-2 text-[11px] font-semibold text-txt-2">{t('filter.sort')}</p>
                <select
                  value={sort}
                  onChange={(e) => onSortChange(e.target.value as SortKey)}
                  className="w-full rounded bg-surface-2 px-3 py-2 text-xs text-txt"
                >
                  {SORTS.map((key) => (
                    <option key={key} value={key}>
                      {t(`sort.${key}` as MessageKey)}
                    </option>
                  ))}
                </select>
              </section>

              <section>
                <p className="mb-2 text-[11px] font-semibold text-txt-2">{t('filter.sound')}</p>
                <div className="flex flex-wrap gap-2">
                  {SOUNDS.map((sound) => (
                    <Chip
                      key={sound}
                      active={filters.sound === sound}
                      onClick={() => onChange({ ...filters, sound })}
                    >
                      {t(`filter.sound.${sound}` as MessageKey)}
                    </Chip>
                  ))}
                </div>
              </section>

              <section>
                <p className="mb-2 text-[11px] font-semibold text-txt-2">{t('filter.runtime')}</p>
                <div className="mb-2 flex flex-wrap gap-2">
                  {RUNTIME_PRESETS.map((max) => (
                    <Chip
                      key={max}
                      active={filters.runtimeMax === max}
                      onClick={() =>
                        onChange({
                          ...filters,
                          runtimeMin: undefined,
                          runtimeMax: filters.runtimeMax === max ? undefined : max,
                        })
                      }
                    >
                      ≤ {max} min
                    </Chip>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    value={filters.runtimeMin ?? ''}
                    onChange={(e) => setNum('runtimeMin')(e.target.value)}
                    placeholder={t('filter.runtime.min')}
                    className="rounded bg-surface-2 px-3 py-2 text-xs text-txt placeholder:text-txt-3"
                  />
                  <input
                    type="number"
                    value={filters.runtimeMax ?? ''}
                    onChange={(e) => setNum('runtimeMax')(e.target.value)}
                    placeholder={t('filter.runtime.max')}
                    className="rounded bg-surface-2 px-3 py-2 text-xs text-txt placeholder:text-txt-3"
                  />
                </div>
              </section>

              <section>
                <p className="mb-2 text-[11px] font-semibold text-txt-2">{t('filter.years')}</p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    value={filters.yearFrom ?? ''}
                    onChange={(e) => setNum('yearFrom')(e.target.value)}
                    placeholder={t('filter.years.from')}
                    className="rounded bg-surface-2 px-3 py-2 text-xs text-txt placeholder:text-txt-3"
                  />
                  <input
                    type="number"
                    value={filters.yearTo ?? ''}
                    onChange={(e) => setNum('yearTo')(e.target.value)}
                    placeholder={t('filter.years.to')}
                    className="rounded bg-surface-2 px-3 py-2 text-xs text-txt placeholder:text-txt-3"
                  />
                </div>
              </section>

              <section>
                <p className="mb-2 text-[11px] font-semibold text-txt-2">{t('filter.source')}</p>
                <div className="flex flex-wrap gap-2">
                  {SOURCE_KINDS.map((sourceKind) => (
                    <Chip
                      key={sourceKind}
                      active={filters.sourceKinds.includes(sourceKind)}
                      onClick={() => toggleSource(sourceKind)}
                    >
                      {t(`evidence.source.${sourceKind}` as MessageKey)}
                    </Chip>
                  ))}
                </div>
              </section>

              <section>
                <p className="mb-2 text-[11px] font-semibold text-txt-2">{t('filter.audioKnown')}</p>
                <Chip
                  active={filters.audioLicenseKnownOnly}
                  onClick={() =>
                    onChange({ ...filters, audioLicenseKnownOnly: !filters.audioLicenseKnownOnly })
                  }
                >
                  {t('filter.audioKnown')}
                </Chip>
              </section>
            </div>

            <div className="border-t border-line p-4">
              <button
                type="button"
                onClick={() => {
                  onChange({
                    ...filters,
                    sound: 'any',
                    audioLicenseKnownOnly: false,
                    runtimeMin: undefined,
                    runtimeMax: undefined,
                    yearFrom: undefined,
                    yearTo: undefined,
                    sourceKinds: [],
                  })
                  onSortChange('rating')
                }}
                className="w-full rounded bg-surface-2 px-3 py-2 text-xs font-semibold text-txt-2 hover:bg-line hover:text-txt"
              >
                {t('filter.reset')}
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  )
}

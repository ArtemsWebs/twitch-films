import type { VerdictTier } from '@/domain/verdict/types'
import type { FilterState, SoundFilter, SortKey } from '@/domain/filters/types'
import { useI18n } from '@/i18n/I18nProvider'
import type { MessageKey } from '@/i18n/messages'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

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
    <Button
      type="button"
      onClick={onClick}
      size="xs"
      variant={active ? 'default' : 'secondary'}
      className={cn('h-auto text-left leading-snug', wide && 'max-w-50 whitespace-normal')}
    >
      {children}
    </Button>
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

  const activeChips: { key: string; label: string; onClear: () => void }[] = [
    ...filters.genres.map((genre) => ({
      key: `genre:${genre}`,
      label: genre,
      onClear: () =>
        onChange({
          ...filters,
          genres: filters.genres.filter((x) => x !== genre),
        }),
    })),
    ...(filters.sound !== 'any'
      ? [
          {
            key: `sound:${filters.sound}`,
            label: t(`filter.sound.${filters.sound}` as MessageKey),
            onClear: () => onChange({ ...filters, sound: 'any' }),
          },
        ]
      : []),
    ...(filters.audioLicenseKnownOnly
      ? [
          {
            key: 'audioKnown',
            label: t('filter.audioKnown'),
            onClear: () => onChange({ ...filters, audioLicenseKnownOnly: false }),
          },
        ]
      : []),
    ...(filters.runtimeMin !== undefined || filters.runtimeMax !== undefined
      ? [
          {
            key: 'runtime',
            label: `${t('filter.runtime')}: ${filters.runtimeMin ?? '0'}-${filters.runtimeMax ?? '∞'} min`,
            onClear: () => onChange({ ...filters, runtimeMin: undefined, runtimeMax: undefined }),
          },
        ]
      : []),
    ...(filters.yearFrom !== undefined || filters.yearTo !== undefined
      ? [
          {
            key: 'years',
            label: `${t('filter.years')}: ${filters.yearFrom ?? '...'}-${filters.yearTo ?? '...'}`,
            onClear: () => onChange({ ...filters, yearFrom: undefined, yearTo: undefined }),
          },
        ]
      : []),
    ...filters.sourceKinds.map((sourceKind) => ({
      key: `source:${sourceKind}`,
      label: t(`evidence.source.${sourceKind}` as MessageKey),
      onClear: () =>
        onChange({
          ...filters,
          sourceKinds: filters.sourceKinds.filter((x) => x !== sourceKind),
        }),
    })),
  ]

  return (
    <Sheet>
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-4">
        {TIERS.map((tier) => (
          <Chip
            key={tier}
            wide
            active={filters.tiers.includes(tier)}
            onClick={() => toggleTier(tier)}
          >
            {/* У blocked в шаблоне есть {year}, но в фильтре нет контекста
                конкретного фильма, поэтому подставляем прочерк. */}
            {t(`tier.${tier}` as MessageKey, { year: '—' })}
          </Chip>
        ))}

        <span className="mx-1 h-5 w-px bg-line" />

        <Input
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
          placeholder={t('filter.search')}
          className="min-w-52 flex-1 border-none text-[11px]"
        />

        <SheetTrigger asChild>
          <Button
            type="button"
            size="xs"
            variant={hasAdvancedFilters ? 'default' : 'outline'}
            className={hasAdvancedFilters ? '' : 'text-txt-2'}
          >
            {t('filter.more')}
          </Button>
        </SheetTrigger>
      </div>

      {activeChips.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {activeChips.map((chip) => (
            <Button key={chip.key} type="button" size="xs" variant="secondary" onClick={chip.onClear}>
              {chip.label} ✕
            </Button>
          ))}
        </div>
      )}

      <SheetContent>
        <SheetHeader>
          <SheetTitle>{t('filter.drawer.title')}</SheetTitle>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
              <section>
                <p className="mb-2 text-[11px] font-semibold text-txt-2">{t('filter.genre')}</p>
                <Select onValueChange={(value) => value !== '__none' && toggleGenre(value)} value="__none">
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t('filter.genre')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">{t('filter.genre')}</SelectItem>
                    {genres.map((genre) => (
                      <SelectItem key={genre} value={genre}>
                        {genre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {filters.genres.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {filters.genres.map((genre) => (
                      <Chip key={`drawer-genre:${genre}`} active onClick={() => toggleGenre(genre)}>
                        {genre} ✕
                      </Chip>
                    ))}
                  </div>
                )}
              </section>

              <section>
                <p className="mb-2 text-[11px] font-semibold text-txt-2">{t('filter.sort')}</p>
                <Select value={sort} onValueChange={(value) => onSortChange(value as SortKey)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                  {SORTS.map((key) => (
                    <SelectItem key={key} value={key}>
                      {t(`sort.${key}` as MessageKey)}
                    </SelectItem>
                  ))}
                  </SelectContent>
                </Select>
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
                  <Input
                    type="number"
                    value={filters.runtimeMin ?? ''}
                    onChange={(e) => setNum('runtimeMin')(e.target.value)}
                    placeholder={t('filter.runtime.min')}
                    className="text-xs"
                  />
                  <Input
                    type="number"
                    value={filters.runtimeMax ?? ''}
                    onChange={(e) => setNum('runtimeMax')(e.target.value)}
                    placeholder={t('filter.runtime.max')}
                    className="text-xs"
                  />
                </div>
              </section>

              <section>
                <p className="mb-2 text-[11px] font-semibold text-txt-2">{t('filter.years')}</p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    value={filters.yearFrom ?? ''}
                    onChange={(e) => setNum('yearFrom')(e.target.value)}
                    placeholder={t('filter.years.from')}
                    className="text-xs"
                  />
                  <Input
                    type="number"
                    value={filters.yearTo ?? ''}
                    onChange={(e) => setNum('yearTo')(e.target.value)}
                    placeholder={t('filter.years.to')}
                    className="text-xs"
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

        <SheetFooter>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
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
          >
            {t('filter.reset')}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

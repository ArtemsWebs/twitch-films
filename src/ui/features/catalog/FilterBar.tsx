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
      className={`rounded px-3 py-1.5 text-left text-[11px] leading-snug transition ${wide ? 'max-w-[200px] whitespace-normal' : ''} ${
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

      {SOUNDS.map((sound) => (
        <Chip
          key={sound}
          active={filters.sound === sound}
          onClick={() => onChange({ ...filters, sound })}
        >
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

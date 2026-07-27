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

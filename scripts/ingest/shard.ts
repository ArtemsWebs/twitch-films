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
      'public-domain': entries.filter((e) => e.tier === 'public-domain').length,
      'needs-check': entries.filter((e) => e.tier === 'needs-check').length,
      'no-bans-recorded': entries.filter((e) => e.tier === 'no-bans-recorded').length,
      risk: entries.filter((e) => e.tier === 'risk').length,
      blocked: entries.filter((e) => e.tier === 'blocked').length,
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

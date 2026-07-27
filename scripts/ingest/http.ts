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

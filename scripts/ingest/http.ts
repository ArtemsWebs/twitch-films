export const USER_AGENT =
  'twitch-films-ingest/0.1 (https://github.com/AlexKor/twitch-films)'

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

const MAX_ATTEMPTS = 4
const BASE_BACKOFF_MS = 5_000
const MAX_BACKOFF_MS = 120_000

/** Сколько ждать перед повтором. WDQS присылает Retry-After — его и слушаем,
 *  иначе экспоненциальная задержка. Верхняя граница, чтобы кривой заголовок
 *  не усыпил пайплайн на час. */
export function retryDelayMs(res: Response, attempt: number): number {
  const header = res.headers.get('retry-after')
  if (header) {
    const seconds = Number(header)
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, MAX_BACKOFF_MS)
    }
  }
  return Math.min(BASE_BACKOFF_MS * 2 ** attempt, MAX_BACKOFF_MS)
}

/** Ответы, при которых повтор осмыслен: троттлинг и временные сбои сервера.
 *  404 или 400 повторять бессмысленно — они не станут другими. */
function isRetryable(status: number): boolean {
  return status === 429 || status === 503 || status === 502 || status === 504
}

/** Публичный WDQS троттлит агрессивно и отдаёт 429 без предупреждения —
 *  без повторов пайплайн падает на первой же длинной выборке. */
export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  let lastError = ''

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const res = await fetch(url, {
      ...init,
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...init?.headers },
    })

    if (res.ok) return (await res.json()) as T

    lastError = `${res.status} ${res.statusText}`
    if (!isRetryable(res.status) || attempt === MAX_ATTEMPTS - 1) break

    const delay = retryDelayMs(res, attempt)
    console.warn(`[http] ${res.status}, повтор через ${Math.round(delay / 1000)}с — ${url.slice(0, 90)}`)
    await sleep(delay)
  }

  throw new Error(`${lastError} for ${url}`)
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

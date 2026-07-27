import type { Lang } from '../locale'
import { en, type MessageKey } from './en'
import { ru } from './ru'

const DICTS: Record<Lang, Record<MessageKey, string>> = { en, ru }

export type { MessageKey }

export function translate(
  lang: Lang,
  key: MessageKey,
  params?: Record<string, string | number>,
): string {
  const template = DICTS[lang][key]
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  )
}

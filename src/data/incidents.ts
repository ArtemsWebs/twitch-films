import type { Incident } from '@/domain/incidents/types'
import raw from './incidents.json'

/** Курируемая база инцидентов — правится людьми, не генерируется ingest'ом.
 *  Поэтому лежит в src/data (адаптер доступа к данным), а не в public/data,
 *  куда пишутся сгенерированные шарды каталога. Список маленький (единицы
 *  записей), так что бандлится напрямую, а не грузится отдельным запросом. */
export const incidents: Incident[] = raw as Incident[]

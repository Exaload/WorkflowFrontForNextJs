// Small formatting helpers shared by the React parts.

import type { NodeManifest } from '../contract/manifest.ts'
import { WorkflowApiError } from '../http.ts'
import type { WorkflowLabels } from '../labels.ts'

export function errorText(err: unknown, fallback: string): string {
    if (err instanceof WorkflowApiError || err instanceof Error) return err.message || fallback
    return fallback
}

export function formatDate(iso: string, locale: string): string {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return iso
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export function formatTime(iso: string, locale: string): string {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return iso
    return new Intl.DateTimeFormat(locale, { timeStyle: 'medium' }).format(date)
}

const STEPS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['second', 60], ['minute', 60], ['hour', 24], ['day', 30], ['month', 12], ['year', Infinity],
]

export function formatRelative(iso: string, locale: string, now = Date.now()): string {
    const then = new Date(iso).getTime()
    if (Number.isNaN(then)) return iso
    let value = Math.round((then - now) / 1000)
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
    for (const [unit, size] of STEPS) {
        if (Math.abs(value) < size) return rtf.format(value, unit)
        value = Math.round(value / size)
    }
    return iso
}

/** What started a run, in words: the trigger's manifest label, or the plain name of `manual` / `dry_run`. */
export function triggerName(
    trigger: string,
    manifests: NodeManifest[] | null,
    labels: Pick<WorkflowLabels, 'runManual' | 'runTriggerDry'>,
): string {
    if (trigger === 'manual') return labels.runManual
    if (trigger === 'dry_run') return labels.runTriggerDry
    return manifests?.find((m) => m.type === trigger)?.label ?? trigger
}

/** Whole seconds between two ISO dates, or null when the end is unknown. */
export function secondsBetween(start: string, end: string | null | undefined): number | null {
    if (!end) return null
    const diff = (new Date(end).getTime() - new Date(start).getTime()) / 1000
    return Number.isFinite(diff) ? Math.max(0, Math.round(diff)) : null
}

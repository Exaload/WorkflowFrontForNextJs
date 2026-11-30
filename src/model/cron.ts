// A plain-words preview for 5-field cron expressions. Common shapes get a sentence;
// anything else valid is "custom", anything malformed is "invalid".

import type { CronLabels } from '../labels.ts'

export interface CronPreview {
    ok: boolean
    text: string
}

const FIELD = /^[\d*/,-]+$/

function int(text: string | undefined, max: number): number | null {
    if (text === undefined || !/^\d+$/.test(text)) return null
    const n = Number(text)
    return n <= max ? n : null
}

function time(hour: number, minute: number): string {
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/** Weekday field as sorted day numbers (0 = Sunday, 7 folded into 0), or null when too exotic. */
function weekdays(field: string): number[] | null {
    const days = new Set<number>()
    for (const part of field.split(',')) {
        const range = /^(\d)-(\d)$/.exec(part)
        if (range) {
            const from = Number(range[1])
            const to = Number(range[2])
            if (from > to || to > 7) return null
            for (let d = from; d <= to; d += 1) days.add(d % 7)
            continue
        }
        const single = int(part, 7)
        if (single === null) return null
        days.add(single % 7)
    }
    return [...days].sort((a, b) => a - b)
}

export function describeCron(expression: string, labels: CronLabels): CronPreview {
    const fields = expression.trim().split(/\s+/)
    if (fields.length !== 5 || !fields.every((f) => FIELD.test(f))) {
        return { ok: false, text: labels.invalid }
    }
    const [minute, hour, dom, month, dow] = fields as [string, string, string, string, string]
    const custom = { ok: true, text: labels.custom }
    if (month !== '*') return custom
    const every = /^\*\/(\d+)$/.exec(minute)
    const m = int(minute, 59)
    const h = int(hour, 23)
    const rest = hour === '*' && dom === '*' && dow === '*'
    if (minute === '*' && rest) return { ok: true, text: labels.everyMinute }
    if (every && rest && Number(every[1]) > 0) return { ok: true, text: labels.everyMinutes(Number(every[1])) }
    if (m === null) return custom
    if (rest) return { ok: true, text: labels.hourly(m) }
    if (h === null) return custom
    if (dom === '*' && dow === '*') return { ok: true, text: labels.daily(time(h, m)) }
    if (dom === '*') {
        const days = weekdays(dow)
        if (!days || days.length === 0) return custom
        const names = days.map((d) => labels.dayNames[d] ?? String(d))
        return { ok: true, text: labels.weekly(labels.joinDays(names), time(h, m)) }
    }
    const day = int(dom, 31)
    if (day !== null && day > 0 && dow === '*') return { ok: true, text: labels.monthly(day, time(h, m)) }
    return custom
}

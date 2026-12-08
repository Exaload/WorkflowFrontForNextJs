'use client'

import { useEffect, useMemo, useState } from 'react'
import type { JsonValue } from '../../contract/graph.ts'
import type { Run, RunEvent, RunEventType, RunStatus } from '../../contract/workflow.ts'
import { manifestFor } from '../../model/graphOps.ts'
import { useWorkflows } from '../context.tsx'
import { errorText, formatDate, formatTime, secondsBetween, triggerName } from '../format.ts'
import type { Tone } from '../ui.tsx'
import { BackLink, Chip, Collapse, LoadState, Notice } from '../ui.tsx'
import { JsonTree } from './JsonTree.tsx'

export const POLL_MS = 1500
const ACTIVE: ReadonlySet<RunStatus> = new Set(['queued', 'running', 'waiting'])

export const RUN_TONE: Record<RunStatus, Tone> = {
    queued: 'neutral', running: 'accent', waiting: 'warn', succeeded: 'good', failed: 'bad', cancelled: 'neutral',
}

const EVENT_TONE: Partial<Record<RunEventType, Tone>> = {
    node_started: 'accent', node_output: 'good', node_failed: 'bad', node_skipped: 'neutral',
    node_waiting: 'warn', run_succeeded: 'good', run_failed: 'bad',
}

const RUN_GROUP = '__run'

interface Group {
    key: string
    events: RunEvent[]
}

function groupEvents(events: RunEvent[]): Group[] {
    const sorted = [...events].sort((a, b) => a.seq - b.seq)
    const map = new Map<string, Group>([[RUN_GROUP, { key: RUN_GROUP, events: [] }]])
    for (const e of sorted) {
        const key = e.nodeId ?? RUN_GROUP
        const group = map.get(key) ?? { key, events: [] }
        group.events.push(e)
        map.set(key, group)
    }
    return [...map.values()].filter((g) => g.events.length > 0)
}

function Data({ type, data }: { type: RunEventType; data: JsonValue }) {
    const { labels } = useWorkflows()
    const [open, setOpen] = useState(false)
    if (typeof data === 'string') return <p className={`wf-event-text${type === 'node_failed' ? ' wf-event-text--bad' : ''}`}>{data}</p>
    return (
        <div className="wf-event-data">
            <button type="button" className="wf-link" aria-expanded={open} onClick={() => setOpen(!open)}>
                <span className="wf-json-chevron" aria-hidden="true" data-open={open} />
                {labels.runOutputs}
            </button>
            <Collapse open={open}><JsonTree value={data} /></Collapse>
        </div>
    )
}

export interface RunViewerProps {
    runId: string
    /** Shown as the title; falls back to the run's own `workflowName`. */
    workflowName?: string
    /** Adds a plain back link "Workflows" above the title. */
    onBack?: () => void
}

export function RunViewer({ runId, workflowName, onBack }: RunViewerProps) {
    const { api, labels, manifests, cx } = useWorkflows()
    const [run, setRun] = useState<Run | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [attempt, setAttempt] = useState(0)
    const [names, setNames] = useState<Map<string, string>>(new Map())
    const workflowId = run?.workflowId
    const versionId = run?.versionId

    useEffect(() => {
        let alive = true
        let timer: number | undefined
        setError(null)
        const tick = async () => {
            try {
                const next = await api.getRun(runId)
                if (!alive) return
                setRun(next)
                if (ACTIVE.has(next.status)) timer = window.setTimeout(tick, POLL_MS)
            } catch (err) {
                if (alive) setError(errorText(err, labels.errorGeneric))
            }
        }
        void tick()
        return () => {
            alive = false
            window.clearTimeout(timer)
        }
    }, [api, runId, attempt, labels.errorGeneric])

    // Step names come from the version the run used; without them the ids stand in.
    useEffect(() => {
        if (!workflowId || !versionId || !manifests) return
        let alive = true
        api.listVersions(workflowId).then((versions) => {
            const graph = versions.find((v) => v.id === versionId)?.graph
            if (!alive || !graph) return
            setNames(new Map(graph.nodes.map((n) => [n.id, n.label ?? manifestFor(n, manifests)?.label ?? n.id])))
        }, () => undefined)
        return () => { alive = false }
    }, [api, workflowId, versionId, manifests])

    const groups = useMemo(() => groupEvents(run?.events ?? []), [run?.events])

    async function cancel() {
        try {
            const summary = await api.cancelRun(runId)
            setRun((prev) => (prev ? { ...prev, ...summary } : prev))
            setAttempt((n) => n + 1)
        } catch (err) {
            setError(errorText(err, labels.errorGeneric))
        }
    }

    return (
        <LoadState loading={!run && !error} error={error} hasData={run !== null} onRetry={() => setAttempt((n) => n + 1)}>
            {run ? (
                <article className="wf-run">
                    <header className="wf-run-head">
                        <BackLink onBack={onBack} />
                        {workflowName ?? run.workflowName ? (
                            <h1 className="wf-run-title">{workflowName ?? run.workflowName}</h1>
                        ) : null}
                        <div className="wf-run-chips">
                            <Chip tone={RUN_TONE[run.status]}>{labels.runStatus[run.status]}</Chip>
                            {run.dryRun ? <Chip tone="warn">{labels.runDry}</Chip> : null}
                            {ACTIVE.has(run.status) ? <span className="wf-live">{labels.runLive}</span> : null}
                        </div>
                        <p className="wf-run-meta">
                            <span>{labels.runTrigger(triggerName(run.trigger, manifests, labels))}</span>
                            <span>{formatDate(run.startedAt, labels.locale)}</span>
                            {secondsBetween(run.startedAt, run.finishedAt) !== null
                                ? <span>{labels.runDuration(secondsBetween(run.startedAt, run.finishedAt) ?? 0)}</span>
                                : null}
                        </p>
                        {ACTIVE.has(run.status) ? (
                            <button type="button" className={cx('wf-btn', 'button')} onClick={cancel}>{labels.runCancel}</button>
                        ) : null}
                    </header>
                    {run.error ? <Notice tone="bad">{run.error}</Notice> : null}
                    {error ? <Notice tone="bad">{error}</Notice> : null}
                    {groups.length === 0 ? <p className="wf-muted">{labels.runNoEvents}</p> : (
                        <ol className="wf-timeline">
                            {groups.map((group) => {
                                const last = group.events[group.events.length - 1]
                                const title = group.key === RUN_GROUP ? labels.runGroupRun : names.get(group.key) ?? group.key
                                return (
                                    <li key={group.key} className="wf-group">
                                        <div className="wf-group-head">
                                            <h3 className="wf-group-title">{title}</h3>
                                            {last && group.key !== RUN_GROUP ? (
                                                <Chip tone={EVENT_TONE[last.type] ?? 'neutral'}>{labels.runEvent[last.type]}</Chip>
                                            ) : null}
                                        </div>
                                        <ol className="wf-events">
                                            {group.events.map((e) => (
                                                <li key={e.seq} className="wf-event">
                                                    <time className="wf-event-time" dateTime={e.at}>
                                                        {formatTime(e.at, labels.locale)}
                                                    </time>
                                                    <span className="wf-event-type">{labels.runEvent[e.type]}</span>
                                                    {e.data !== undefined && e.data !== null ? <Data type={e.type} data={e.data} /> : null}
                                                </li>
                                            ))}
                                        </ol>
                                    </li>
                                )
                            })}
                        </ol>
                    )}
                </article>
            ) : null}
        </LoadState>
    )
}

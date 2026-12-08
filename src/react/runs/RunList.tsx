'use client'

import { useEffect, useState } from 'react'
import type { RunStatus, RunSummary } from '../../contract/workflow.ts'
import { useWorkflows } from '../context.tsx'
import { errorText, formatDate, secondsBetween } from '../format.ts'
import { Chip, Collapse, LoadState, Notice } from '../ui.tsx'
import { useLoad } from '../useLoad.ts'
import { POLL_MS, RUN_TONE, RunViewer } from './RunViewer.tsx'

const ACTIVE: ReadonlySet<RunStatus> = new Set(['queued', 'running', 'waiting'])

export interface RunListProps {
    workflowId?: string
    /** Called when a run is chosen; without it the run opens in place under its row. */
    onOpenRun?: (runId: string) => void
}

export function RunList({ workflowId, onOpenRun }: RunListProps) {
    const { api, labels, cx } = useWorkflows()
    const first = useLoad(() => api.listRuns({ workflowId }), [api, workflowId])
    const [more, setMore] = useState<RunSummary[]>([])
    const [cursor, setCursor] = useState<string | null | undefined>(undefined)
    const [problem, setProblem] = useState<string | null>(null)
    const [openId, setOpenId] = useState<string | null>(null)
    const { data, setData } = first

    useEffect(() => {
        setMore([])
        setCursor(undefined)
    }, [workflowId])

    // The first page refreshes while any of its runs is still going.
    const active = data?.items.some((r) => ACTIVE.has(r.status)) ?? false
    useEffect(() => {
        if (!active) return
        let alive = true
        const timer = window.setInterval(() => {
            api.listRuns({ workflowId }).then((page) => { if (alive) setData(page) }, () => undefined)
        }, POLL_MS)
        return () => {
            alive = false
            window.clearInterval(timer)
        }
    }, [active, api, workflowId, setData])

    const next = cursor === undefined ? data?.next : cursor
    async function loadMore() {
        if (!next) return
        try {
            const page = await api.listRuns({ workflowId, cursor: next })
            setMore((prev) => [...prev, ...page.items])
            setCursor(page.next ?? null)
        } catch (err) {
            setProblem(errorText(err, labels.errorGeneric))
        }
    }

    const items = [...(data?.items ?? []), ...more]
    return (
        <LoadState loading={first.loading} error={first.error} hasData={data !== null} onRetry={first.reload}>
            {problem ? <Notice tone="bad">{problem}</Notice> : null}
            {items.length === 0 ? <p className="wf-muted">{labels.runsEmpty}</p> : (
                <ul className="wf-runs">
                    {items.map((run) => {
                        const open = openId === run.id
                        const seconds = secondsBetween(run.startedAt, run.finishedAt)
                        return (
                            <li key={run.id} className={cx('wf-run-row', 'plate')}>
                                <button
                                    type="button"
                                    className="wf-run-line"
                                    aria-expanded={onOpenRun ? undefined : open}
                                    onClick={() => (onOpenRun ? onOpenRun(run.id) : setOpenId(open ? null : run.id))}
                                >
                                    <Chip tone={RUN_TONE[run.status]}>{labels.runStatus[run.status]}</Chip>
                                    {run.dryRun ? <Chip tone="warn">{labels.runDry}</Chip> : null}
                                    {run.workflowName && !workflowId ? <span className="wf-run-name">{run.workflowName}</span> : null}
                                    <span className="wf-run-when">{formatDate(run.startedAt, labels.locale)}</span>
                                    {seconds !== null ? <span className="wf-muted">{labels.runDuration(seconds)}</span> : null}
                                </button>
                                {onOpenRun ? null : <Collapse open={open}>{open ? <RunViewer runId={run.id} /> : null}</Collapse>}
                            </li>
                        )
                    })}
                </ul>
            )}
            {next ? <button type="button" className={cx('wf-btn', 'button')} onClick={loadMore}>{labels.loadMore}</button> : null}
        </LoadState>
    )
}

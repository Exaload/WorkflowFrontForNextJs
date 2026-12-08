'use client'

import { useState } from 'react'
import { emptyGraph } from '../contract/graph.ts'
import type { WorkflowSummary } from '../contract/workflow.ts'
import { useWorkflows } from './context.tsx'
import { errorText, formatRelative } from './format.ts'
import { RUN_TONE } from './runs/RunViewer.tsx'
import type { Tone } from './ui.tsx'
import { Chip, LoadState, Notice, Switch } from './ui.tsx'
import { useLoad } from './useLoad.ts'

export interface WorkflowListProps {
    /** Called with a workflow id when a row is opened or a workflow was just created. */
    onOpen: (workflowId: string) => void
    /** Called with a run id when the last run is clicked; without it the run is plain text. */
    onOpenRun?: (runId: string) => void
}

export function WorkflowList({ onOpen, onOpenRun }: WorkflowListProps) {
    const { api, labels, cx } = useWorkflows()
    const [archived, setArchived] = useState(false)
    const [busy, setBusy] = useState(false)
    const [problem, setProblem] = useState<string | null>(null)
    const list = useLoad(() => api.listWorkflows(archived ? { archived: true } : undefined), [api, archived])

    async function create() {
        setBusy(true)
        setProblem(null)
        try {
            const created = await api.createWorkflow({ name: labels.newWorkflowName, graph: emptyGraph() })
            onOpen(created.id)
        } catch (err) {
            setProblem(errorText(err, labels.errorGeneric))
            setBusy(false)
        }
    }

    async function toggle(item: WorkflowSummary, enabled: boolean) {
        setProblem(null)
        const swap = (value: boolean) => list.setData(
            (list.data ?? []).map((w) => (w.id === item.id ? { ...w, enabled: value } : w)),
        )
        swap(enabled)
        try {
            await api.updateWorkflow(item.id, { enabled })
        } catch (err) {
            swap(!enabled)
            setProblem(errorText(err, labels.errorGeneric))
        }
    }

    return (
        <section className="wf-list">
            <div className={cx('wf-list-head', 'plate')}>
                <div className="wf-check">
                    <Switch checked={archived} label={labels.showArchived} onChange={setArchived} />
                    <span>{labels.showArchived}</span>
                </div>
                <button type="button" className={cx('wf-btn wf-btn--primary', 'primary')} disabled={busy} onClick={create}>
                    {labels.newWorkflow}
                </button>
            </div>
            {problem ? <Notice tone="bad">{problem}</Notice> : null}
            <LoadState loading={list.loading} error={list.error} hasData={list.data !== null} onRetry={list.reload}>
                {list.data && list.data.length === 0 ? (
                    <div className="wf-state">
                        <p className="wf-state-title">{labels.listEmpty}</p>
                        <p>{labels.listEmptyHint}</p>
                    </div>
                ) : (
                    <ul className="wf-rows" aria-busy={list.loading}>
                        {(list.data ?? []).map((item) => (
                            <Row key={item.id} item={item} onOpen={onOpen} onOpenRun={onOpenRun} onToggle={toggle} />
                        ))}
                    </ul>
                )}
            </LoadState>
        </section>
    )
}

function statuses(item: WorkflowSummary, labels: ReturnType<typeof useWorkflows>['labels']): Array<[Tone, string]> {
    const out: Array<[Tone, string]> = []
    if (item.archived) out.push(['neutral', labels.statusArchived])
    else if (item.liveVersion != null && item.enabled) out.push(['good', labels.statusLive])
    else out.push(['neutral', labels.statusDisabled])
    if (item.hasDraft) {
        if (item.draftByAgent) out.push(['accent', labels.statusAgentDraft(labels.agent)])
        else out.push(['warn', labels.statusDraft])
    }
    return out
}

interface RowProps {
    item: WorkflowSummary
    onOpen: (id: string) => void
    onOpenRun?: (runId: string) => void
    onToggle: (item: WorkflowSummary, enabled: boolean) => void
}

function Row({ item, onOpen, onOpenRun, onToggle }: RowProps) {
    const { labels, cx } = useWorkflows()
    const run = item.lastRun
    const lastRun = run ? (
        <span className="wf-row-run">
            <Chip tone={RUN_TONE[run.status]}>{labels.runStatus[run.status]}</Chip>
            <span>{formatRelative(run.startedAt, labels.locale)}</span>
        </span>
    ) : <span className="wf-row-run wf-muted">{labels.neverRun}</span>

    return (
        <li className={cx('wf-row', 'plate')}>
            <button type="button" className="wf-row-main" onClick={() => onOpen(item.id)}>
                <span className="wf-row-name">{item.name}</span>
                {item.description ? <span className="wf-row-desc">{item.description}</span> : null}
                <span className="wf-row-chips">
                    {statuses(item, labels).map(([tone, text]) => <Chip key={text} tone={tone}>{text}</Chip>)}
                </span>
            </button>
            <div className="wf-row-side">
                {run && onOpenRun ? (
                    <button
                        type="button"
                        className="wf-link"
                        title={labels.lastRun}
                        onClick={() => onOpenRun(run.id)}
                    >
                        {lastRun}
                    </button>
                ) : lastRun}
                <Switch
                    checked={item.enabled}
                    label={labels.enableToggle(item.name)}
                    disabled={item.archived || item.liveVersion == null}
                    title={item.liveVersion == null ? labels.enableNeedsLive : undefined}
                    onChange={(next) => onToggle(item, next)}
                />
            </div>
        </li>
    )
}

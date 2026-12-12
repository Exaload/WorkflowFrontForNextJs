'use client'

import { useMemo, useState } from 'react'
import { emptyGraph } from '../contract/graph.ts'
import type { NodeManifest } from '../contract/manifest.ts'
import type { WorkflowSummary } from '../contract/workflow.ts'
import { useWorkflows } from './context.tsx'
import { NodeIcon } from './editor/Palette.tsx'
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

type Filter = 'all' | 'active' | 'review' | 'archived'

const isActive = (w: WorkflowSummary) => w.enabled && w.liveVersion != null
const needsReview = (w: WorkflowSummary) => w.hasDraft && w.draftByAgent

/** Drafts waiting for a look come first, then the most recently changed. */
function ordered(items: WorkflowSummary[]): WorkflowSummary[] {
    return [...items].sort((a, b) => Number(needsReview(b)) - Number(needsReview(a)) || b.updatedAt.localeCompare(a.updatedAt))
}

export function WorkflowList({ onOpen, onOpenRun }: WorkflowListProps) {
    const { api, labels, cx } = useWorkflows()
    const [filter, setFilter] = useState<Filter>('all')
    const [query, setQuery] = useState('')
    const [busy, setBusy] = useState(false)
    const [problem, setProblem] = useState<string | null>(null)
    const archived = filter === 'archived'
    const list = useLoad(() => api.listWorkflows(archived ? { archived: true } : undefined), [api, archived])
    // counts read the live list; the archived tab loads another list, so it shows none
    const live = archived ? null : list.data
    const counts = live ? { all: live.length, active: live.filter(isActive).length, review: live.filter(needsReview).length } : null

    const shown = useMemo(() => {
        const needle = query.trim().toLocaleLowerCase()
        return ordered((list.data ?? []).filter((w) => {
            if (filter === 'active' && !isActive(w)) return false
            if (filter === 'review' && !needsReview(w)) return false
            return !needle || `${w.name} ${w.description ?? ''}`.toLocaleLowerCase().includes(needle)
        }))
    }, [list.data, filter, query])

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

    const tabs: Array<[Filter, string, number | undefined]> = [
        ['all', labels.filterAll, counts?.all],
        ['active', labels.filterActive, counts?.active],
        ['review', labels.filterReview, counts?.review],
        ['archived', labels.filterArchived, undefined],
    ]
    const empty = list.data !== null && list.data.length === 0 && filter === 'all' && !query

    return (
        <section className="wf-list">
            <div className={cx('wf-list-head', 'plate')}>
                <input
                    className={cx('wf-input wf-list-search', 'input')}
                    type="search"
                    autoComplete="off"
                    aria-label={labels.searchWorkflows}
                    placeholder={labels.searchWorkflows}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
                <div className="wf-seg" role="group" aria-label={labels.filterLabel}>
                    {tabs.map(([id, text, count]) => (
                        <button
                            key={id}
                            type="button"
                            className="wf-seg-btn"
                            aria-pressed={filter === id}
                            onClick={() => setFilter(id)}
                        >
                            {text}
                            {count ? <span className="wf-seg-count">{count}</span> : null}
                        </button>
                    ))}
                </div>
                <button type="button" className={cx('wf-btn wf-btn--primary', 'primary')} disabled={busy} onClick={create}>
                    {labels.newWorkflow}
                </button>
            </div>
            {problem ? <Notice tone="bad">{problem}</Notice> : null}
            <LoadState loading={list.loading} error={list.error} hasData={list.data !== null} onRetry={list.reload}>
                {empty ? (
                    <div className={cx('wf-state', 'plate')}>
                        <p className="wf-state-title">{labels.listEmpty}</p>
                        <p>{labels.listEmptyHint}</p>
                        <button type="button" className={cx('wf-btn wf-btn--primary', 'primary')} disabled={busy} onClick={create}>
                            {labels.newWorkflow}
                        </button>
                    </div>
                ) : (
                    <div className={cx('wf-table', 'plate')}>
                        <div className="wf-table-head" aria-hidden="true">
                            <span>{labels.colName}</span>
                            <span>{labels.colTrigger}</span>
                            <span>{labels.lastRun}</span>
                            <span>{labels.colActive}</span>
                        </div>
                        {shown.length === 0 ? (
                            <p className="wf-table-none">{labels.noMatch}</p>
                        ) : (
                            <ul className="wf-rows" aria-busy={list.loading}>
                                {shown.map((item) => (
                                    <Row key={item.id} item={item} onOpen={onOpen} onOpenRun={onOpenRun} onToggle={toggle} />
                                ))}
                            </ul>
                        )}
                    </div>
                )}
            </LoadState>
        </section>
    )
}

function statuses(item: WorkflowSummary, labels: ReturnType<typeof useWorkflows>['labels']): Array<[Tone, string]> {
    const out: Array<[Tone, string]> = []
    if (item.archived) out.push(['neutral', labels.statusArchived])
    else if (item.liveVersion == null) out.push(['neutral', labels.statusDisabled])
    if (item.hasDraft) {
        if (item.draftByAgent) out.push(['accent', labels.statusAgentDraft(labels.agent)])
        else out.push(['warn', labels.statusDraft])
    }
    return out
}

/** What starts the workflow, named and drawn like the step in the editor's palette. */
function Triggers({ types, manifests }: { types: string[]; manifests: NodeManifest[] | null }) {
    const { labels } = useWorkflows()
    if (types.length === 0) return <span className="wf-muted">{labels.triggerNone}</span>
    return (
        <span className="wf-row-triggers">
            {types.map((type) => {
                const manifest = manifests?.find((m) => m.type === type)
                return (
                    <span key={type} className="wf-row-trigger">
                        <NodeIcon icon={manifest?.icon} />
                        {manifest?.label ?? type}
                    </span>
                )
            })}
        </span>
    )
}

interface RowProps {
    item: WorkflowSummary
    onOpen: (id: string) => void
    onOpenRun?: (runId: string) => void
    onToggle: (item: WorkflowSummary, enabled: boolean) => void
}

function Row({ item, onOpen, onOpenRun, onToggle }: RowProps) {
    const { labels, manifests } = useWorkflows()
    const run = item.lastRun
    const lastRun = run ? (
        <span className="wf-row-run">
            <Chip tone={RUN_TONE[run.status]}>{labels.runStatus[run.status]}</Chip>
            <span>{formatRelative(run.startedAt, labels.locale)}</span>
        </span>
    ) : <span className="wf-row-run wf-muted">{labels.neverRun}</span>
    const chips = statuses(item, labels)

    return (
        <li className="wf-row" data-review={needsReview(item) || undefined}>
            <button type="button" className="wf-row-main" onClick={() => onOpen(item.id)}>
                <span className="wf-row-name">
                    {item.name}
                    {chips.map(([tone, text]) => <Chip key={text} tone={tone}>{text}</Chip>)}
                </span>
                {item.description ? <span className="wf-row-desc">{item.description}</span> : null}
            </button>
            <span className="wf-row-cell" data-label={labels.colTrigger}>
                <Triggers types={item.triggerTypes} manifests={manifests} />
            </span>
            <span className="wf-row-cell" data-label={labels.lastRun}>
                {run && onOpenRun ? (
                    <button type="button" className="wf-link" title={labels.lastRun} onClick={() => onOpenRun(run.id)}>
                        {lastRun}
                    </button>
                ) : lastRun}
            </span>
            <span className="wf-row-cell wf-row-switch" data-label={labels.colActive}>
                <Switch
                    checked={item.enabled}
                    label={labels.enableToggle(item.name)}
                    disabled={item.archived || item.liveVersion == null}
                    title={item.liveVersion == null ? labels.enableNeedsLive : undefined}
                    onChange={(next) => onToggle(item, next)}
                />
            </span>
        </li>
    )
}

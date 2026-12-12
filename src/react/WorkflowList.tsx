'use client'

import type { ReactNode } from 'react'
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
    /** Called with a workflow id when a card is opened or a workflow was just created. */
    onOpen: (workflowId: string) => void
    /** Called with a run id when the last run is clicked; without it the run is plain text. */
    onOpenRun?: (runId: string) => void
    /** The host's few words on what workflows do, left of the creating action. */
    intro?: ReactNode
}

type Filter = 'all' | 'active' | 'review' | 'archived'

/** Steps drawn on a card before the rest folds into a count. */
const CHAIN_MAX = 8

const isActive = (w: WorkflowSummary) => w.enabled && w.liveVersion != null
const needsReview = (w: WorkflowSummary) => w.hasDraft && w.draftByAgent

/** Drafts waiting for a look come first, then the most recently changed. */
function ordered(items: WorkflowSummary[]): WorkflowSummary[] {
    return [...items].sort((a, b) => Number(needsReview(b)) - Number(needsReview(a)) || b.updatedAt.localeCompare(a.updatedAt))
}

export function WorkflowList({ onOpen, onOpenRun, intro }: WorkflowListProps) {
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
            <div className="wf-list-top">
                <div className="wf-list-intro">{intro}</div>
                <div className="wf-list-create">
                    <button type="button" className={cx('wf-btn wf-btn--primary', 'primary')} disabled={busy} onClick={create}>
                        {labels.newWorkflow}
                    </button>
                    {counts ? <span className="wf-list-count">{labels.workflowCount(counts.all)}</span> : null}
                </div>
            </div>
            {empty ? null : (
                <div className="wf-list-tools">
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
                </div>
            )}
            {problem ? <Notice tone="bad">{problem}</Notice> : null}
            <LoadState loading={list.loading} error={list.error} hasData={list.data !== null} onRetry={list.reload}>
                {empty ? (
                    <div className={cx('wf-state', 'plate')}>
                        <p className="wf-state-title">{labels.listEmpty}</p>
                        <p>{labels.listEmptyHint}</p>
                    </div>
                ) : shown.length === 0 ? (
                    <p className="wf-cards-none">{labels.noMatch}</p>
                ) : (
                    <ul className="wf-cards" aria-busy={list.loading}>
                        {shown.map((item) => (
                            <Card key={item.id} item={item} onOpen={onOpen} onOpenRun={onOpenRun} onToggle={toggle} />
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
    else if (item.liveVersion == null) out.push(['neutral', labels.statusDisabled])
    if (item.hasDraft) {
        if (item.draftByAgent) out.push(['accent', labels.statusAgentDraft(labels.agent)])
        else out.push(['warn', labels.statusDraft])
    }
    return out
}

/** The steps in flow order, drawn like the editor's palette; past CHAIN_MAX the rest is a count. */
function StepChain({ types, manifests }: { types: string[]; manifests: NodeManifest[] | null }) {
    const { labels } = useWorkflows()
    if (types.length === 0) return <p className="wf-card-none">{labels.triggerNone}</p>
    const drawn = types.slice(0, CHAIN_MAX)
    const rest = types.length - drawn.length
    return (
        <ol className="wf-chain" aria-label={labels.stepsLabel}>
            {drawn.map((type, i) => {
                const manifest = manifests?.find((m) => m.type === type)
                const label = manifest?.label ?? type
                return (
                    // a type can repeat in one chain: the position keeps the key unique
                    // biome-ignore lint/suspicious/noArrayIndexKey: steps have no id in a summary
                    <li key={`${i}-${type}`} className="wf-chain-step" data-trigger={type.startsWith('trigger.') || undefined} title={label}>
                        <NodeIcon icon={manifest?.icon} />
                        <span className="wf-sr">{label}</span>
                    </li>
                )
            })}
            {rest > 0 ? <li className="wf-chain-step wf-chain-more">+{rest}</li> : null}
        </ol>
    )
}

interface CardProps {
    item: WorkflowSummary
    onOpen: (id: string) => void
    onOpenRun?: (runId: string) => void
    onToggle: (item: WorkflowSummary, enabled: boolean) => void
}

function Card({ item, onOpen, onOpenRun, onToggle }: CardProps) {
    const { labels, manifests, cx } = useWorkflows()
    const run = item.lastRun
    const lastRun = run ? (
        <span className="wf-card-run">
            <Chip tone={RUN_TONE[run.status]}>{labels.runStatus[run.status]}</Chip>
            <span>{formatRelative(run.startedAt, labels.locale)}</span>
        </span>
    ) : <span className="wf-card-run">{labels.neverRun}</span>
    const chips = statuses(item, labels)

    return (
        <li className={cx('wf-card', 'plate')} data-review={needsReview(item) || undefined}>
            <div className="wf-card-body">
                <div className="wf-card-head">
                    <h3 className="wf-card-name">{item.name}</h3>
                    <Switch
                        checked={item.enabled}
                        label={labels.enableToggle(item.name)}
                        disabled={item.archived || item.liveVersion == null}
                        title={item.liveVersion == null ? labels.enableNeedsLive : undefined}
                        onChange={(next) => onToggle(item, next)}
                    />
                </div>
                {item.description ? <p className="wf-card-desc">{item.description}</p> : null}
                {chips.length > 0 ? (
                    <div className="wf-card-chips">
                        {chips.map(([tone, text]) => <Chip key={text} tone={tone}>{text}</Chip>)}
                    </div>
                ) : null}
                <StepChain types={item.stepTypes ?? item.triggerTypes} manifests={manifests} />
            </div>
            <div className="wf-card-foot">
                <button type="button" className={cx('wf-btn', 'button')} onClick={() => onOpen(item.id)}>
                    {labels.editWorkflow}
                </button>
                {run && onOpenRun ? (
                    <button type="button" className="wf-link" title={labels.lastRun} onClick={() => onOpenRun(run.id)}>
                        {lastRun}
                    </button>
                ) : lastRun}
            </div>
        </li>
    )
}

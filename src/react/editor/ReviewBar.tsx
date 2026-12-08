'use client'

import { useMemo } from 'react'
import type { Workflow, WorkflowVersion } from '../../contract/workflow.ts'
import { diffGraphs } from '../../model/diff.ts'
import { useWorkflows } from '../context.tsx'
import { formatDate } from '../format.ts'
import { Chip, LoadState } from '../ui.tsx'
import { useLoad } from '../useLoad.ts'
import { IssueList } from './IssueList.tsx'

export interface ReviewBarProps {
    workflow: Workflow
    draft: WorkflowVersion
    busy: boolean
    /** Errors in the graph being edited, which block going live. */
    blocked: boolean
    onPromote: () => void
    onDiscard: () => void
}

/** Shown when the agent wrote the waiting draft: what changed, what the validator says, and the two choices. */
export function ReviewBar({ workflow, draft, busy, blocked, onPromote, onDiscard }: ReviewBarProps) {
    const { api, labels, cx } = useWorkflows()
    const diff = useMemo(() => diffGraphs(workflow.live?.graph, draft.graph), [workflow.live, draft.graph])
    const report = useLoad(() => api.validate(draft.graph), [api, draft.id])
    const reportErrors = report.data?.some((i) => i.severity === 'error') ?? false
    const unchanged = diff.added.length + diff.removed.length + diff.changed.length + diff.wires === 0

    return (
        <section className={cx('wf-review', 'plate')} aria-label={labels.reviewTitle(labels.agent)}>
            <div className="wf-review-main">
                <h2 className="wf-review-title">{labels.reviewTitle(labels.agent)}</h2>
                <p className="wf-review-meta">{formatDate(draft.createdAt, labels.locale)}</p>
                {draft.note ? <p className="wf-review-note">{draft.note}</p> : null}
                <p className="wf-review-diff">
                    {!workflow.live ? <Chip tone="accent">{labels.diffNew(draft.graph.nodes.length)}</Chip> : null}
                    {workflow.live && unchanged ? <span className="wf-muted">{labels.diffNothing}</span> : null}
                    {workflow.live && diff.added.length > 0 ? <Chip tone="good">{labels.diffAdded(diff.added.length)}</Chip> : null}
                    {workflow.live && diff.removed.length > 0 ? <Chip tone="bad">{labels.diffRemoved(diff.removed.length)}</Chip> : null}
                    {workflow.live && diff.changed.length > 0 ? <Chip tone="warn">{labels.diffChanged(diff.changed.length)}</Chip> : null}
                    {workflow.live && diff.wires > 0 ? <Chip>{labels.diffWires(diff.wires)}</Chip> : null}
                </p>
                <h3 className="wf-review-sub">{labels.validatorReport}</h3>
                <LoadState loading={report.loading} error={report.error} hasData={report.data !== null} onRetry={report.reload}>
                    <IssueList issues={report.data ?? []} />
                </LoadState>
            </div>
            <div className="wf-review-actions">
                <button
                    type="button"
                    className={cx('wf-btn wf-btn--primary', 'primary')}
                    disabled={busy || blocked || reportErrors}
                    title={blocked || reportErrors ? labels.promoteBlocked : undefined}
                    onClick={onPromote}
                >
                    {labels.promote}
                </button>
                <button type="button" className={cx('wf-btn', 'button')} disabled={busy} onClick={onDiscard}>{labels.discardDraft}</button>
            </div>
        </section>
    )
}

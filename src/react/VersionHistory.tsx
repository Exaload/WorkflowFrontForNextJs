'use client'

import { useState } from 'react'
import type { Tone } from './ui.tsx'
import type { VersionState, WorkflowVersion } from '../contract/workflow.ts'
import { useWorkflows } from './context.tsx'
import { errorText, formatDate } from './format.ts'
import { Chip, LoadState, Notice } from './ui.tsx'
import { useLoad } from './useLoad.ts'

const STATE_TONE: Record<VersionState, Tone> = { draft: 'warn', live: 'good', superseded: 'neutral' }

export interface VersionHistoryProps {
    workflowId: string
    /** Called with the new draft after a restore, so an open editor can reload. */
    onRestored?: (draft: WorkflowVersion) => void
}

export function VersionHistory({ workflowId, onRestored }: VersionHistoryProps) {
    const { api, labels, cx } = useWorkflows()
    const list = useLoad(() => api.listVersions(workflowId), [api, workflowId])
    const [busy, setBusy] = useState<string | null>(null)
    const [message, setMessage] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null)

    async function restore(version: WorkflowVersion) {
        setBusy(version.id)
        setMessage(null)
        try {
            const draft = await api.restoreVersion(workflowId, version.id)
            setMessage({ tone: 'good', text: labels.versionRestored })
            list.reload()
            onRestored?.(draft)
        } catch (err) {
            setMessage({ tone: 'bad', text: errorText(err, labels.errorGeneric) })
        } finally {
            setBusy(null)
        }
    }

    const versions = [...(list.data ?? [])].sort((a, b) => b.number - a.number)
    return (
        <LoadState loading={list.loading} error={list.error} hasData={list.data !== null} onRetry={list.reload}>
            {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
            {versions.length === 0 ? <p className="wf-muted">{labels.versionsEmpty}</p> : (
                <ul className="wf-versions">
                    {versions.map((v) => (
                        <li key={v.id} className={cx('wf-version', 'plate')}>
                            <div className="wf-version-head">
                                <span className="wf-version-name">{labels.versionNumber(v.number)}</span>
                                <Chip tone={STATE_TONE[v.state]}>{labels.versionState[v.state]}</Chip>
                            </div>
                            <p className="wf-version-meta">
                                <span>{labels.versionAuthor[v.author]}</span>
                                <span>{formatDate(v.createdAt, labels.locale)}</span>
                            </p>
                            <p className={v.note ? 'wf-version-note' : 'wf-version-note wf-muted'}>
                                {v.note || labels.versionNoNote}
                            </p>
                            {v.state === 'draft' ? null : (
                                <button
                                    type="button"
                                    className={cx('wf-btn', 'button')}
                                    disabled={busy !== null}
                                    onClick={() => restore(v)}
                                >
                                    {labels.versionRestore}
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </LoadState>
    )
}

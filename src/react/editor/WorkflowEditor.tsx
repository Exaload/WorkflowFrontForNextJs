'use client'

import { useState } from 'react'
import type { WorkflowVersion } from '../../contract/workflow.ts'
import { findNode, manifestFor, renameNode, updateNodeConfig } from '../../model/graphOps.ts'
import { useWorkflows } from '../context.tsx'
import { RunViewer } from '../runs/RunViewer.tsx'
import { BackLink, Collapse, LoadState, Notice, Sheet } from '../ui.tsx'
import { useMediaQuery } from '../useMediaQuery.ts'
import { VersionHistory } from '../VersionHistory.tsx'
import { Canvas } from './Canvas.tsx'
import { IssueList } from './IssueList.tsx'
import { NodeConfigForm } from './NodeConfigForm.tsx'
import { Palette } from './Palette.tsx'
import { ReviewBar } from './ReviewBar.tsx'
import { StepList } from './StepList.tsx'
import { TitleEdit } from './TitleEdit.tsx'
import { useWorkflowEditor } from './useWorkflowEditor.ts'

export interface WorkflowEditorProps {
    workflowId: string
    /** Called with the run id after a dry run; without it the run opens in a panel over the editor. */
    onOpenRun?: (runId: string) => void
    /** Called with the new draft after a version was restored from the history panel. */
    onRestored?: (version: WorkflowVersion) => void
    /** With either, a plain back link "Workflows" shows above the title; `onBack` wins on a plain click. */
    backHref?: string
    onBack?: () => void
}

export function WorkflowEditor({ workflowId, onOpenRun, onRestored, backHref, onBack }: WorkflowEditorProps) {
    const { labels, manifestError, reloadManifests, cx } = useWorkflows()
    const editor = useWorkflowEditor(workflowId)
    const narrow = useMediaQuery('(max-width: 767px)')
    const [selected, setSelected] = useState<string | null>(null)
    const [panel, setPanel] = useState<'versions' | 'run' | null>(null)
    const [runId, setRunId] = useState<string | null>(null)
    const { workflow, manifests, graph, issues, showIssues, busy, notice } = editor
    const selectedNode = selected ? findNode(graph, selected) : undefined

    const ready = workflow !== null && manifests !== null
    const error = editor.loadError ?? manifestError
    const retry = () => (editor.loadError ? editor.reload() : reloadManifests())

    async function dryRun() {
        const id = await editor.dryRun()
        if (!id) return
        if (onOpenRun) return onOpenRun(id)
        setRunId(id)
        setPanel('run')
    }

    if (!workflow || !manifests) {
        return <LoadState loading={!ready && !error} error={error} hasData={ready} onRetry={retry}>{null}</LoadState>
    }

    const toolbar = (
        <div className={cx('wf-toolbar', 'plate')} role="toolbar" aria-label={workflow.name} data-wf-avoid="">
            <BackLink href={backHref} onBack={onBack} />
            <TitleEdit name={workflow.name} onRename={(name) => void editor.rename(name)} />
            {editor.dirty ? <span className="wf-dirty">{labels.unsaved}</span> : null}
            <div className="wf-toolbar-actions">
                <button type="button" className={cx('wf-btn', 'button')} disabled={busy !== null || !editor.dirty} onClick={() => void editor.save()}>
                    {labels.saveDraft}
                </button>
                <button type="button" className={cx('wf-btn', 'button')} disabled={busy !== null} onClick={() => void editor.check()}>
                    {labels.check}
                </button>
                <button type="button" className={cx('wf-btn', 'button')} disabled={busy !== null || graph.nodes.length === 0} onClick={() => void dryRun()}>
                    {labels.dryRun}
                </button>
                <button type="button" className={cx('wf-btn', 'button')} onClick={() => setPanel('versions')}>{labels.versions}</button>
                <button
                    type="button"
                    className={cx('wf-btn wf-btn--primary', 'primary')}
                    disabled={busy !== null || editor.hasErrors || (!editor.dirty && !workflow.hasDraft)}
                    title={editor.hasErrors ? labels.promoteBlocked : undefined}
                    onClick={() => void editor.promote()}
                >
                    {labels.promote}
                </button>
            </div>
        </div>
    )
    const messages = (
        <>
            <div className="wf-notice-slot" aria-live="polite">
                {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}
            </div>
            {workflow.draft && workflow.draftByAgent ? (
                <ReviewBar
                    workflow={workflow}
                    draft={workflow.draft}
                    busy={busy !== null}
                    blocked={editor.hasErrors}
                    onPromote={() => void editor.promote()}
                    onDiscard={() => void editor.discard()}
                />
            ) : null}
            <Collapse open={showIssues && issues.length > 0}>
                <div className="wf-issues-panel">
                    <IssueList issues={issues} onPick={setSelected} />
                </div>
            </Collapse>
        </>
    )

    return (
        <LoadState loading={false} error={error} hasData onRetry={retry}>
            <div className={narrow ? 'wf-editor' : 'wf-editor wf-editor--float'}>
                {narrow ? toolbar : null}
                {narrow ? messages : null}
                {narrow ? (
                    <StepList
                        graph={graph}
                        manifests={manifests}
                        issues={showIssues ? issues : null}
                        allIssues={issues}
                        onEdit={editor.edit}
                        onAdd={(m) => editor.add(m)}
                        onRemove={editor.remove}
                        onNotice={(text) => editor.setNotice({ tone: 'bad', text })}
                    />
                ) : (
                    <>
                        <Canvas
                            graph={graph}
                            manifests={manifests}
                            selectedId={selected}
                            issues={showIssues ? issues : null}
                            onSelect={setSelected}
                            onEdit={editor.edit}
                            onRemove={(id) => {
                                editor.remove(id)
                                setSelected(null)
                            }}
                            onNotice={(text) => editor.setNotice({ tone: 'bad', text })}
                        />
                        {/* Figma-like: the canvas fills the editor, the bars and panels float over it */}
                        <div className="wf-hud">
                            {toolbar}
                            <aside className={cx('wf-side wf-side--palette', 'plate')} data-wf-avoid="">
                                <h2 className="wf-side-title">{labels.paletteTitle}</h2>
                                <div className="wf-side-scroll">
                                    <Palette manifests={manifests} onAdd={(m) => setSelected(editor.add(m))} />
                                </div>
                            </aside>
                            <div className="wf-hud-center">{messages}</div>
                            <aside className={cx('wf-side wf-side--form', 'plate')} data-wf-avoid="" data-empty={selectedNode ? undefined : 'true'}>
                                <div className="wf-side-scroll">
                                    {selectedNode ? (
                                        <NodeConfigForm
                                            key={selectedNode.id}
                                            node={selectedNode}
                                            manifest={manifestFor(selectedNode, manifests)}
                                            graph={graph}
                                            issues={issues}
                                            onPatch={(patch) => editor.edit((g) => updateNodeConfig(g, selectedNode.id, patch))}
                                            onRename={(label) => editor.edit((g) => renameNode(g, selectedNode.id, label))}
                                            onDelete={() => {
                                                editor.remove(selectedNode.id)
                                                setSelected(null)
                                            }}
                                        />
                                    ) : <p className="wf-muted">{labels.selectStepHint}</p>}
                                </div>
                            </aside>
                        </div>
                    </>
                )}
                {panel === 'versions' ? (
                    <Sheet title={labels.versions} onClose={() => setPanel(null)}>
                        <VersionHistory
                            workflowId={workflowId}
                            onRestored={(version) => {
                                void editor.reload()
                                onRestored?.(version)
                            }}
                        />
                    </Sheet>
                ) : null}
                {panel === 'run' && runId ? (
                    <Sheet title={labels.dryRun} onClose={() => setPanel(null)}>
                        <RunViewer runId={runId} />
                    </Sheet>
                ) : null}
            </div>
        </LoadState>
    )
}

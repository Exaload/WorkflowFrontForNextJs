'use client'

import { useState } from 'react'
import type { GraphNode, WorkflowGraph } from '../../contract/graph.ts'
import type { NodeManifest, PortSpec } from '../../contract/manifest.ts'
import type { ValidationIssue } from '../../contract/workflow.ts'
import {
    connect, disconnect, findNode, manifestFor, nodeTitle, referenceWires, renameNode, topologicalOrder,
    updateNodeConfig,
} from '../../model/graphOps.ts'
import { useWorkflows } from '../context.tsx'
import { Sheet } from '../ui.tsx'
import { NodeConfigForm } from './NodeConfigForm.tsx'
import { Palette } from './Palette.tsx'

export interface StepListProps {
    graph: WorkflowGraph
    manifests: NodeManifest[]
    /** Issues to show under each step; null hides them. */
    issues: ValidationIssue[] | null
    allIssues: ValidationIssue[]
    onEdit: (update: (graph: WorkflowGraph) => WorkflowGraph) => void
    /** Adds a node of this type and returns its id. */
    onAdd: (manifest: NodeManifest) => string
    onRemove: (id: string) => void
    onNotice: (text: string) => void
}

interface Source {
    value: string
    label: string
    type: PortSpec['type']
}

const key = (node: string, port: string) => `${node}::${port}`

export function StepList(props: StepListProps) {
    const { graph, manifests, issues, allIssues, onEdit, onAdd, onRemove, onNotice } = props
    const { labels, cx } = useWorkflows()
    const [adding, setAdding] = useState(false)
    const [editing, setEditing] = useState<string | null>(null)
    const order = topologicalOrder(graph, manifests)
    const references = referenceWires(graph, manifests)
    const editNode = editing ? findNode(graph, editing) : undefined

    return (
        <section className="wf-steps">
            <h2 className="wf-steps-title">{labels.stepsTitle}</h2>
            {order.length === 0 ? <p className="wf-muted">{labels.stepsEmpty}</p> : (
                <ol className="wf-step-list">
                    {order.map((id, index) => {
                        const node = findNode(graph, id)
                        if (!node) return null
                        return (
                            <Step
                                key={id}
                                number={index + 1}
                                node={node}
                                earlier={order.slice(0, index)}
                                references={references.filter((r) => r.to === id).map((r) => r.from)}
                                stepIssues={(issues ?? []).filter((i) => i.nodeId === id)}
                                graph={graph}
                                manifests={manifests}
                                onEdit={onEdit}
                                onNotice={onNotice}
                                onOpen={() => setEditing(id)}
                            />
                        )
                    })}
                </ol>
            )}
            <button type="button" className={cx('wf-btn wf-btn--primary wf-steps-add', 'primary')} onClick={() => setAdding(true)}>
                {labels.addStep}
            </button>
            {adding ? (
                <Sheet title={labels.addStep} onClose={() => setAdding(false)}>
                    <Palette
                        manifests={manifests}
                        onAdd={(m) => {
                            setEditing(onAdd(m))
                            setAdding(false)
                        }}
                    />
                </Sheet>
            ) : null}
            {editNode ? (
                <Sheet title={nodeTitle(editNode, manifests)} onClose={() => setEditing(null)}>
                    <NodeConfigForm
                        node={editNode}
                        manifest={manifestFor(editNode, manifests)}
                        graph={graph}
                        issues={allIssues}
                        onPatch={(patch) => onEdit((g) => updateNodeConfig(g, editNode.id, patch))}
                        onRename={(label) => onEdit((g) => renameNode(g, editNode.id, label))}
                        onDelete={() => {
                            onRemove(editNode.id)
                            setEditing(null)
                        }}
                    />
                </Sheet>
            ) : null}
        </section>
    )
}

interface StepProps extends Pick<StepListProps, 'graph' | 'manifests' | 'onEdit' | 'onNotice'> {
    number: number
    node: GraphNode
    earlier: string[]
    /** Ids of the steps whose results this step's settings read. */
    references: string[]
    stepIssues: ValidationIssue[]
    onOpen: () => void
}

function Step({ number, node, earlier, references, stepIssues, graph, manifests, onEdit, onNotice, onOpen }: StepProps) {
    const { labels, cx } = useWorkflows()
    const manifest = manifestFor(node, manifests)

    // Every output of an earlier step is a possible source for this step's inputs.
    const sources: Source[] = []
    for (const id of earlier) {
        const src = findNode(graph, id)
        const m = src && manifestFor(src, manifests)
        if (!src || !m) continue
        for (const port of m.outputs) {
            sources.push({ value: key(id, port.id), label: labels.stepFrom(nodeTitle(src, manifests), port.label), type: port.type })
        }
    }

    function wire(port: PortSpec, value: string, replace: string | null) {
        let next = replace ? disconnect(graph, replace) : graph
        if (value) {
            const [from, fromPort] = value.split('::') as [string, string]
            const result = connect(next, { node: from, port: fromPort }, { node: node.id, port: port.id }, manifests)
            if ('error' in result) return onNotice(labels.connectErrors[result.error])
            next = result.graph
        }
        onEdit(() => next)
    }

    return (
        <li className={cx('wf-step', 'plate')} data-issue={stepIssues.length > 0 ? stepIssues[0]?.severity : undefined}>
            <div className="wf-step-head">
                <div className="wf-step-name">
                    <span className="wf-step-number">{labels.stepNumber(number)}</span>
                    <span className="wf-step-title">{nodeTitle(node, manifests)}</span>
                </div>
                <button type="button" className={cx('wf-btn', 'button')} onClick={onOpen}>{labels.editStep}</button>
            </div>
            {stepIssues.length > 0 ? (
                <ul className="wf-form-issues">
                    {stepIssues.map((i, n) => <li key={`${i.code}-${n}`} className={`wf-issue wf-issue--${i.severity}`}>{i.message}</li>)}
                </ul>
            ) : null}
            {references.length > 0 ? (
                <ul className="wf-step-refs" title={labels.referenceWire}>
                    {references.map((id) => {
                        const src = findNode(graph, id)
                        return <li key={id} className="wf-step-ref">{labels.usesStep(src ? nodeTitle(src, manifests) : id)}</li>
                    })}
                </ul>
            ) : null}
            {(manifest?.inputs ?? []).length === 0 ? <p className="wf-muted">{labels.noInputs}</p> : null}
            {(manifest?.inputs ?? []).map((port) => {
                const wires = graph.edges.filter((e) => e.to.node === node.id && e.to.port === port.id)
                const usable = sources.filter((s) => port.type === 'any' || s.type === 'any' || s.type === port.type)
                const used = new Set(wires.map((e) => key(e.from.node, e.from.port)))
                const label = (value: string) => sources.find((s) => s.value === value)?.label ?? value
                return (
                    <div key={port.id} className="wf-field">
                        <label className="wf-field-label" htmlFor={`${node.id}-${port.id}`}>
                            {labels.receives} : {port.label}
                        </label>
                        {port.many && wires.length > 0 ? (
                            <ul className="wf-chips">
                                {wires.map((e) => (
                                    <li key={e.id}>
                                        <button type="button" className="wf-chip-button" onClick={() => onEdit((g) => disconnect(g, e.id))}>
                                            {labels.removeSource(label(key(e.from.node, e.from.port)))}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : null}
                        <select
                            id={`${node.id}-${port.id}`}
                            className={cx('wf-input wf-select', 'select')}
                            value={port.many ? '' : used.values().next().value ?? ''}
                            onChange={(e) => wire(port, e.target.value, port.many ? null : wires[0]?.id ?? null)}
                        >
                            <option value="">{port.many ? labels.addSource : labels.receivesNothing}</option>
                            {usable.filter((s) => !port.many || !used.has(s.value)).map((s) => (
                                <option key={s.value} value={s.value}>{s.label}</option>
                            ))}
                        </select>
                    </div>
                )
            })}
        </li>
    )
}

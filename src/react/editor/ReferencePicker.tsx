'use client'

import { useState } from 'react'
import type { WorkflowGraph } from '../../contract/graph.ts'
import type { NodeManifest } from '../../contract/manifest.ts'
import { ancestors, findNode, manifestFor, nodeTitle } from '../../model/graphOps.ts'
import { useWorkflows } from '../context.tsx'
import { Collapse } from '../ui.tsx'

export interface ReferenceOption {
    value: string
    label: string
}

/** Values a step may use: the trigger, the run, and every output of the steps feeding it. */
export function referenceOptions(
    graph: WorkflowGraph,
    nodeId: string,
    manifests: NodeManifest[],
    labels: { refTrigger: string; refRunId: string; refRunStarted: string },
): ReferenceOption[] {
    const options: ReferenceOption[] = [{ value: '{{ trigger }}', label: labels.refTrigger }]
    for (const id of ancestors(graph, nodeId)) {
        const node = findNode(graph, id)
        const manifest = node && manifestFor(node, manifests)
        if (!node || !manifest) continue
        for (const port of manifest.outputs) {
            options.push({
                value: `{{ nodes.${id}.${port.id} }}`,
                label: `${nodeTitle(node, manifests)} : ${port.label}`,
            })
        }
    }
    options.push({ value: '{{ run.id }}', label: labels.refRunId })
    options.push({ value: '{{ run.startedAt }}', label: labels.refRunStarted })
    return options
}

export function ReferencePicker({ options, onPick }: { options: ReferenceOption[]; onPick: (value: string) => void }) {
    const { labels } = useWorkflows()
    const [open, setOpen] = useState(false)
    return (
        <div className="wf-refs">
            <p className="wf-help">{labels.refHint}</p>
            <button type="button" className="wf-link" aria-expanded={open} onClick={() => setOpen(!open)}>
                <span className="wf-json-chevron" aria-hidden="true" data-open={open} />
                {labels.insertRef}
            </button>
            <Collapse open={open}>
                <ul className="wf-ref-list">
                    {options.map((o) => (
                        <li key={o.value}>
                            <button type="button" className="wf-ref" onClick={() => onPick(o.value)}>
                                <span className="wf-ref-label">{o.label}</span>
                                <code className="wf-ref-value">{o.value}</code>
                            </button>
                        </li>
                    ))}
                </ul>
            </Collapse>
        </div>
    )
}

'use client'

import { useState } from 'react'
import type { JsonValue } from '../../contract/graph.ts'
import { useWorkflows } from '../context.tsx'
import { Collapse } from '../ui.tsx'

interface TreeProps {
    name?: string
    value: JsonValue
    /** Containers at this depth or deeper start folded. */
    foldFrom: number
    depth: number
}

function Scalar({ value }: { value: string | number | boolean | null }) {
    if (value === null) return <span className="wf-json-null">null</span>
    if (typeof value === 'string') return <span className="wf-json-string">{value}</span>
    return <span className={`wf-json-${typeof value}`}>{String(value)}</span>
}

function Node({ name, value, foldFrom, depth }: TreeProps) {
    const { labels } = useWorkflows()
    const [open, setOpen] = useState(depth < foldFrom)
    const key = name !== undefined ? <span className="wf-json-key">{name}</span> : null

    if (value === null || typeof value !== 'object') {
        return <div className="wf-json-row">{key}<Scalar value={value} /></div>
    }
    const entries: Array<[string, JsonValue]> = Array.isArray(value)
        ? value.map((v, i) => [String(i), v])
        : Object.entries(value)
    return (
        <div className="wf-json-node">
            <button
                type="button"
                className="wf-json-toggle"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
            >
                <span className="wf-json-chevron" aria-hidden="true" data-open={open} />
                {key}
                <span className="wf-json-meta">
                    {entries.length === 0 ? labels.jsonEmpty : labels.jsonItems(entries.length)}
                </span>
            </button>
            <Collapse open={open}>
                <div className="wf-json-children">
                    {entries.map(([k, v]) => <Node key={k} name={k} value={v} foldFrom={foldFrom} depth={depth + 1} />)}
                </div>
            </Collapse>
        </div>
    )
}

/** JSON as a readable tree: keys on the left, typed values on the right, containers fold. */
export function JsonTree({ value, foldFrom = 2 }: { value: JsonValue; foldFrom?: number }) {
    return <div className="wf-json"><Node value={value} foldFrom={foldFrom} depth={0} /></div>
}

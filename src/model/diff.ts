// What an agent draft changes against the live version, for the review bar.

import type { GraphEdge, WorkflowGraph } from '../contract/graph.ts'

export interface GraphDiff {
    added: string[]
    removed: string[]
    changed: string[]
    /** Wires present on one side only. */
    wires: number
}

const edgeKey = (e: GraphEdge) => `${e.from.node}.${e.from.port}>${e.to.node}.${e.to.port}`

/** Positions are layout only: moving a node is not a change. */
export function diffGraphs(live: WorkflowGraph | null | undefined, draft: WorkflowGraph): GraphDiff {
    const before = new Map((live?.nodes ?? []).map((n) => [n.id, n]))
    const after = new Map(draft.nodes.map((n) => [n.id, n]))
    const added = [...after.keys()].filter((id) => !before.has(id))
    const removed = [...before.keys()].filter((id) => !after.has(id))
    const changed = [...after.entries()]
        .filter(([id, n]) => {
            const old = before.get(id)
            return old !== undefined && JSON.stringify([old.type, old.typeVersion, old.label, old.config])
                !== JSON.stringify([n.type, n.typeVersion, n.label, n.config])
        })
        .map(([id]) => id)
    const oldEdges = new Set((live?.edges ?? []).map(edgeKey))
    const newEdges = new Set(draft.edges.map(edgeKey))
    let wires = 0
    for (const k of newEdges) if (!oldEdges.has(k)) wires += 1
    for (const k of oldEdges) if (!newEdges.has(k)) wires += 1
    return { added, removed, changed, wires }
}

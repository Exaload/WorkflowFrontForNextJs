// The workflow document: nodes, their settings and the wires between ports.
// Every backend stores and runs this exact shape; the editor only edits it.

export const GRAPH_FORMAT = 1

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

export interface GraphPosition {
    x: number
    y: number
}

export interface GraphNode {
    /** Unique inside the graph, stable across edits (`n1`, `n2`...). */
    id: string
    /** Node type id from the backend's manifests, e.g. `trigger.schedule`. */
    type: string
    /** Manifest version the node was built with; the backend refuses unknown versions. */
    typeVersion: number
    /** Optional name the person gave this step. */
    label?: string
    /** Values for the manifest's config fields. Strings may hold `{{ ... }}` references. */
    config: Record<string, JsonValue>
    /** Editor layout only; engines ignore it. */
    position?: GraphPosition
}

export interface PortRef {
    node: string
    port: string
}

export interface GraphEdge {
    id: string
    from: PortRef
    to: PortRef
}

export interface WorkflowGraph {
    format: typeof GRAPH_FORMAT
    nodes: GraphNode[]
    edges: GraphEdge[]
}

/**
 * References inside config strings, resolved by the engine at run time:
 * - `{{ trigger.<path> }}`: the payload of the trigger that started the run
 * - `{{ nodes.<nodeId>.<port>.<path> }}`: an output of an earlier step
 * - `{{ run.id }}`, `{{ run.startedAt }}`
 * Paths use dots and numeric indexes (`items.0.title`). No code runs inside braces.
 */
export const REFERENCE_PATTERN = /\{\{\s*([a-zA-Z_][\w]*(?:\.[\w-]+)*)\s*\}\}/g

export function emptyGraph(): WorkflowGraph {
    return { format: GRAPH_FORMAT, nodes: [], edges: [] }
}

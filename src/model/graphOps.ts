// Pure edits on a workflow graph. Nothing here knows about React: every function
// returns a new graph and leaves its input untouched.

import type { CredentialSlot } from '../contract/api.ts'
import type {
    GraphEdge, GraphNode, GraphPosition, JsonValue, PortRef, WorkflowGraph,
} from '../contract/graph.ts'
import { REFERENCE_PATTERN } from '../contract/graph.ts'
import type { NodeManifest, PortSpec } from '../contract/manifest.ts'
import type { ValidationIssue } from '../contract/workflow.ts'

export const LAYOUT_GAP_X = 300
export const LAYOUT_GAP_Y = 160

export type ConnectError = 'type_mismatch' | 'same_node' | 'occupied' | 'cycle' | 'unknown_port'

export type ConnectResult = { graph: WorkflowGraph } | { error: ConnectError }

export type LocalIssueCode =
    | 'unknown_type'
    | 'missing_input'
    | 'missing_config'
    | 'cycle'
    | 'no_trigger'
    | 'many_triggers'
    | 'unknown_credential'

export interface LocalIssueDetail {
    node?: string
    port?: string
    field?: string
}

export type IssueSayer = (code: LocalIssueCode, detail: LocalIssueDetail) => string

/** Manifest of a node: same type and version, else any version of the type. */
export function manifestFor(node: GraphNode, manifests: NodeManifest[]): NodeManifest | undefined {
    return manifests.find((m) => m.type === node.type && m.version === node.typeVersion)
        ?? manifests.find((m) => m.type === node.type)
}

/** The name shown for a node: the person's label, else its type label, else its id. */
export function nodeTitle(node: GraphNode, manifests: NodeManifest[]): string {
    return node.label ?? manifestFor(node, manifests)?.label ?? node.id
}

export function findNode(graph: WorkflowGraph, id: string): GraphNode | undefined {
    return graph.nodes.find((n) => n.id === id)
}

export function defaultConfig(manifest: NodeManifest): Record<string, JsonValue> {
    const config: Record<string, JsonValue> = {}
    for (const field of manifest.config) {
        if (field.default !== undefined) config[field.key] = field.default
        else if (field.kind === 'boolean') config[field.key] = false
        else if (field.kind === 'select' && field.options?.[0]) config[field.key] = field.options[0].value
    }
    return config
}

/** Next `<prefix><n>` after every number in use or retired, so an id is never handed out twice. */
function nextId(prefix: string, used: Iterable<string>, retired?: ReadonlySet<string>): string {
    let max = 0
    const scan = (id: string) => {
        if (!id.startsWith(prefix)) return
        const n = Number(id.slice(prefix.length))
        if (Number.isInteger(n) && n > max) max = n
    }
    for (const id of used) scan(id)
    if (retired) for (const id of retired) scan(id)
    return `${prefix}${max + 1}`
}

/**
 * `retired` lists ids that existed earlier in the editing session (deleted nodes),
 * so a deleted `n3` is not handed out again.
 */
export function addNode(
    graph: WorkflowGraph,
    manifest: NodeManifest,
    position?: GraphPosition,
    retired?: ReadonlySet<string>,
): WorkflowGraph {
    const id = nextId('n', graph.nodes.map((n) => n.id), retired)
    const placed = position ?? freeSlot(graph)
    const node: GraphNode = {
        id,
        type: manifest.type,
        typeVersion: manifest.version,
        config: defaultConfig(manifest),
        position: placed,
    }
    return { ...graph, nodes: [...graph.nodes, node] }
}

function freeSlot(graph: WorkflowGraph): GraphPosition {
    let right: GraphNode | undefined
    for (const n of graph.nodes) if (!right || (n.position?.x ?? 0) >= (right.position?.x ?? 0)) right = n
    if (!right) return { x: 40, y: 40 }
    return { x: (right.position?.x ?? 0) + LAYOUT_GAP_X, y: right.position?.y ?? 40 }
}

export function removeNode(graph: WorkflowGraph, id: string): WorkflowGraph {
    return {
        ...graph,
        nodes: graph.nodes.filter((n) => n.id !== id),
        edges: graph.edges.filter((e) => e.from.node !== id && e.to.node !== id),
    }
}

function patchNode(graph: WorkflowGraph, id: string, patch: (node: GraphNode) => GraphNode): WorkflowGraph {
    return { ...graph, nodes: graph.nodes.map((n) => (n.id === id ? patch(n) : n)) }
}

export function moveNode(graph: WorkflowGraph, id: string, position: GraphPosition): WorkflowGraph {
    return patchNode(graph, id, (n) => ({ ...n, position }))
}

export function updateNodeConfig(
    graph: WorkflowGraph,
    id: string,
    patch: Record<string, JsonValue>,
): WorkflowGraph {
    return patchNode(graph, id, (n) => ({ ...n, config: { ...n.config, ...patch } }))
}

/** A blank label removes the name and the node falls back to its type label. */
export function renameNode(graph: WorkflowGraph, id: string, label: string): WorkflowGraph {
    return patchNode(graph, id, (n) => {
        const { label: _old, ...rest } = n
        const trimmed = label.trim()
        return trimmed ? { ...rest, label: trimmed } : rest
    })
}

export function disconnect(graph: WorkflowGraph, edgeId: string): WorkflowGraph {
    return { ...graph, edges: graph.edges.filter((e) => e.id !== edgeId) }
}

function findPort(ports: PortSpec[], id: string): PortSpec | undefined {
    return ports.find((p) => p.id === id)
}

function reaches(graph: WorkflowGraph, start: string, target: string): boolean {
    const seen = new Set<string>()
    const stack = [start]
    while (stack.length > 0) {
        const id = stack.pop() as string
        if (id === target) return true
        if (seen.has(id)) continue
        seen.add(id)
        for (const e of graph.edges) if (e.from.node === id) stack.push(e.to.node)
    }
    return false
}

export function connect(
    graph: WorkflowGraph,
    from: PortRef,
    to: PortRef,
    manifests: NodeManifest[],
): ConnectResult {
    if (from.node === to.node) return { error: 'same_node' }
    const fromNode = findNode(graph, from.node)
    const toNode = findNode(graph, to.node)
    const fromManifest = fromNode && manifestFor(fromNode, manifests)
    const toManifest = toNode && manifestFor(toNode, manifests)
    const out = fromManifest && findPort(fromManifest.outputs, from.port)
    const input = toManifest && findPort(toManifest.inputs, to.port)
    if (!out || !input) return { error: 'unknown_port' }
    if (out.type !== 'any' && input.type !== 'any' && out.type !== input.type) {
        return { error: 'type_mismatch' }
    }
    const taken = graph.edges.some((e) => e.to.node === to.node && e.to.port === to.port)
    if (taken && !input.many) return { error: 'occupied' }
    if (graph.edges.some((e) => e.from.node === from.node && e.from.port === from.port
        && e.to.node === to.node && e.to.port === to.port)) return { error: 'occupied' }
    if (reaches(graph, to.node, from.node)) return { error: 'cycle' }
    const edge: GraphEdge = { id: nextId('e', graph.edges.map((e) => e.id)), from, to }
    return { graph: { ...graph, edges: [...graph.edges, edge] } }
}

/** A `{{ nodes.<from>... }}` reference in a setting of node `to`: it runs after `from`, wired or not. */
export interface ReferenceWire {
    from: string
    to: string
}

/**
 * Same rule as the backend validator: only settings the manifest marks as `references`
 * count, the source must be a known node other than the reader, each pair once.
 */
export function referenceWires(graph: WorkflowGraph, manifests: NodeManifest[]): ReferenceWire[] {
    const known = new Set(graph.nodes.filter((n) => manifestFor(n, manifests)).map((n) => n.id))
    const wires: ReferenceWire[] = []
    for (const node of graph.nodes) {
        const manifest = manifestFor(node, manifests)
        if (!manifest) continue
        const sources = new Set<string>()
        for (const field of manifest.config) {
            const value = node.config[field.key]
            if (!field.references || typeof value !== 'string') continue
            for (const match of value.matchAll(REFERENCE_PATTERN)) {
                const [head, source] = (match[1] ?? '').split('.')
                if (head === 'nodes' && source && source !== node.id && known.has(source)) sources.add(source)
            }
        }
        for (const from of [...sources].sort()) wires.push({ from, to: node.id })
    }
    return wires
}

/** Port wires and reference wires as plain links between node ids. */
function linksOf(graph: WorkflowGraph, manifests: NodeManifest[]): ReferenceWire[] {
    return [
        ...graph.edges.map((e) => ({ from: e.from.node, to: e.to.node })),
        ...referenceWires(graph, manifests),
    ]
}

/** Node ids of one cycle, or null when the graph is acyclic. References count like wires. */
export function findCycle(graph: WorkflowGraph, manifests: NodeManifest[] = []): string[] | null {
    const links = linksOf(graph, manifests)
    const order = new Set(kahn(graph, links))
    const stuck = graph.nodes.map((n) => n.id).filter((id) => !order.has(id))
    if (stuck.length === 0) return null
    // Every stuck node still has a stuck predecessor: walk back until one repeats.
    const stuckSet = new Set(stuck)
    const pred = (id: string): string => {
        const e = links.find((x) => x.to === id && stuckSet.has(x.from))
        return e ? e.from : id
    }
    const path: string[] = []
    let cur = stuck[0] as string
    while (!path.includes(cur)) {
        path.push(cur)
        cur = pred(cur)
    }
    return path.slice(path.indexOf(cur)).reverse()
}

/** Kahn's algorithm; nodes caught in a cycle are left out. Ties keep the array order. */
function kahn(graph: WorkflowGraph, links: ReferenceWire[]): string[] {
    const indegree = new Map<string, number>(graph.nodes.map((n) => [n.id, 0]))
    for (const e of links) {
        if (indegree.has(e.from) && indegree.has(e.to)) indegree.set(e.to, (indegree.get(e.to) ?? 0) + 1)
    }
    const queue = graph.nodes.map((n) => n.id).filter((id) => indegree.get(id) === 0)
    const order: string[] = []
    while (queue.length > 0) {
        const id = queue.shift() as string
        order.push(id)
        for (const e of links) {
            if (e.from !== id || !indegree.has(e.to)) continue
            const left = (indegree.get(e.to) ?? 1) - 1
            indegree.set(e.to, left)
            if (left === 0) queue.push(e.to)
        }
    }
    return order
}

/**
 * Every node id, producers before consumers; nodes inside a cycle come last in array order.
 * Pass the manifests so references order steps like wires do.
 */
export function topologicalOrder(graph: WorkflowGraph, manifests: NodeManifest[] = []): string[] {
    const order = kahn(graph, linksOf(graph, manifests))
    const placed = new Set(order)
    return [...order, ...graph.nodes.map((n) => n.id).filter((id) => !placed.has(id))]
}

/** Ids of every node that feeds `id`, directly or not, in topological order. */
export function ancestors(graph: WorkflowGraph, id: string): string[] {
    const found = new Set<string>()
    const stack = [id]
    while (stack.length > 0) {
        const cur = stack.pop() as string
        for (const e of graph.edges) {
            if (e.to.node === cur && !found.has(e.from.node)) {
                found.add(e.from.node)
                stack.push(e.from.node)
            }
        }
    }
    found.delete(id)
    return topologicalOrder(graph).filter((n) => found.has(n))
}

/** Layers by depth (longest path from a source), left to right; rows keep the array order. */
export function autoLayout(graph: WorkflowGraph, manifests: NodeManifest[] = []): WorkflowGraph {
    const depth = new Map<string, number>()
    const links = linksOf(graph, manifests)
    for (const id of topologicalOrder(graph, manifests)) {
        let d = 0
        for (const e of links) {
            if (e.to === id && depth.has(e.from)) d = Math.max(d, (depth.get(e.from) ?? 0) + 1)
        }
        depth.set(id, d)
    }
    const rows = new Map<number, number>()
    return {
        ...graph,
        nodes: graph.nodes.map((n) => {
            const d = depth.get(n.id) ?? 0
            const row = rows.get(d) ?? 0
            rows.set(d, row + 1)
            return { ...n, position: { x: 40 + d * LAYOUT_GAP_X, y: 40 + row * LAYOUT_GAP_Y } }
        }),
    }
}

function isEmpty(value: JsonValue | undefined): boolean {
    if (value === undefined || value === null) return true
    if (typeof value === 'string') return value.trim() === ''
    return Array.isArray(value) && value.length === 0
}

const defaultSay: IssueSayer = (code, d) => {
    switch (code) {
        case 'unknown_type': return `Unknown node type or version on ${d.node}`
        case 'missing_input': return `Input ${d.port} of ${d.node} is not wired`
        case 'missing_config': return `Setting ${d.field} of ${d.node} is empty`
        case 'cycle': return 'The steps loop back on themselves'
        case 'no_trigger': return 'The workflow has no trigger'
        case 'many_triggers': return `${d.node} is a second trigger`
        case 'unknown_credential': return `Account of ${d.field} on ${d.node} is no longer connected`
    }
}

/**
 * What backends check at save time, so the editor can flag it before a round trip.
 * `credentials` is the loaded slot list (null while unknown): a stored slot id missing from it is a warning.
 */
export function localIssues(
    graph: WorkflowGraph,
    manifests: NodeManifest[],
    say: IssueSayer = defaultSay,
    credentials: CredentialSlot[] | null = null,
): ValidationIssue[] {
    const issues: ValidationIssue[] = []
    const add = (code: LocalIssueCode, detail: LocalIssueDetail, severity: ValidationIssue['severity'] = 'error') => {
        issues.push({ severity, code, message: say(code, detail), nodeId: detail.node ?? null })
    }
    let triggers = 0
    for (const node of graph.nodes) {
        const manifest = manifestFor(node, manifests)
        if (!manifest || manifest.version !== node.typeVersion) {
            add('unknown_type', { node: node.id })
            continue
        }
        if (manifest.kind === 'trigger') {
            triggers += 1
            if (triggers > 1) add('many_triggers', { node: node.id })
        }
        for (const port of manifest.inputs) {
            const wired = graph.edges.some((e) => e.to.node === node.id && e.to.port === port.id)
            if (port.required && !wired) add('missing_input', { node: node.id, port: port.id })
        }
        for (const field of manifest.config) {
            const fed = field.input !== undefined
                && graph.edges.some((e) => e.to.node === node.id && e.to.port === field.input)
            if (field.required && !fed && isEmpty(node.config[field.key])) {
                add('missing_config', { node: node.id, field: field.key })
            }
            const stored = node.config[field.key]
            if (credentials && field.kind === 'credential' && typeof stored === 'string' && stored !== ''
                && !credentials.some((s) => s.id === stored)) {
                add('unknown_credential', { node: node.id, field: field.key }, 'warning')
            }
        }
    }
    const cycle = findCycle(graph, manifests)
    if (cycle) add('cycle', { node: cycle[0] })
    if (triggers === 0) add('no_trigger', {})
    return issues
}

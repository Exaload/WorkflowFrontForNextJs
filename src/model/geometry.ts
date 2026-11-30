// Canvas geometry shared by the node boxes and the wires, so both agree on where a port sits.

import type { GraphNode, GraphPosition } from '../contract/graph.ts'
import type { NodeManifest } from '../contract/manifest.ts'

export const NODE_WIDTH = 224
export const NODE_HEADER = 44
export const PORT_ROW = 28
const NODE_PAD = 10

export function nodeHeight(manifest: NodeManifest | undefined): number {
    const rows = manifest ? Math.max(manifest.inputs.length, manifest.outputs.length, 1) : 1
    return NODE_HEADER + rows * PORT_ROW + NODE_PAD
}

/** Offset of a port's dot from the node's top-left corner. */
export function portOffset(index: number, side: 'in' | 'out'): GraphPosition {
    return { x: side === 'in' ? 0 : NODE_WIDTH, y: NODE_HEADER + index * PORT_ROW + PORT_ROW / 2 }
}

export function portPoint(
    node: GraphNode,
    manifest: NodeManifest | undefined,
    side: 'in' | 'out',
    portId: string,
): GraphPosition {
    const ports = manifest ? (side === 'in' ? manifest.inputs : manifest.outputs) : []
    const index = Math.max(0, ports.findIndex((p) => p.id === portId))
    const off = portOffset(index, side)
    return { x: (node.position?.x ?? 0) + off.x, y: (node.position?.y ?? 0) + off.y }
}

/** Where a reference wire starts (`out`) or ends (`in`): the middle of the node's header edge. */
export function referencePoint(node: GraphNode, side: 'in' | 'out'): GraphPosition {
    return {
        x: (node.position?.x ?? 0) + (side === 'in' ? 0 : NODE_WIDTH),
        y: (node.position?.y ?? 0) + NODE_HEADER / 2,
    }
}

/** Horizontal cubic curve between two points, as an SVG path. */
export function wirePath(a: GraphPosition, b: GraphPosition): string {
    const dx = Math.max(40, Math.abs(b.x - a.x) / 2)
    return `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`
}

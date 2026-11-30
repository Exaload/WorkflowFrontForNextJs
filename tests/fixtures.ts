import type { NodeManifest } from '../src/contract/manifest.ts'
import type { WorkflowGraph } from '../src/contract/graph.ts'

const base: Pick<NodeManifest, 'version' | 'category' | 'description' | 'capabilities' | 'sideEffect' | 'available'> = {
    version: 1,
    category: 'Test',
    description: '',
    capabilities: [],
    sideEffect: 'pure',
    available: true,
}

export const trigger: NodeManifest = {
    ...base,
    type: 'trigger.manual',
    kind: 'trigger',
    label: 'Manual',
    inputs: [],
    outputs: [{ id: 'payload', label: 'Payload', type: 'json' }],
    config: [],
}

export const text: NodeManifest = {
    ...base,
    type: 'logic.text',
    kind: 'logic',
    label: 'Text',
    inputs: [{ id: 'in', label: 'In', type: 'text', required: true }],
    outputs: [{ id: 'out', label: 'Out', type: 'text' }],
    config: [
        { key: 'template', label: 'Template', kind: 'textarea', required: true, references: true },
        { key: 'flag', label: 'Flag', kind: 'boolean' },
        { key: 'mode', label: 'Mode', kind: 'select', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
        { key: 'count', label: 'Count', kind: 'number', default: 3 },
    ],
}

export const anything: NodeManifest = {
    ...base,
    type: 'logic.any',
    kind: 'logic',
    label: 'Any',
    inputs: [{ id: 'in', label: 'In', type: 'any' }],
    outputs: [{ id: 'out', label: 'Out', type: 'any' }],
    config: [],
}

export const merge: NodeManifest = {
    ...base,
    type: 'logic.merge',
    kind: 'logic',
    label: 'Merge',
    inputs: [{ id: 'items', label: 'Items', type: 'text', many: true }],
    outputs: [{ id: 'out', label: 'Out', type: 'list' }],
    config: [],
}

export const manifests: NodeManifest[] = [trigger, text, anything, merge]

export function graphOf(...nodes: Array<[id: string, manifest: NodeManifest]>): WorkflowGraph {
    return {
        format: 1,
        nodes: nodes.map(([id, m]) => ({ id, type: m.type, typeVersion: m.version, config: {} })),
        edges: [],
    }
}

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { WorkflowGraph } from '../src/contract/graph.ts'
import type { NodeManifest } from '../src/contract/manifest.ts'
import {
    addNode, ancestors, autoLayout, connect, defaultConfig, disconnect, findCycle, localIssues,
    moveNode, referenceWires, removeNode, renameNode, topologicalOrder, updateNodeConfig,
} from '../src/model/graphOps.ts'
import { anything, graphOf, manifests, merge, text, trigger } from './fixtures.ts'

function wired(graph: WorkflowGraph, from: string, fromPort: string, to: string, toPort: string): WorkflowGraph {
    const res = connect(graph, { node: from, port: fromPort }, { node: to, port: toPort }, manifests)
    if ('error' in res) throw new Error(`connect failed: ${res.error}`)
    return res.graph
}

describe('defaultConfig', () => {
    test('uses defaults, false for booleans and the first select option', () => {
        assert.deepEqual(defaultConfig(text), { flag: false, mode: 'a', count: 3 })
    })
})

describe('addNode and removeNode', () => {
    test('ids are n1, n2 and never reuse a retired id', () => {
        let g = addNode(graphOf(), trigger)
        g = addNode(g, text)
        assert.deepEqual(g.nodes.map((n) => n.id), ['n1', 'n2'])
        g = removeNode(g, 'n2')
        assert.equal(addNode(g, text, undefined, new Set(['n2'])).nodes[1]?.id, 'n3')
    })

    test('a new node carries the manifest type, version, default config and position', () => {
        const g = addNode(graphOf(), text, { x: 5, y: 6 })
        assert.deepEqual(g.nodes[0], {
            id: 'n1', type: 'logic.text', typeVersion: 1,
            config: { flag: false, mode: 'a', count: 3 }, position: { x: 5, y: 6 },
        })
    })

    test('the default position sits right of the rightmost node', () => {
        const g = addNode(addNode(graphOf(), trigger, { x: 100, y: 70 }), text)
        assert.deepEqual(g.nodes[1]?.position, { x: 400, y: 70 })
    })

    test('removeNode drops its edges', () => {
        let g = graphOf(['a', trigger], ['b', anything], ['c', anything])
        g = wired(g, 'a', 'payload', 'b', 'in')
        g = wired(g, 'b', 'out', 'c', 'in')
        const out = removeNode(g, 'b')
        assert.deepEqual(out.nodes.map((n) => n.id), ['a', 'c'])
        assert.equal(out.edges.length, 0)
    })
})

describe('node edits', () => {
    test('moveNode, updateNodeConfig and renameNode change one node and leave the input alone', () => {
        const g = graphOf(['a', trigger], ['b', text])
        const moved = moveNode(g, 'b', { x: 1, y: 2 })
        assert.deepEqual(moved.nodes[1]?.position, { x: 1, y: 2 })
        assert.equal(g.nodes[1]?.position, undefined)
        const cfg = updateNodeConfig(g, 'b', { template: 'hi' })
        assert.deepEqual(cfg.nodes[1]?.config, { template: 'hi' })
        assert.deepEqual(cfg.nodes[0]?.config, {})
        const named = renameNode(g, 'a', '  Start ')
        assert.equal(named.nodes[0]?.label, 'Start')
        assert.equal('label' in (renameNode(named, 'a', ' ').nodes[0] ?? {}), false)
    })
})

describe('connect', () => {
    const g = graphOf(['a', trigger], ['b', text], ['c', anything], ['d', merge])

    test('wires a free port with the next edge id', () => {
        const res = connect(g, { node: 'a', port: 'payload' }, { node: 'c', port: 'in' }, manifests)
        assert.ok('graph' in res)
        assert.deepEqual(res.graph.edges, [{
            id: 'e1', from: { node: 'a', port: 'payload' }, to: { node: 'c', port: 'in' },
        }])
    })

    test('same_node', () => {
        const res = connect(g, { node: 'c', port: 'out' }, { node: 'c', port: 'in' }, manifests)
        assert.deepEqual(res, { error: 'same_node' })
    })

    test('unknown_port for a missing node, port or manifest', () => {
        assert.deepEqual(connect(g, { node: 'a', port: 'nope' }, { node: 'c', port: 'in' }, manifests), { error: 'unknown_port' })
        assert.deepEqual(connect(g, { node: 'a', port: 'payload' }, { node: 'zz', port: 'in' }, manifests), { error: 'unknown_port' })
        assert.deepEqual(connect(g, { node: 'a', port: 'payload' }, { node: 'c', port: 'in' }, []), { error: 'unknown_port' })
    })

    test('type_mismatch, except through any', () => {
        assert.deepEqual(
            connect(g, { node: 'a', port: 'payload' }, { node: 'b', port: 'in' }, manifests),
            { error: 'type_mismatch' },
        )
        assert.ok('graph' in connect(g, { node: 'a', port: 'payload' }, { node: 'c', port: 'in' }, manifests))
        assert.ok('graph' in connect(g, { node: 'c', port: 'out' }, { node: 'b', port: 'in' }, manifests))
    })

    test('occupied: one wire per input without many, and no duplicate wire', () => {
        const one = wired(g, 'a', 'payload', 'c', 'in')
        assert.deepEqual(
            connect(one, { node: 'b', port: 'out' }, { node: 'c', port: 'in' }, manifests),
            { error: 'occupied' },
        )
        assert.deepEqual(
            connect(one, { node: 'a', port: 'payload' }, { node: 'c', port: 'in' }, manifests),
            { error: 'occupied' },
        )
    })

    test('outputs fan out', () => {
        const h = graphOf(['a', trigger], ['c', anything], ['e', anything])
        const fan = wired(wired(h, 'a', 'payload', 'c', 'in'), 'a', 'payload', 'e', 'in')
        assert.equal(fan.edges.length, 2)
        assert.deepEqual(fan.edges.map((e) => e.id), ['e1', 'e2'])
    })

    test('a many input takes several wires', () => {
        const h = graphOf(['x', text], ['y', text], ['m', merge])
        const out = wired(wired(h, 'x', 'out', 'm', 'items'), 'y', 'out', 'm', 'items')
        assert.equal(out.edges.length, 2)
    })

    test('cycle is refused', () => {
        const h = graphOf(['p', anything], ['q', anything], ['r', anything])
        const chain = wired(wired(h, 'p', 'out', 'q', 'in'), 'q', 'out', 'r', 'in')
        assert.deepEqual(
            connect(chain, { node: 'r', port: 'out' }, { node: 'p', port: 'in' }, manifests),
            { error: 'cycle' },
        )
    })

    test('disconnect removes one edge', () => {
        const h = wired(graphOf(['a', trigger], ['c', anything]), 'a', 'payload', 'c', 'in')
        assert.equal(disconnect(h, 'e1').edges.length, 0)
    })

    test('edge ids are not reused after a disconnect in the middle', () => {
        const h = graphOf(['a', trigger], ['c', anything], ['e', anything], ['f', anything])
        const two = wired(wired(h, 'a', 'payload', 'c', 'in'), 'a', 'payload', 'e', 'in')
        const third = wired(disconnect(two, 'e1'), 'e', 'out', 'f', 'in')
        assert.deepEqual(third.edges.map((e) => e.id), ['e2', 'e3'])
    })
})

describe('order, cycles and layout', () => {
    const h = graphOf(['c', anything], ['a', trigger], ['b', anything], ['d', anything])
    const dag = wired(wired(wired(h, 'a', 'payload', 'b', 'in'), 'b', 'out', 'c', 'in'), 'a', 'payload', 'd', 'in')

    test('topologicalOrder puts producers first and keeps ties in array order', () => {
        assert.deepEqual(topologicalOrder(dag), ['a', 'b', 'd', 'c'])
    })

    test('ancestors lists feeders, directly or not', () => {
        assert.deepEqual(ancestors(dag, 'c'), ['a', 'b'])
        assert.deepEqual(ancestors(dag, 'a'), [])
    })

    test('findCycle is null on a DAG and lists the loop otherwise', () => {
        assert.equal(findCycle(dag), null)
        const loop: WorkflowGraph = {
            ...graphOf(['x', anything], ['y', anything], ['z', anything]),
            edges: [
                { id: 'e1', from: { node: 'x', port: 'out' }, to: { node: 'y', port: 'in' } },
                { id: 'e2', from: { node: 'y', port: 'out' }, to: { node: 'z', port: 'in' } },
                { id: 'e3', from: { node: 'z', port: 'out' }, to: { node: 'y', port: 'in' } },
            ],
        }
        assert.deepEqual([...(findCycle(loop) ?? [])].sort(), ['y', 'z'])
        assert.deepEqual(topologicalOrder(loop), ['x', 'y', 'z'])
    })

    test('autoLayout puts each node in a column by depth, left to right', () => {
        const out = autoLayout(dag)
        const pos = (id: string) => out.nodes.find((n) => n.id === id)?.position
        assert.equal(pos('a')?.x, 40)
        assert.equal(pos('b')?.x, 340)
        assert.equal(pos('d')?.x, 340)
        assert.equal(pos('c')?.x, 640)
        assert.notEqual(pos('b')?.y, pos('d')?.y)
    })
})

describe('reference wires', () => {
    // Wires: a -> m -> b and a -> k -> c. `b` puts `template` in its setting, so it may read `c` unwired.
    const withRefs = (template: string): WorkflowGraph => {
        let g = graphOf(['a', trigger], ['m', anything], ['b', text], ['k', anything], ['c', anything])
        g = wired(wired(g, 'a', 'payload', 'm', 'in'), 'm', 'out', 'b', 'in')
        g = wired(wired(g, 'a', 'payload', 'k', 'in'), 'k', 'out', 'c', 'in')
        return updateNodeConfig(g, 'b', { template })
    }

    test('lists each referenced known node once, never the reader itself', () => {
        const g = withRefs('{{ nodes.c.out }} {{ nodes.c.out.x }} {{ nodes.b.out }} {{ nodes.zz.out }} {{ trigger.x }}')
        assert.deepEqual(referenceWires(g, manifests), [{ from: 'c', to: 'b' }])
    })

    test('only settings the manifest marks as references count', () => {
        const g = updateNodeConfig(withRefs(''), 'b', { mode: '{{ nodes.c.out }}' })
        assert.deepEqual(referenceWires(g, manifests), [])
    })

    test('a reference orders its node after the source, wired or not', () => {
        const g = withRefs('{{ nodes.c.out }}')
        assert.deepEqual(topologicalOrder(g), ['a', 'm', 'k', 'b', 'c'])
        assert.deepEqual(topologicalOrder(g, manifests), ['a', 'm', 'k', 'c', 'b'])
    })

    test('a reference that closes a loop is a cycle', () => {
        let g = graphOf(['a', trigger], ['m', anything], ['b', text], ['c', anything])
        g = wired(wired(g, 'a', 'payload', 'm', 'in'), 'm', 'out', 'b', 'in')
        g = wired(g, 'b', 'out', 'c', 'in')
        assert.equal(findCycle(g, manifests), null)
        const looped = updateNodeConfig(g, 'b', { template: '{{ nodes.c.out }}' })
        assert.equal(findCycle(looped), null)
        assert.deepEqual([...(findCycle(looped, manifests) ?? [])].sort(), ['b', 'c'])
        assert.ok(localIssues(looped, manifests).some((i) => i.code === 'cycle'))
    })

    test('autoLayout puts the referenced node left of its reader', () => {
        const out = autoLayout(withRefs('{{ nodes.c.out }}'), manifests)
        const x = (id: string) => out.nodes.find((n) => n.id === id)?.position?.x ?? -1
        assert.ok(x('c') < x('b'))
    })
})

describe('localIssues', () => {
    const codes = (g: WorkflowGraph) => localIssues(g, manifests).map((i) => `${i.code}:${i.nodeId ?? ''}`)

    test('a valid graph has no issue', () => {
        let g = graphOf(['a', trigger], ['b', anything])
        g = wired(g, 'a', 'payload', 'b', 'in')
        assert.deepEqual(codes(g), [])
    })

    test('unknown type and unknown version', () => {
        const g = graphOf(['a', trigger])
        const bad: WorkflowGraph = {
            ...g,
            nodes: [
                ...g.nodes,
                { id: 'x', type: 'nope', typeVersion: 1, config: {} },
                { id: 'y', type: 'trigger.manual', typeVersion: 9, config: {} },
            ],
        }
        assert.deepEqual(codes(bad), ['unknown_type:x', 'unknown_type:y'])
    })

    test('missing_input and missing_config', () => {
        const g = graphOf(['a', trigger], ['b', text])
        assert.deepEqual(codes(g), ['missing_input:b', 'missing_config:b'])
        const filled = updateNodeConfig(g, 'b', { template: 'x' })
        assert.deepEqual(codes(filled), ['missing_input:b'])
        assert.deepEqual(codes(updateNodeConfig(g, 'b', { template: '   ' })), ['missing_input:b', 'missing_config:b'])
    })

    test('a wired input stands for the empty field it fills', () => {
        const fedText: NodeManifest = {
            ...text,
            config: text.config.map((f) => (f.key === 'template' ? { ...f, input: 'in' } : f)),
        }
        const g: WorkflowGraph = {
            ...graphOf(['a', trigger], ['b', fedText]),
            edges: [{ id: 'e1', from: { node: 'a', port: 'payload' }, to: { node: 'b', port: 'in' } }],
        }
        assert.deepEqual(localIssues(g, [trigger, fedText]).map((i) => i.code), [])
        assert.deepEqual(localIssues({ ...g, edges: [] }, [trigger, fedText]).map((i) => i.code), ['missing_input', 'missing_config'])
    })

    test('cycle', () => {
        const g: WorkflowGraph = {
            ...graphOf(['a', trigger], ['x', anything], ['y', anything]),
            edges: [
                { id: 'e1', from: { node: 'x', port: 'out' }, to: { node: 'y', port: 'in' } },
                { id: 'e2', from: { node: 'y', port: 'out' }, to: { node: 'x', port: 'in' } },
            ],
        }
        assert.ok(codes(g).some((c) => c.startsWith('cycle:')))
    })

    test('no_trigger and many_triggers', () => {
        assert.deepEqual(codes(graphOf(['b', anything])), ['no_trigger:'])
        assert.deepEqual(codes(graphOf()), ['no_trigger:'])
        assert.deepEqual(codes(graphOf(['a', trigger], ['b', trigger])), ['many_triggers:b'])
    })

    test('messages come from the sayer when given', () => {
        const [issue] = localIssues(graphOf(), manifests, (code) => `fr:${code}`)
        assert.equal(issue?.message, 'fr:no_trigger')
        assert.equal(issue?.severity, 'error')
    })
})

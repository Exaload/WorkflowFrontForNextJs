'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import type { GraphPosition, PortRef, WorkflowGraph } from '../../contract/graph.ts'
import type { NodeManifest } from '../../contract/manifest.ts'
import type { ValidationIssue } from '../../contract/workflow.ts'
import {
    NODE_HEADER, NODE_WIDTH, PORT_ROW, nodeHeight, portPoint, referencePoint, wirePath,
} from '../../model/geometry.ts'
import {
    autoLayout, connect, disconnect, findNode, manifestFor, moveNode, nodeTitle, referenceWires,
} from '../../model/graphOps.ts'
import { useWorkflows } from '../context.tsx'
import { NodeIcon } from './Palette.tsx'

interface View {
    x: number
    y: number
    k: number
}

type Drag =
    | { kind: 'pan'; sx: number; sy: number; vx: number; vy: number }
    | { kind: 'node'; id: string; dx: number; dy: number }
    | { kind: 'wire'; from: PortRef }
    | { kind: 'wireClick'; id: string }
    | { kind: 'pinch' }

const MIN_ZOOM = 0.3
const MAX_ZOOM = 2
const GRID = 24

export interface CanvasProps {
    graph: WorkflowGraph
    manifests: NodeManifest[]
    selectedId: string | null
    /** Issues to flag on nodes; null hides every flag. */
    issues: ValidationIssue[] | null
    onSelect: (id: string | null) => void
    onEdit: (update: (graph: WorkflowGraph) => WorkflowGraph) => void
    onRemove: (id: string) => void
    onNotice: (text: string) => void
}

const clampZoom = (k: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k))

export function Canvas({ graph, manifests, selectedId, issues, onSelect, onEdit, onRemove, onNotice }: CanvasProps) {
    const { labels, cx } = useWorkflows()
    const box = useRef<HTMLDivElement>(null)
    const [view, setView] = useState<View>({ x: 40, y: 40, k: 1 })
    const viewRef = useRef(view)
    viewRef.current = view
    const [wiring, setWiring] = useState<{ from: PortRef; to: GraphPosition } | null>(null)
    const drag = useRef<Drag | null>(null)
    const pointers = useRef(new Map<number, GraphPosition>())
    const pinch = useRef<{ dist: number; mid: GraphPosition } | null>(null)

    const toWorld = useCallback((cx: number, cy: number): GraphPosition => {
        const r = box.current?.getBoundingClientRect()
        const v = viewRef.current
        return { x: (cx - (r?.left ?? 0) - v.x) / v.k, y: (cy - (r?.top ?? 0) - v.y) / v.k }
    }, [])

    const zoomAt = useCallback((cx: number, cy: number, factor: number) => {
        const r = box.current?.getBoundingClientRect()
        const px = cx - (r?.left ?? 0)
        const py = cy - (r?.top ?? 0)
        setView((v) => {
            const k = clampZoom(v.k * factor)
            const ratio = k / v.k
            return { k, x: px - (px - v.x) * ratio, y: py - (py - v.y) * ratio }
        })
    }, [])

    const fit = useCallback((target: WorkflowGraph) => {
        const r = box.current?.getBoundingClientRect()
        if (!r || target.nodes.length === 0) return setView({ x: 40, y: 40, k: 1 })
        let minX = Infinity
        let minY = Infinity
        let maxX = -Infinity
        let maxY = -Infinity
        for (const n of target.nodes) {
            const x = n.position?.x ?? 0
            const y = n.position?.y ?? 0
            minX = Math.min(minX, x)
            minY = Math.min(minY, y)
            maxX = Math.max(maxX, x + NODE_WIDTH)
            maxY = Math.max(maxY, y + nodeHeight(manifestFor(n, manifests)))
        }
        const pad = 48
        // floating panels ([data-wf-avoid]) cover the canvas edges: fit the steps in the space left between them
        const inset = { left: 0, right: 0, top: 0, bottom: 0 }
        const panels = box.current?.closest('.wf-editor')?.querySelectorAll<HTMLElement>('[data-wf-avoid]') ?? []
        for (const panel of panels) {
            const p = panel.getBoundingClientRect()
            if (p.width === 0 || p.height === 0) continue
            // a wide bar or a short panel (an empty form) only takes a band at the top
            if (p.width > r.width / 2 || p.height < r.height / 2) inset.top = Math.max(inset.top, p.bottom - r.top)
            else if (p.left + p.width / 2 < r.left + r.width / 2) inset.left = Math.max(inset.left, p.right - r.left)
            else inset.right = Math.max(inset.right, r.right - p.left)
        }
        const w = Math.max(r.width - inset.left - inset.right, 120)
        const h = Math.max(r.height - inset.top - inset.bottom, 120)
        const k = clampZoom(Math.min(1, (w - pad * 2) / (maxX - minX), (h - pad * 2) / (maxY - minY)))
        setView({
            k,
            x: inset.left + (w - (maxX - minX) * k) / 2 - minX * k,
            y: inset.top + (h - (maxY - minY) * k) / 2 - minY * k,
        })
    }, [manifests])

    useEffect(() => { fit(graph) }, []) // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        const el = box.current
        if (!el) return
        const onWheel = (e: WheelEvent) => {
            e.preventDefault()
            zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)))
        }
        el.addEventListener('wheel', onWheel, { passive: false })
        return () => el.removeEventListener('wheel', onWheel)
    }, [zoomAt])

    function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
        if (e.pointerType === 'mouse' && e.button !== 0) return
        const target = e.target as Element
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (pointers.current.size === 2) {
            const [a, b] = [...pointers.current.values()] as [GraphPosition, GraphPosition]
            pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
            drag.current = { kind: 'pinch' }
            return
        }
        const port = target.closest<HTMLElement>('[data-wf-port]')
        if (port) {
            if (port.dataset.wfSide !== 'out') return
            const from = { node: port.dataset.wfOwner ?? '', port: port.dataset.wfPort ?? '' }
            drag.current = { kind: 'wire', from }
            setWiring({ from, to: toWorld(e.clientX, e.clientY) })
            onSelect(from.node)
            box.current?.setPointerCapture(e.pointerId)
            return
        }
        const nodeEl = target.closest<HTMLElement>('[data-wf-node]')
        if (nodeEl) {
            const id = nodeEl.dataset.wfNode ?? ''
            const node = findNode(graph, id)
            const at = toWorld(e.clientX, e.clientY)
            drag.current = { kind: 'node', id, dx: at.x - (node?.position?.x ?? 0), dy: at.y - (node?.position?.y ?? 0) }
            onSelect(id)
            box.current?.setPointerCapture(e.pointerId)
            return
        }
        const wire = target.closest<HTMLElement>('[data-wf-wire]')
        if (wire) {
            drag.current = { kind: 'wireClick', id: wire.dataset.wfWire ?? '' }
            return
        }
        drag.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: viewRef.current.x, vy: viewRef.current.y }
        onSelect(null)
        // a pointer focus is not a keyboard focus: without this Chrome rings the whole canvas
        // `focusVisible` is newer than the DOM typings
        const options: FocusOptions & { focusVisible?: boolean } = { preventScroll: true, focusVisible: false }
        box.current?.focus(options)
        box.current?.setPointerCapture(e.pointerId)
    }

    function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
        if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        const d = drag.current
        if (!d) return
        if (d.kind === 'pinch') {
            const pts = [...pointers.current.values()]
            const [a, b] = pts
            if (!a || !b || !pinch.current) return
            const dist = Math.hypot(a.x - b.x, a.y - b.y)
            const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
            zoomAt(mid.x, mid.y, dist / pinch.current.dist)
            const dx = mid.x - pinch.current.mid.x
            const dy = mid.y - pinch.current.mid.y
            setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }))
            pinch.current = { dist, mid }
        } else if (d.kind === 'pan') {
            setView((v) => ({ ...v, x: d.vx + e.clientX - d.sx, y: d.vy + e.clientY - d.sy }))
        } else if (d.kind === 'node') {
            const at = toWorld(e.clientX, e.clientY)
            const next = { x: Math.round(at.x - d.dx), y: Math.round(at.y - d.dy) }
            onEdit((g) => moveNode(g, d.id, next))
        } else if (d.kind === 'wire') {
            setWiring({ from: d.from, to: toWorld(e.clientX, e.clientY) })
        }
    }

    function onPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
        pointers.current.delete(e.pointerId)
        const d = drag.current
        if (d?.kind === 'pinch') {
            if (pointers.current.size < 2) drag.current = null
            return
        }
        drag.current = null
        setWiring(null)
        if (d?.kind === 'wire' && e.type === 'pointerup') {
            const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-wf-port]')
            if (hit && hit.dataset.wfSide === 'in') {
                const to = { node: hit.dataset.wfOwner ?? '', port: hit.dataset.wfPort ?? '' }
                const result = connect(graph, d.from, to, manifests)
                if ('error' in result) onNotice(labels.connectErrors[result.error])
                else onEdit(() => result.graph)
            }
        } else if (d?.kind === 'wireClick' && e.type === 'pointerup') {
            const hit = (e.target as Element).closest<HTMLElement>('[data-wf-wire]')
            if (hit?.dataset.wfWire === d.id) onEdit((g) => disconnect(g, d.id))
        }
    }

    function onKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
        if (e.key === 'Escape') return onSelect(null)
        const id = selectedId
        if (!id) return
        if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault()
            return onRemove(id)
        }
        const step = e.shiftKey ? 50 : 10
        const move: Record<string, GraphPosition> = {
            ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 },
            ArrowUp: { x: 0, y: -step }, ArrowDown: { x: 0, y: step },
        }
        const delta = move[e.key]
        const node = findNode(graph, id)
        if (!delta || !node) return
        e.preventDefault()
        onEdit((g) => moveNode(g, id, { x: (node.position?.x ?? 0) + delta.x, y: (node.position?.y ?? 0) + delta.y }))
    }

    const centre = () => {
        const r = box.current?.getBoundingClientRect()
        return { x: (r?.left ?? 0) + (r?.width ?? 0) / 2, y: (r?.top ?? 0) + (r?.height ?? 0) / 2 }
    }
    const byNode = new Map<string, ValidationIssue[]>()
    for (const i of issues ?? []) {
        if (i.nodeId) byNode.set(i.nodeId, [...(byNode.get(i.nodeId) ?? []), i])
    }
    const cell = GRID * view.k
    const references = referenceWires(graph, manifests)

    return (
        <div
            ref={box}
            className="wf-canvas"
            tabIndex={0}
            role="application"
            aria-label={labels.paletteTitle}
            style={{ backgroundPosition: `${view.x}px ${view.y}px`, backgroundSize: `${cell}px ${cell}px` }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
        >
            <div className="wf-world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
                <svg className="wf-wires" aria-hidden="true">
                    {graph.edges.map((edge) => {
                        const a = findNode(graph, edge.from.node)
                        const b = findNode(graph, edge.to.node)
                        if (!a || !b) return null
                        const d = wirePath(
                            portPoint(a, manifestFor(a, manifests), 'out', edge.from.port),
                            portPoint(b, manifestFor(b, manifests), 'in', edge.to.port),
                        )
                        return (
                            <g key={edge.id} className="wf-wire-group" data-wf-wire={edge.id}>
                                <title>{labels.removeWire}</title>
                                <path className="wf-wire-hit" d={d} />
                                <path className="wf-wire-halo" d={d} />
                                <path className="wf-wire" d={d} />
                            </g>
                        )
                    })}
                    {references.map((ref) => {
                        const a = findNode(graph, ref.from)
                        const b = findNode(graph, ref.to)
                        if (!a || !b) return null
                        const d = wirePath(referencePoint(a, 'out'), referencePoint(b, 'in'))
                        return (
                            <g key={`${ref.from}>${ref.to}`} className="wf-wire-group wf-wire-group--ref">
                                <title>{labels.referenceWire}</title>
                                <path className="wf-wire-hit wf-wire-hit--ref" d={d} />
                                <path className="wf-wire-halo wf-wire-halo--ref" d={d} />
                                <path className="wf-wire wf-wire--ref" d={d} />
                            </g>
                        )
                    })}
                    {wiring ? (() => {
                        const from = findNode(graph, wiring.from.node)
                        if (!from) return null
                        const start = portPoint(from, manifestFor(from, manifests), 'out', wiring.from.port)
                        const d = wirePath(start, wiring.to)
                        return (
                            <>
                                <path className="wf-wire-halo wf-wire-halo--live" d={d} />
                                <path className="wf-wire wf-wire--live" d={d} />
                            </>
                        )
                    })() : null}
                </svg>
                {graph.nodes.map((node) => {
                    const manifest = manifestFor(node, manifests)
                    const found = byNode.get(node.id) ?? []
                    const bad = found.some((i) => i.severity === 'error')
                    const wireFrom = wiring?.from
                    return (
                        <div
                            key={node.id}
                            className={cx('wf-node', 'plate')}
                            data-wf-node={node.id}
                            data-selected={node.id === selectedId}
                            data-issue={found.length === 0 ? undefined : bad ? 'error' : 'warning'}
                            data-unknown={manifest ? undefined : true}
                            tabIndex={0}
                            role="group"
                            aria-label={nodeTitle(node, manifests)}
                            title={found.map((i) => i.message).join('\n') || undefined}
                            style={{
                                width: NODE_WIDTH,
                                height: nodeHeight(manifest),
                                transform: `translate(${node.position?.x ?? 0}px, ${node.position?.y ?? 0}px)`,
                            }}
                            onFocus={() => onSelect(node.id)}
                        >
                            <div className="wf-node-head" style={{ height: NODE_HEADER }}>
                                <NodeIcon icon={manifest?.icon} />
                                <span className="wf-node-title">{manifest ? nodeTitle(node, manifests) : labels.unknownNode}</span>
                                {found.length > 0 ? <span className="wf-node-badge">{labels.nodeIssues(found.length)}</span> : null}
                            </div>
                            {(manifest?.inputs ?? []).map((p, i) => {
                                let state: string | undefined
                                if (wireFrom && wireFrom.node !== node.id) {
                                    state = 'graph' in connect(graph, wireFrom, { node: node.id, port: p.id }, manifests) ? 'ok' : 'no'
                                }
                                return (
                                    <div key={p.id} className="wf-port-row wf-port-row--in" style={{ top: NODE_HEADER + i * PORT_ROW, height: PORT_ROW }}>
                                        <span
                                            className="wf-port"
                                            data-wf-port={p.id}
                                            data-wf-owner={node.id}
                                            data-wf-side="in"
                                            data-state={state}
                                        />
                                        <span className="wf-port-label">{p.label}</span>
                                    </div>
                                )
                            })}
                            {(manifest?.outputs ?? []).map((p, i) => (
                                <div key={p.id} className="wf-port-row wf-port-row--out" style={{ top: NODE_HEADER + i * PORT_ROW, height: PORT_ROW }}>
                                    <span className="wf-port-label">{p.label}</span>
                                    <span className="wf-port" data-wf-port={p.id} data-wf-owner={node.id} data-wf-side="out" />
                                </div>
                            ))}
                        </div>
                    )
                })}
            </div>
            {graph.nodes.length === 0 ? <p className="wf-canvas-empty">{labels.canvasEmpty}</p> : null}
            <div className="wf-canvas-tools">
                <button type="button" className={cx('wf-btn wf-btn--icon', 'button')} aria-label={labels.zoomIn} title={labels.zoomIn} onClick={() => zoomAt(centre().x, centre().y, 1.2)}>+</button>
                <button type="button" className={cx('wf-btn wf-btn--icon', 'button')} aria-label={labels.zoomOut} title={labels.zoomOut} onClick={() => zoomAt(centre().x, centre().y, 1 / 1.2)}>-</button>
                <button type="button" className={cx('wf-btn', 'button')} onClick={() => fit(graph)}>{labels.fitView}</button>
                <button
                    type="button"
                    className={cx('wf-btn', 'button')}
                    onClick={() => {
                        const next = autoLayout(graph, manifests)
                        onEdit(() => next)
                        fit(next)
                    }}
                >
                    {labels.autoLayout}
                </button>
            </div>
        </div>
    )
}

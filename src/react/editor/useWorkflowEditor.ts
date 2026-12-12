'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { emptyGraph } from '../../contract/graph.ts'
import type { GraphPosition, WorkflowGraph } from '../../contract/graph.ts'
import type { NodeManifest } from '../../contract/manifest.ts'
import type { ValidationIssue, Workflow } from '../../contract/workflow.ts'
import { addNode, autoLayout, localIssues, removeNode } from '../../model/graphOps.ts'
import { useWorkflows } from '../context.tsx'
import { errorText } from '../format.ts'

export interface EditorNotice {
    tone: 'good' | 'bad'
    text: string
}

export type EditorBusy = 'save' | 'check' | 'dry' | 'promote' | 'discard' | null

function startGraph(workflow: Workflow): WorkflowGraph {
    const graph = (workflow.draft ?? workflow.live)?.graph ?? emptyGraph()
    return graph.nodes.some((n) => !n.position) ? autoLayout(graph) : graph
}

/** Everything the editor screen holds: the workflow, the working graph and the actions on both. */
export function useWorkflowEditor(workflowId: string) {
    const { api, labels, manifests, credentials } = useWorkflows()
    const [workflow, setWorkflow] = useState<Workflow | null>(null)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [graph, setGraph] = useState<WorkflowGraph>(emptyGraph())
    const [dirty, setDirty] = useState(false)
    const [server, setServer] = useState<ValidationIssue[] | null>(null)
    const [showIssues, setShowIssues] = useState(false)
    const [notice, setNotice] = useState<EditorNotice | null>(null)
    const [busy, setBusy] = useState<EditorBusy>(null)
    const graphRef = useRef(graph)
    const retired = useRef(new Set<string>())

    const apply = useCallback((next: WorkflowGraph) => {
        graphRef.current = next
        setGraph(next)
    }, [])

    const load = useCallback(async () => {
        setLoadError(null)
        try {
            const loaded = await api.getWorkflow(workflowId)
            setWorkflow(loaded)
            apply(startGraph(loaded))
            setDirty(false)
            setServer(null)
            retired.current = new Set()
        } catch (err) {
            setLoadError(errorText(err, labels.errorGeneric))
        }
    }, [api, workflowId, apply, labels.errorGeneric])

    useEffect(() => { void load() }, [load])

    useEffect(() => {
        if (!notice) return
        const timer = window.setTimeout(() => setNotice(null), 4500)
        return () => window.clearTimeout(timer)
    }, [notice])

    const edit = useCallback((update: (g: WorkflowGraph) => WorkflowGraph) => {
        apply(update(graphRef.current))
        setDirty(true)
        setServer(null)
    }, [apply])

    const add = useCallback((manifest: NodeManifest, position?: GraphPosition): string => {
        const next = addNode(graphRef.current, manifest, position, retired.current)
        edit(() => next)
        return next.nodes[next.nodes.length - 1]?.id ?? ''
    }, [edit])

    const remove = useCallback((id: string) => {
        retired.current.add(id)
        edit((g) => removeNode(g, id))
    }, [edit])

    const issues = useMemo<ValidationIssue[]>(() => {
        const local = manifests ? localIssues(graph, manifests, labels.issueMessage, credentials) : []
        const seen = new Set(local.map((i) => `${i.code}:${i.nodeId ?? ''}`))
        const remote = (server ?? []).filter((i) => !seen.has(`${i.code}:${i.nodeId ?? ''}`))
        return [...local, ...remote]
    }, [graph, manifests, server, labels, credentials])
    const hasErrors = issues.some((i) => i.severity === 'error')

    const fail = useCallback((err: unknown) => {
        setNotice({ tone: 'bad', text: errorText(err, labels.errorGeneric) })
    }, [labels.errorGeneric])

    const save = useCallback(async (quiet = false): Promise<boolean> => {
        setBusy('save')
        try {
            const draft = await api.saveDraft(workflowId, { graph: graphRef.current })
            setWorkflow((w) => (w ? { ...w, draft, hasDraft: true, draftByAgent: draft.author === 'agent' } : w))
            setDirty(false)
            if (!quiet) setNotice({ tone: 'good', text: labels.saved })
            return true
        } catch (err) {
            fail(err)
            return false
        } finally {
            setBusy(null)
        }
    }, [api, workflowId, labels.saved, fail])

    const check = useCallback(async () => {
        setBusy('check')
        try {
            const found = await api.validate(graphRef.current)
            setServer(found)
            setShowIssues(true)
            const problems = found.length > 0 || (manifests ? localIssues(graphRef.current, manifests).length > 0 : false)
            if (!problems) setNotice({ tone: 'good', text: labels.checkOk })
        } catch (err) {
            fail(err)
        } finally {
            setBusy(null)
        }
    }, [api, manifests, labels.checkOk, fail])

    const dryRun = useCallback(async (): Promise<string | null> => {
        if ((dirty || !workflow?.draft) && !(await save(true))) return null
        setBusy('dry')
        try {
            return (await api.dryRun(workflowId)).id
        } catch (err) {
            fail(err)
            return null
        } finally {
            setBusy(null)
        }
    }, [api, workflowId, dirty, workflow?.draft, save, fail])

    const promote = useCallback(async () => {
        setShowIssues(true)
        if (hasErrors) {
            setNotice({ tone: 'bad', text: labels.promoteBlocked })
            return
        }
        if (dirty && !(await save(true))) return
        setBusy('promote')
        try {
            const live = await api.promoteDraft(workflowId)
            setWorkflow(live)
            setDirty(false)
            setNotice({ tone: 'good', text: labels.promoted })
        } catch (err) {
            fail(err)
            void check()
        } finally {
            setBusy(null)
        }
    }, [api, workflowId, hasErrors, dirty, save, check, labels.promoteBlocked, labels.promoted, fail])

    const discard = useCallback(async () => {
        setBusy('discard')
        try {
            await api.discardDraft(workflowId)
            await load()
            setNotice({ tone: 'good', text: labels.discarded })
        } catch (err) {
            fail(err)
        } finally {
            setBusy(null)
        }
    }, [api, workflowId, load, labels.discarded, fail])

    /** Renames the workflow itself; the name lives outside the graph, so no draft is written. */
    const rename = useCallback(async (name: string) => {
        const next = name.trim()
        if (!next || next === workflow?.name) return
        const previous = workflow?.name
        setWorkflow((w) => (w ? { ...w, name: next } : w))
        try {
            await api.updateWorkflow(workflowId, { name: next })
        } catch (err) {
            setWorkflow((w) => (w && previous !== undefined ? { ...w, name: previous } : w))
            fail(err)
        }
    }, [api, workflowId, workflow?.name, fail])

    return {
        workflow, graph, dirty, loadError, issues, hasErrors, showIssues, notice, busy, manifests,
        edit, add, remove, save, check, dryRun, promote, discard, rename, reload: load, setNotice,
    }
}

export type WorkflowEditorState = ReturnType<typeof useWorkflowEditor>

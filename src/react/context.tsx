'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { CredentialSlot, ModelOption, WorkflowApi } from '../contract/api.ts'
import type { NodeManifest } from '../contract/manifest.ts'
import { frLabels } from '../labels.ts'
import type { WorkflowLabels } from '../labels.ts'
import { errorText } from './format.ts'

interface WorkflowsContextValue {
    api: WorkflowApi
    labels: WorkflowLabels
    /** Null until the node types are loaded. */
    manifests: NodeManifest[] | null
    manifestError: string | null
    reloadManifests: () => void
    /** Null until loaded, and after a failed load (pickers then stay quiet). */
    credentials: CredentialSlot[] | null
    /** Empty until loaded or when the host offers none: `model` fields fall back to free text. */
    models: ModelOption[]
    /** Host page where the person connects accounts, used when a slot gives no link of its own. */
    manageAccountsHref?: string
    /** `cx('wf-card', 'plate')` gives `'wf-card'` plus the host's plate classes, if any. */
    cx: (base: string, slot: ClassSlot) => string
}

/** Host design-system classes added next to the library's own: a button, the main action, a destructive
 * action, the plates (list rows, panels, nodes, steps, sheets) and the fields. The library CSS still sets layout. */
export interface WorkflowClasses {
    button?: string
    primary?: string
    danger?: string
    plate?: string
    /** Text fields and textareas. */
    input?: string
    /** Native selects and the account / model pickers' trigger. */
    select?: string
}

export type ClassSlot = keyof WorkflowClasses

const WorkflowsContext = createContext<WorkflowsContextValue | null>(null)

export interface WorkflowsProviderProps {
    api: WorkflowApi
    labels?: WorkflowLabels
    manageAccountsHref?: string
    classes?: WorkflowClasses
    children: ReactNode
}

export function WorkflowsProvider({ api, labels = frLabels, manageAccountsHref, classes, children }: WorkflowsProviderProps) {
    const [manifests, setManifests] = useState<NodeManifest[] | null>(null)
    const [manifestError, setManifestError] = useState<string | null>(null)
    const [attempt, setAttempt] = useState(0)
    const [credentials, setCredentials] = useState<CredentialSlot[] | null>(null)
    const [models, setModels] = useState<ModelOption[]>([])

    useEffect(() => {
        let alive = true
        setManifestError(null)
        api.listNodeTypes().then(
            (list) => { if (alive) setManifests(list) },
            (err: unknown) => { if (alive) setManifestError(errorText(err, labels.errorGeneric)) },
        )
        return () => { alive = false }
    }, [api, labels.errorGeneric, attempt])

    useEffect(() => {
        let alive = true
        api.listModels().then(
            (list) => { if (alive) setModels(list) },
            () => { /* free text stays available */ },
        )
        return () => { alive = false }
    }, [api])

    // Accounts load once, then again whenever the window regains focus (the person may have
    // connected one in another tab). A failed refresh keeps the last list.
    useEffect(() => {
        let alive = true
        const refresh = () => {
            api.listCredentials().then(
                (list) => { if (alive) setCredentials(list) },
                () => { /* keep the last list */ },
            )
        }
        refresh()
        window.addEventListener('focus', refresh)
        return () => {
            alive = false
            window.removeEventListener('focus', refresh)
        }
    }, [api])

    const reloadManifests = useCallback(() => setAttempt((n) => n + 1), [])
    const button = classes?.button
    const primary = classes?.primary
    const danger = classes?.danger
    const plate = classes?.plate
    const input = classes?.input
    const select = classes?.select
    const cx = useCallback((base: string, slot: ClassSlot) => {
        const extra = { button, primary, danger, plate, input, select }[slot]
        return extra ? `${base} ${extra}` : base
    }, [button, primary, danger, plate, input, select])
    const value = useMemo(
        () => ({ api, labels, manifests, manifestError, reloadManifests, credentials, models, manageAccountsHref, cx }),
        [api, labels, manifests, manifestError, reloadManifests, credentials, models, manageAccountsHref, cx],
    )
    return (
        <WorkflowsContext.Provider value={value}>
            <div className="wf-root">{children}</div>
        </WorkflowsContext.Provider>
    )
}

export function useWorkflows(): WorkflowsContextValue {
    const value = useContext(WorkflowsContext)
    if (!value) throw new Error('Workflow components must sit inside <WorkflowsProvider>')
    return value
}

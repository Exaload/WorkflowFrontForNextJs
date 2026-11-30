'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { WorkflowApi } from '../contract/api.ts'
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
}

const WorkflowsContext = createContext<WorkflowsContextValue | null>(null)

export interface WorkflowsProviderProps {
    api: WorkflowApi
    labels?: WorkflowLabels
    children: ReactNode
}

export function WorkflowsProvider({ api, labels = frLabels, children }: WorkflowsProviderProps) {
    const [manifests, setManifests] = useState<NodeManifest[] | null>(null)
    const [manifestError, setManifestError] = useState<string | null>(null)
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
        let alive = true
        setManifestError(null)
        api.listNodeTypes().then(
            (list) => { if (alive) setManifests(list) },
            (err: unknown) => { if (alive) setManifestError(errorText(err, labels.errorGeneric)) },
        )
        return () => { alive = false }
    }, [api, labels.errorGeneric, attempt])

    const reloadManifests = useCallback(() => setAttempt((n) => n + 1), [])
    const value = useMemo(
        () => ({ api, labels, manifests, manifestError, reloadManifests }),
        [api, labels, manifests, manifestError, reloadManifests],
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

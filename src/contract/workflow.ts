// Workflows, their versions and their runs, as the backend returns them.
// Versions are append-only: an edit writes a new draft, going live promotes it.

import type { JsonValue, WorkflowGraph } from './graph'

export type VersionState = 'draft' | 'live' | 'superseded'

export type VersionAuthor = 'user' | 'agent'

export interface WorkflowVersion {
    id: string
    number: number
    state: VersionState
    graph: WorkflowGraph
    author: VersionAuthor
    /** Short note on what changed (the agent always writes one). */
    note?: string | null
    createdAt: string
}

export type RunStatus = 'queued' | 'running' | 'waiting' | 'succeeded' | 'failed' | 'cancelled'

export interface RunSummary {
    id: string
    workflowId: string
    /** Name of the workflow, so run lists need no second lookup; older backends omit it. */
    workflowName?: string | null
    versionId: string
    status: RunStatus
    /** Trigger node type that started it, or `manual` / `dry_run`. */
    trigger: string
    dryRun: boolean
    startedAt: string
    finishedAt?: string | null
    error?: string | null
}

export type RunEventType =
    | 'run_started'
    | 'node_started'
    | 'node_output'
    | 'node_failed'
    | 'node_skipped'
    | 'node_waiting'
    | 'log'
    | 'run_succeeded'
    | 'run_failed'
    | 'run_cancelled'

export interface RunEvent {
    seq: number
    at: string
    type: RunEventType
    nodeId?: string | null
    /** Outputs, error text or log line; already redacted by the backend. */
    data?: JsonValue
}

export interface Run extends RunSummary {
    events: RunEvent[]
}

export interface WorkflowSummary {
    id: string
    name: string
    description?: string | null
    enabled: boolean
    archived: boolean
    liveVersion?: number | null
    hasDraft: boolean
    /** True when the waiting draft was written by the agent and needs the owner's look. */
    draftByAgent: boolean
    triggerTypes: string[]
    /** Node types in flow order, triggers first; hosts that omit it get the triggers alone. */
    stepTypes?: string[]
    lastRun?: RunSummary | null
    updatedAt: string
}

export interface Workflow extends WorkflowSummary {
    live?: WorkflowVersion | null
    draft?: WorkflowVersion | null
}

export type IssueSeverity = 'error' | 'warning'

export interface ValidationIssue {
    severity: IssueSeverity
    /** Stable code, e.g. `missing_input`, `unknown_type`, `cycle`, `private_to_public`. */
    code: string
    message: string
    nodeId?: string | null
    edgeId?: string | null
}

export interface Page<T> {
    items: T[]
    next?: string | null
}

// The only thing the front knows about a backend. Each system (Loic, and any
// later host) serves these routes under its own base URL; `createHttpApi`
// maps the interface onto them. There is no route that deletes a version:
// people archive or delete a whole workflow, agents can do neither.

import type { JsonValue, WorkflowGraph } from './graph'
import type { NodeManifest } from './manifest'
import type {
    Page, Run, RunSummary, ValidationIssue, Workflow, WorkflowSummary, WorkflowVersion,
} from './workflow'

export interface WorkflowPatch {
    name?: string
    description?: string | null
    enabled?: boolean
    archived?: boolean
}

export interface WorkflowApi {
    listNodeTypes(): Promise<NodeManifest[]>
    listWorkflows(options?: { archived?: boolean }): Promise<WorkflowSummary[]>
    getWorkflow(id: string): Promise<Workflow>
    /** Creates the workflow with its first draft. */
    createWorkflow(input: { name: string; description?: string; graph: WorkflowGraph }): Promise<Workflow>
    updateWorkflow(id: string, patch: WorkflowPatch): Promise<WorkflowSummary>
    /** Person only; the backend refuses it from an agent. */
    deleteWorkflow(id: string): Promise<void>
    /** Writes the draft (a new version when the previous draft is gone or live). */
    saveDraft(id: string, input: { graph: WorkflowGraph; note?: string }): Promise<WorkflowVersion>
    /** Drops the waiting draft; the live version stays. */
    discardDraft(id: string): Promise<void>
    validate(graph: WorkflowGraph): Promise<ValidationIssue[]>
    /** The draft becomes live; refused while the validator reports errors. */
    promoteDraft(id: string): Promise<Workflow>
    listVersions(id: string): Promise<WorkflowVersion[]>
    /** Copies an older version into a new draft. */
    restoreVersion(id: string, versionId: string): Promise<WorkflowVersion>
    runNow(id: string, input?: { payload?: JsonValue; draft?: boolean }): Promise<RunSummary>
    /** Runs the draft with every side effect stubbed and returns the finished run. */
    dryRun(id: string, input?: { payload?: JsonValue }): Promise<Run>
    listRuns(options?: { workflowId?: string; cursor?: string }): Promise<Page<RunSummary>>
    getRun(runId: string): Promise<Run>
    cancelRun(runId: string): Promise<RunSummary>
    /** Connected accounts and devices that `credential` fields can point at. */
    listCredentials(): Promise<CredentialSlot[]>
    /** Models that `model` fields can use. */
    listModels(): Promise<ModelOption[]>
}

/** One connected account or device; never carries a secret. */
export interface CredentialSlot {
    /** The value a `credential` config field stores. */
    id: string
    /** Matches `ConfigField.credentialKind`, e.g. `google`, `icloud`, `device`. */
    kind: string
    label: string
    /** What it may do, e.g. `drive.read`, `gmail.send`; a node needing more shows a warning. */
    abilities: string[]
    /** False when the link expired or was revoked; the person reconnects it. */
    usable: boolean
    /** Where the person connects or repairs it (host page). */
    manageUrl?: string | null
}

export interface ModelOption {
    id: string
    label: string
}

/** Routes relative to the host's base URL (JSON bodies, camelCase keys). */
export const ROUTES = {
    nodeTypes: () => '/workflows/node-types',
    workflows: () => '/workflows',
    workflow: (id: string) => `/workflows/${encodeURIComponent(id)}`,
    draft: (id: string) => `/workflows/${encodeURIComponent(id)}/draft`,
    promote: (id: string) => `/workflows/${encodeURIComponent(id)}/promote`,
    validate: () => '/workflows/validate',
    versions: (id: string) => `/workflows/${encodeURIComponent(id)}/versions`,
    restore: (id: string, versionId: string) =>
        `/workflows/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}/restore`,
    runs: (id: string) => `/workflows/${encodeURIComponent(id)}/runs`,
    dryRun: (id: string) => `/workflows/${encodeURIComponent(id)}/dry-run`,
    allRuns: () => '/workflows/runs',
    run: (runId: string) => `/workflows/runs/${encodeURIComponent(runId)}`,
    cancelRun: (runId: string) => `/workflows/runs/${encodeURIComponent(runId)}/cancel`,
    credentials: () => '/workflows/credentials',
    models: () => '/workflows/models',
} as const

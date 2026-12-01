// `WorkflowApi` over fetch, following ROUTES. JSON in, JSON out, camelCase.

import { ROUTES } from './contract/api.ts'
import type { WorkflowApi } from './contract/api.ts'

export class WorkflowApiError extends Error {
    readonly status: number

    constructor(status: number, message: string) {
        super(message)
        this.name = 'WorkflowApiError'
        this.status = status
    }
}

type HeaderSource = HeadersInit | (() => HeadersInit | Promise<HeadersInit>)

export interface HttpApiOptions {
    baseUrl: string
    fetch?: typeof fetch
    /** A function is called on every request, so a host can add a fresh CSRF token. */
    headers?: HeaderSource
    credentials?: RequestCredentials
}

async function errorMessage(res: Response): Promise<string> {
    try {
        const body: unknown = await res.json()
        if (body && typeof body === 'object' && 'detail' in body) {
            const detail = (body as { detail: unknown }).detail
            if (typeof detail === 'string' && detail) return detail
            // structured detail (a refused promote sends `{ message, issues }`)
            if (detail && typeof detail === 'object' && 'message' in detail) {
                const message = (detail as { message: unknown }).message
                if (typeof message === 'string' && message) return message
            }
            if (detail !== undefined && detail !== null) return JSON.stringify(detail)
        }
    } catch {
        // Body missing or not JSON: fall back to the status line.
    }
    return res.statusText || `HTTP ${res.status}`
}

export function createHttpApi(options: HttpApiOptions): WorkflowApi {
    const base = options.baseUrl.replace(/\/+$/, '')
    const doFetch = options.fetch ?? ((input, init) => fetch(input, init))

    async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
        const extra = typeof options.headers === 'function' ? await options.headers() : options.headers
        const headers = new Headers(extra)
        headers.set('Accept', 'application/json')
        if (body !== undefined) headers.set('Content-Type', 'application/json')
        const res = await doFetch(base + path, {
            method,
            headers,
            credentials: options.credentials,
            body: body === undefined ? undefined : JSON.stringify(body),
        })
        if (!res.ok) throw new WorkflowApiError(res.status, await errorMessage(res))
        if (res.status === 204) return undefined as T
        const text = await res.text()
        return (text ? JSON.parse(text) : undefined) as T
    }

    const query = (params: Record<string, string | boolean | undefined>): string => {
        const search = new URLSearchParams()
        for (const [k, v] of Object.entries(params)) if (v !== undefined) search.set(k, String(v))
        const text = search.toString()
        return text ? `?${text}` : ''
    }

    return {
        listNodeTypes: () => request('GET', ROUTES.nodeTypes()),
        listWorkflows: (o) => request('GET', ROUTES.workflows() + query({ archived: o?.archived })),
        getWorkflow: (id) => request('GET', ROUTES.workflow(id)),
        createWorkflow: (input) => request('POST', ROUTES.workflows(), input),
        updateWorkflow: (id, patch) => request('PATCH', ROUTES.workflow(id), patch),
        deleteWorkflow: (id) => request('DELETE', ROUTES.workflow(id)),
        saveDraft: (id, input) => request('PUT', ROUTES.draft(id), input),
        discardDraft: (id) => request('DELETE', ROUTES.draft(id)),
        validate: (graph) => request('POST', ROUTES.validate(), { graph }),
        promoteDraft: (id) => request('POST', ROUTES.promote(id)),
        listVersions: (id) => request('GET', ROUTES.versions(id)),
        restoreVersion: (id, versionId) => request('POST', ROUTES.restore(id, versionId)),
        runNow: (id, input) => request('POST', ROUTES.runs(id), input ?? {}),
        dryRun: (id, input) => request('POST', ROUTES.dryRun(id), input ?? {}),
        listRuns: (o) => request(
            'GET',
            (o?.workflowId ? ROUTES.runs(o.workflowId) : ROUTES.allRuns()) + query({ cursor: o?.cursor }),
        ),
        getRun: (runId) => request('GET', ROUTES.run(runId)),
        cancelRun: (runId) => request('POST', ROUTES.cancelRun(runId)),
        listCredentials: () => request('GET', ROUTES.credentials()),
        listModels: () => request('GET', ROUTES.models()),
    }
}

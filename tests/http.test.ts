import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { emptyGraph } from '../src/contract/graph.ts'
import { createHttpApi, WorkflowApiError } from '../src/http.ts'

interface Call {
    method: string
    url: string
    body: unknown
    headers: Headers
    credentials: RequestCredentials | undefined
}

function fake(respond: () => Response = () => Response.json({ ok: true })) {
    const calls: Call[] = []
    const impl: typeof fetch = async (input, init) => {
        calls.push({
            method: init?.method ?? 'GET',
            url: String(input),
            body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
            headers: new Headers(init?.headers),
            credentials: init?.credentials,
        })
        return respond()
    }
    return { calls, impl }
}

describe('createHttpApi routes', () => {
    const graph = emptyGraph()
    const cases: Array<[string, (api: ReturnType<typeof createHttpApi>) => Promise<unknown>, string, string, unknown]> = [
        ['listNodeTypes', (a) => a.listNodeTypes(), 'GET', '/workflows/node-types', undefined],
        ['listWorkflows', (a) => a.listWorkflows(), 'GET', '/workflows', undefined],
        ['listWorkflows archived', (a) => a.listWorkflows({ archived: true }), 'GET', '/workflows?archived=true', undefined],
        ['getWorkflow', (a) => a.getWorkflow('w 1'), 'GET', '/workflows/w%201', undefined],
        ['createWorkflow', (a) => a.createWorkflow({ name: 'n', graph }), 'POST', '/workflows', { name: 'n', graph }],
        ['updateWorkflow', (a) => a.updateWorkflow('w1', { enabled: true }), 'PATCH', '/workflows/w1', { enabled: true }],
        ['deleteWorkflow', (a) => a.deleteWorkflow('w1'), 'DELETE', '/workflows/w1', undefined],
        ['saveDraft', (a) => a.saveDraft('w1', { graph, note: 'x' }), 'PUT', '/workflows/w1/draft', { graph, note: 'x' }],
        ['discardDraft', (a) => a.discardDraft('w1'), 'DELETE', '/workflows/w1/draft', undefined],
        ['validate', (a) => a.validate(graph), 'POST', '/workflows/validate', { graph }],
        ['promoteDraft', (a) => a.promoteDraft('w1'), 'POST', '/workflows/w1/promote', undefined],
        ['listVersions', (a) => a.listVersions('w1'), 'GET', '/workflows/w1/versions', undefined],
        ['restoreVersion', (a) => a.restoreVersion('w1', 'v/2'), 'POST', '/workflows/w1/versions/v%2F2/restore', undefined],
        ['runNow', (a) => a.runNow('w1', { draft: true }), 'POST', '/workflows/w1/runs', { draft: true }],
        ['runNow bare', (a) => a.runNow('w1'), 'POST', '/workflows/w1/runs', {}],
        ['dryRun', (a) => a.dryRun('w1', { payload: 1 }), 'POST', '/workflows/w1/dry-run', { payload: 1 }],
        ['listRuns all', (a) => a.listRuns(), 'GET', '/workflows/runs', undefined],
        ['listRuns cursor', (a) => a.listRuns({ cursor: 'c1' }), 'GET', '/workflows/runs?cursor=c1', undefined],
        ['listRuns of a workflow', (a) => a.listRuns({ workflowId: 'w1' }), 'GET', '/workflows/w1/runs', undefined],
        ['getRun', (a) => a.getRun('r1'), 'GET', '/workflows/runs/r1', undefined],
        ['cancelRun', (a) => a.cancelRun('r1'), 'POST', '/workflows/runs/r1/cancel', undefined],
        ['listCredentials', (a) => a.listCredentials(), 'GET', '/workflows/credentials', undefined],
        ['listModels', (a) => a.listModels(), 'GET', '/workflows/models', undefined],
    ]

    for (const [name, call, method, path, body] of cases) {
        test(name, async () => {
            const { calls, impl } = fake()
            await call(createHttpApi({ baseUrl: 'https://x.test/api/', fetch: impl }))
            assert.equal(calls.length, 1)
            assert.equal(calls[0]?.method, method)
            assert.equal(calls[0]?.url, `https://x.test/api${path}`)
            assert.deepEqual(calls[0]?.body, body)
        })
    }

    test('204 resolves to undefined', async () => {
        const { impl } = fake(() => new Response(null, { status: 204 }))
        assert.equal(await createHttpApi({ baseUrl: '/a', fetch: impl }).deleteWorkflow('w1'), undefined)
    })
})

describe('createHttpApi headers', () => {
    test('static and function headers, credentials and content type', async () => {
        const { calls, impl } = fake()
        let n = 0
        const api = createHttpApi({
            baseUrl: '/a', fetch: impl, credentials: 'include',
            headers: async () => ({ 'X-CSRF': `t${++n}` }),
        })
        await api.createWorkflow({ name: 'n', graph: emptyGraph() })
        await api.listWorkflows()
        assert.equal(calls[0]?.headers.get('X-CSRF'), 't1')
        assert.equal(calls[1]?.headers.get('X-CSRF'), 't2')
        assert.equal(calls[0]?.headers.get('Content-Type'), 'application/json')
        assert.equal(calls[1]?.headers.get('Content-Type'), null)
        assert.equal(calls[0]?.credentials, 'include')
        const plain = fake()
        await createHttpApi({ baseUrl: '/a', fetch: plain.impl, headers: { 'X-Host': 'h' } }).listWorkflows()
        assert.equal(plain.calls[0]?.headers.get('X-Host'), 'h')
    })
})

describe('createHttpApi run summaries', () => {
    test('workflowName passes through on a run page, and may be absent', async () => {
        const run = { id: 'r1', workflowId: 'w1', trigger: 'manual' }
        const { impl } = fake(() => Response.json({
            items: [{ ...run, workflowName: 'Daily' }, { ...run, id: 'r2', workflowName: null }, { ...run, id: 'r3' }],
        }))
        const page = await createHttpApi({ baseUrl: '/a', fetch: impl }).listRuns()
        assert.deepEqual(page.items.map((r) => r.workflowName), ['Daily', null, undefined])
    })
})

describe('createHttpApi errors', () => {
    test('detail string becomes the message', async () => {
        const { impl } = fake(() => Response.json({ detail: 'Not yours' }, { status: 403 }))
        await assert.rejects(createHttpApi({ baseUrl: '/a', fetch: impl }).getWorkflow('w1'), (err: unknown) => {
            assert.ok(err instanceof WorkflowApiError)
            assert.equal(err.status, 403)
            assert.equal(err.message, 'Not yours')
            return true
        })
    })

    test('structured detail is stringified', async () => {
        const { impl } = fake(() => Response.json({ detail: { issues: [] } }, { status: 409 }))
        await assert.rejects(createHttpApi({ baseUrl: '/a', fetch: impl }).promoteDraft('w1'), (err: unknown) => {
            assert.ok(err instanceof WorkflowApiError)
            assert.equal(err.status, 409)
            assert.equal(err.message, '{"issues":[]}')
            return true
        })
    })

    test('without detail the status text is used', async () => {
        const { impl } = fake(() => new Response('<html>', { status: 502, statusText: 'Bad Gateway' }))
        await assert.rejects(createHttpApi({ baseUrl: '/a', fetch: impl }).getRun('r1'), (err: unknown) => {
            assert.ok(err instanceof WorkflowApiError)
            assert.equal(err.status, 502)
            assert.equal(err.message, 'Bad Gateway')
            return true
        })
    })

    test('without detail or status text the code is used', async () => {
        const { impl } = fake(() => new Response(null, { status: 500 }))
        await assert.rejects(createHttpApi({ baseUrl: '/a', fetch: impl }).getRun('r1'), (err: unknown) => {
            assert.ok(err instanceof WorkflowApiError)
            assert.equal(err.message, 'HTTP 500')
            return true
        })
    })
})

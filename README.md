# workflow-front

Workflows editor and run viewer for Next.js (React 19) apps. The library holds no engine: each host system runs its own backend and serves the HTTP contract in `src/contract/`. The front builds its palette, forms and checks from the node manifests that backend returns.

- `src/contract/`: the graph document, node manifests, workflows, versions, runs and the `WorkflowApi` interface with its routes. Backends follow this; it is the shared part.
- `src/http.ts`: `createHttpApi({ baseUrl, fetch?, headers?, credentials? })` implements `WorkflowApi` over `ROUTES`. Methods: `GET` reads, `POST` creates, runs, validates, promotes and restores, `PUT /draft` saves the draft, `PATCH` updates a workflow, `DELETE` deletes a workflow or drops its draft. Bodies are the input objects of `WorkflowApi` (`validate` sends `{ graph }`). A non-2xx answer throws `WorkflowApiError { status, message }`, the message being the body's `detail`.
- `src/model/`: pure graph logic with no React (`graphOps`, `geometry`, `cron`, `diff`).
- `src/react/`: the components. `src/labels.ts`: every visible string (`frLabels`, `enLabels`).
- `src/styles/workflows.css`: `.wf-*` classes; a host sets `--wf-*` or `--exa-*` custom properties on an ancestor.
- `classes` on `WorkflowsProvider` adds a host design system's classes to buttons (`button`, `primary`, `danger`), plates (`plate`: list rows, panels, nodes, steps, sheets) and fields (`input`, `select`). The library sheet is unlayered: a host whose kit sits in a cascade layer hands the paint back with `revert-layer` (Loic: `components/workflows/workflowsTheme.css`).

Consumed from source (`transpilePackages: ['workflow-front']` in the host's `next.config`):

```tsx
import 'workflow-front/styles.css'
import { WorkflowsProvider, WorkflowEditor, createHttpApi } from 'workflow-front'

const api = createHttpApi({ baseUrl: '/api', credentials: 'include' })

<WorkflowsProvider api={api}>
    <WorkflowEditor workflowId={id} />
</WorkflowsProvider>
```

The editor shows a canvas from 768 px up and a step list below it. Icons use Font Awesome classes (`fa-solid fa-clock`); without Font Awesome the icon slot stays empty.

First host: Loic (`~/Documents/Code/LLMserver`), Python engine in its backend.

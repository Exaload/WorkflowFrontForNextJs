'use client'

import type { ValidationIssue } from '../../contract/workflow.ts'
import { useWorkflows } from '../context.tsx'
import { Chip } from '../ui.tsx'

export function IssueList({ issues, onPick }: { issues: ValidationIssue[]; onPick?: (nodeId: string) => void }) {
    const { labels } = useWorkflows()
    if (issues.length === 0) return <p className="wf-muted">{labels.noIssues}</p>
    return (
        <ul className="wf-issues">
            {issues.map((issue, n) => (
                <li key={`${issue.code}-${issue.nodeId ?? ''}-${n}`} className="wf-issues-item">
                    <Chip tone={issue.severity === 'error' ? 'bad' : 'warn'}>
                        {issue.severity === 'error' ? labels.issueError : labels.issueWarning}
                    </Chip>
                    {issue.nodeId && onPick ? (
                        <button type="button" className="wf-link" onClick={() => onPick(issue.nodeId as string)}>
                            {issue.message}
                        </button>
                    ) : <span>{issue.message}</span>}
                </li>
            ))}
        </ul>
    )
}

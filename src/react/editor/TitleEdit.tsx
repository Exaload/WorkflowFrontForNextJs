'use client'

import { useState } from 'react'
import { useWorkflows } from '../context.tsx'

/** Workflow name as a heading; a click turns it into a field, Enter or leaving saves, Escape cancels. */
export function TitleEdit({ name, onRename }: { name: string; onRename: (name: string) => void }) {
    const { labels, cx } = useWorkflows()
    const [draft, setDraft] = useState<string | null>(null)

    // read the field, not the state: Escape rewrites it and blurs inside the same event
    function commit(value: string) {
        onRename(value)
        setDraft(null)
    }

    return (
        <h1 className="wf-toolbar-title">
            {draft === null ? (
                <button type="button" className="wf-title-btn" title={labels.renameWorkflow} onClick={() => setDraft(name)}>
                    {name}
                </button>
            ) : (
                <input
                    className={cx('wf-input wf-title-input', 'input')}
                    aria-label={labels.renameWorkflow}
                    value={draft}
                    maxLength={120}
                    // biome-ignore lint/a11y/noAutofocus: the field appears because the user clicked the title
                    autoFocus
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setDraft(e.currentTarget.value)}
                    onBlur={(e) => commit(e.currentTarget.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur()
                        // put the old name back first, so the blur that follows saves nothing
                        if (e.key === 'Escape') {
                            e.currentTarget.value = name
                            e.currentTarget.blur()
                        }
                    }}
                />
            )}
        </h1>
    )
}

'use client'

import { useMemo, useState } from 'react'
import type { NodeManifest } from '../../contract/manifest.ts'
import { useWorkflows } from '../context.tsx'

export function NodeIcon({ icon }: { icon?: string }) {
    return icon ? <i className={`fa-solid ${icon} wf-node-icon`} aria-hidden="true" /> : <span className="wf-node-icon" aria-hidden="true" />
}

/** Node types grouped by category, with a search box. Unavailable types stay visible, disabled. */
export function Palette({ manifests, onAdd }: { manifests: NodeManifest[]; onAdd: (manifest: NodeManifest) => void }) {
    const { labels, cx } = useWorkflows()
    const [query, setQuery] = useState('')

    const groups = useMemo(() => {
        const needle = query.trim().toLowerCase()
        const found = manifests.filter((m) => !needle
            || `${m.label} ${m.description} ${m.category}`.toLowerCase().includes(needle))
        const map = new Map<string, NodeManifest[]>()
        for (const m of found) map.set(m.category, [...(map.get(m.category) ?? []), m])
        return [...map.entries()]
    }, [manifests, query])

    return (
        <div className="wf-palette">
            <div className="wf-palette-search">
                <input
                    className={cx('wf-input', 'input')}
                    type="search"
                    autoComplete="off"
                    aria-label={labels.paletteSearch}
                    placeholder={labels.paletteSearch}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
            </div>
            {groups.length === 0 ? <p className="wf-muted">{labels.paletteEmpty}</p> : null}
            {groups.map(([category, items]) => (
                <section key={category} className="wf-palette-group">
                    <h3 className="wf-palette-title">{category}</h3>
                    <ul className="wf-palette-list">
                        {items.map((m) => (
                            <li key={`${m.type}@${m.version}`}>
                                <button
                                    type="button"
                                    className="wf-palette-item"
                                    disabled={!m.available}
                                    onClick={() => onAdd(m)}
                                >
                                    <NodeIcon icon={m.icon} />
                                    <span className="wf-palette-text">
                                        <span className="wf-palette-name">{m.label}</span>
                                        <span className="wf-palette-desc">
                                            {m.available ? m.description : m.unavailableReason ?? labels.unavailable}
                                        </span>
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    )
}

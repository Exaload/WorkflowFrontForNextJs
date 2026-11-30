'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useWorkflows } from './context.tsx'
import { errorText } from './format.ts'

export interface Loaded<T> {
    data: T | null
    error: string | null
    loading: boolean
    reload: () => void
    setData: (data: T | null) => void
}

/** Runs `load` on mount and whenever `deps` change; a late answer from an older call is dropped. */
export function useLoad<T>(load: () => Promise<T>, deps: readonly unknown[]): Loaded<T> {
    const { labels } = useWorkflows()
    const [data, setData] = useState<T | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(true)
    const [tick, setTick] = useState(0)
    const loadRef = useRef(load)
    loadRef.current = load

    useEffect(() => {
        let alive = true
        setLoading(true)
        setError(null)
        loadRef.current().then(
            (value) => { if (alive) { setData(value); setLoading(false) } },
            (err: unknown) => { if (alive) { setError(errorText(err, labels.errorGeneric)); setLoading(false) } },
        )
        return () => { alive = false }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [...deps, tick, labels.errorGeneric])

    const reload = useCallback(() => setTick((n) => n + 1), [])
    return { data, error, loading, reload, setData }
}

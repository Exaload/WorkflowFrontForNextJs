'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import { useWorkflows } from './context.tsx'

export type Tone = 'neutral' | 'good' | 'warn' | 'bad' | 'accent'

/** Plain "Workflows" link above a title: a real anchor with `href`, a button with only `onBack`. */
export function BackLink({ href, onBack }: { href?: string; onBack?: () => void }) {
    const { labels } = useWorkflows()
    if (!href && !onBack) return null
    if (!href) {
        return <button type="button" className="wf-link wf-back" onClick={onBack}>{labels.back}</button>
    }
    const onClick = onBack
        ? (e: MouseEvent<HTMLAnchorElement>) => {
            // Let the browser handle modified clicks (new tab); route the plain one.
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
            e.preventDefault()
            onBack()
        }
        : undefined
    return <a className="wf-link wf-back" href={href} onClick={onClick}>{labels.back}</a>
}

export function Chip({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
    return <span className={`wf-chip wf-chip--${tone}`}>{children}</span>
}

/** Height-animated region: grid rows go 0fr to 1fr, closed content is inert. */
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
    return (
        <div className="wf-collapse" data-open={open}>
            <div className="wf-collapse-inner" inert={!open}>{children}</div>
        </div>
    )
}

export interface SwitchProps {
    checked: boolean
    onChange: (next: boolean) => void
    label: string
    disabled?: boolean
    title?: string
}

export function Switch({ checked, onChange, label, disabled, title }: SwitchProps) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            title={title}
            disabled={disabled}
            className="wf-switch"
            onClick={() => onChange(!checked)}
        >
            <span className="wf-switch-knob" />
        </button>
    )
}

export function Notice({ tone, children }: { tone: 'good' | 'bad' | 'neutral'; children: ReactNode }) {
    return (
        <p className={`wf-notice wf-notice--${tone}`} role={tone === 'bad' ? 'alert' : 'status'}>
            {children}
        </p>
    )
}

/** Loading, error and retry in one place; renders `children` once there is data. */
export function LoadState(props: {
    loading: boolean
    error: string | null
    hasData: boolean
    onRetry: () => void
    children: ReactNode
}) {
    const { labels, cx } = useWorkflows()
    if (props.error && !props.hasData) {
        return (
            <div className="wf-state" role="alert">
                <p>{props.error}</p>
                <button type="button" className={cx('wf-btn', 'button')} onClick={props.onRetry}>{labels.retry}</button>
            </div>
        )
    }
    if (!props.hasData) {
        return (
            <div className="wf-state" role="status" aria-live="polite">
                <span className="wf-bar" aria-hidden="true" />
                <p>{labels.loading}</p>
            </div>
        )
    }
    return <>{props.children}</>
}

/** A panel over its container (full screen on phones) with an exit animation. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
    const { labels, cx } = useWorkflows()
    const [closing, setClosing] = useState(false)
    const ref = useRef<HTMLDivElement>(null)

    const close = useCallback(() => {
        const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        setClosing(true)
        window.setTimeout(onClose, calm ? 0 : 200)
    }, [onClose])

    useEffect(() => {
        ref.current?.focus()
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [close])

    return (
        <div
            className={closing ? 'wf-sheet wf-sheet--closing' : 'wf-sheet'}
            onClick={(e) => { if (e.target === e.currentTarget) close() }}
        >
            <div
                ref={ref}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className={cx('wf-sheet-panel', 'plate')}
            >
                <header className="wf-sheet-head">
                    <h2 className="wf-sheet-title">{title}</h2>
                    <button type="button" className={cx('wf-btn wf-btn--ghost', 'button')} onClick={close}>{labels.close}</button>
                </header>
                <div className="wf-sheet-body">{children}</div>
            </div>
        </div>
    )
}

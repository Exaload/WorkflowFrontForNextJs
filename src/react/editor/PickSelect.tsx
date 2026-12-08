'use client'

import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { useWorkflows } from '../context.tsx'

export interface PickOption {
    value: string
    label: string
    /** Shown but not choosable. */
    disabled?: boolean
    /** Small text after the label, e.g. "reconnect needed". */
    note?: string
}

export interface PickSelectProps {
    id: string
    value: string
    options: PickOption[]
    /** Shown when `value` matches no option (and is empty). */
    placeholder: string
    /** Shown instead of the raw value when `value` is set but matches no option. */
    missingLabel: string
    onChange: (value: string) => void
}

/** A listbox that never opens the browser's own popup, so it looks the same everywhere. */
export function PickSelect({ id, value, options, placeholder, missingLabel, onChange }: PickSelectProps) {
    const { cx } = useWorkflows()
    const [open, setOpen] = useState(false)
    const [active, setActive] = useState(-1)
    const root = useRef<HTMLDivElement>(null)
    const listId = useId()
    const current = options.find((o) => o.value === value)
    const shown = current ? (current.note ? `${current.label} (${current.note})` : current.label) : value ? missingLabel : placeholder

    useEffect(() => {
        if (!open) return
        const away = (e: PointerEvent) => {
            if (root.current && !root.current.contains(e.target as Node)) setOpen(false)
        }
        document.addEventListener('pointerdown', away)
        return () => document.removeEventListener('pointerdown', away)
    }, [open])

    const step = (from: number, dir: 1 | -1): number => {
        for (let i = from + dir; i >= 0 && i < options.length; i += dir) if (!options[i]?.disabled) return i
        return from
    }
    const show = () => {
        const at = options.findIndex((o) => o.value === value && !o.disabled)
        setActive(at >= 0 ? at : step(-1, 1))
        setOpen(true)
    }
    const pick = (i: number) => {
        const option = options[i]
        if (!option || option.disabled) return
        onChange(option.value)
        setOpen(false)
    }
    const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
        if (!open) {
            if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
                e.preventDefault()
                show()
            }
            return
        }
        switch (e.key) {
            case 'ArrowDown': e.preventDefault(); setActive((a) => step(a, 1)); break
            case 'ArrowUp': e.preventDefault(); setActive((a) => step(a, -1)); break
            case 'Home': e.preventDefault(); setActive(step(-1, 1)); break
            case 'End': e.preventDefault(); setActive(step(options.length, -1)); break
            case 'Enter':
            case ' ': e.preventDefault(); pick(active); break
            case 'Escape': e.preventDefault(); setOpen(false); break
            case 'Tab': setOpen(false); break
        }
    }

    return (
        <div className="wf-pick" ref={root}>
            <button
                id={id}
                type="button"
                className={cx('wf-input wf-select wf-pick-trigger', 'select')}
                data-empty={!current}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={open ? listId : undefined}
                aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
                onClick={() => (open ? setOpen(false) : show())}
                onKeyDown={onKey}
            >
                {shown}
            </button>
            {open ? (
                <ul id={listId} className="wf-pick-list" role="listbox" aria-labelledby={id}>
                    {options.map((o, i) => (
                        <li
                            key={o.value}
                            id={`${listId}-${i}`}
                            role="option"
                            className="wf-pick-option"
                            aria-selected={o.value === value}
                            aria-disabled={o.disabled || undefined}
                            data-active={i === active}
                            onPointerEnter={() => { if (!o.disabled) setActive(i) }}
                            onClick={() => pick(i)}
                        >
                            <span className="wf-pick-label">{o.label}</span>
                            {o.note ? <span className="wf-pick-note">{o.note}</span> : null}
                        </li>
                    ))}
                </ul>
            ) : null}
        </div>
    )
}

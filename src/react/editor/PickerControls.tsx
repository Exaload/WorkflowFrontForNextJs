'use client'

import type { ReactNode } from 'react'
import type { ConfigField } from '../../contract/manifest.ts'
import type { JsonValue } from '../../contract/graph.ts'
import { manageHref, missingAbilities, slotsForField } from '../../model/credentials.ts'
import { useWorkflows } from '../context.tsx'
import { PickSelect } from './PickSelect.tsx'

interface PickerProps {
    id: string
    field: ConfigField
    value: JsonValue | undefined
    onChange: (value: JsonValue) => void
}

/** `credential` field: the connected accounts of the field's kind, with what each one lacks. */
export function CredentialControl({ id, field, value, onChange }: PickerProps) {
    const { labels, credentials, manageAccountsHref } = useWorkflows()
    const stored = typeof value === 'string' ? value : ''
    const loaded = credentials ?? []
    const slots = slotsForField(field, loaded)
    const href = manageHref(field.credentialKind, loaded, manageAccountsHref)
    const picked = slots.find((s) => s.id === stored)
    const lacking = picked ? missingAbilities(field, picked) : []
    const link = href ? <a className="wf-link" href={href}>{labels.credentialManage}</a> : null

    if (credentials && slots.length === 0) {
        return (
            <p className="wf-help">
                {labels.credentialNone} {link}
            </p>
        )
    }
    return (
        <>
            <PickSelect
                id={id}
                value={stored}
                placeholder={credentials ? labels.choose : labels.loading}
                missingLabel={credentials ? labels.credentialMissing : labels.loading}
                options={slots.map((s) => ({
                    value: s.id,
                    label: s.label,
                    disabled: !s.usable,
                    note: s.usable ? undefined : labels.credentialReconnect,
                }))}
                onChange={onChange}
            />
            {lacking.length > 0 ? (
                <p className="wf-help wf-help--warn" role="status">
                    {labels.credentialLacks(lacking.map(labels.abilityName).join(', '))}
                </p>
            ) : null}
            {slots.some((s) => !s.usable) ? link : null}
        </>
    )
}

/** `model` field: the host's models, or free text when it offers none. `fallback` is the plain text control. */
export function ModelControl({ id, field, value, onChange, fallback }: PickerProps & { fallback: ReactNode }) {
    const { labels, models } = useWorkflows()
    if (models.length === 0) return <>{fallback}</>
    const stored = typeof value === 'string' ? value : ''
    // A stored id the host no longer lists stays visible and selectable.
    const options = models.some((m) => m.id === stored) || !stored
        ? models.map((m) => ({ value: m.id, label: m.label }))
        : [{ value: stored, label: stored }, ...models.map((m) => ({ value: m.id, label: m.label }))]
    return (
        <>
            <PickSelect
                id={id}
                value={stored}
                placeholder={field.placeholder ?? labels.choose}
                missingLabel={stored}
                options={options}
                onChange={onChange}
            />
            {field.help ? <p className="wf-help">{field.help}</p> : null}
        </>
    )
}

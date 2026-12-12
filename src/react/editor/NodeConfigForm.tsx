'use client'

import { useId, useRef } from 'react'
import type { GraphNode, JsonValue, WorkflowGraph } from '../../contract/graph.ts'
import type { ConfigField, NodeManifest } from '../../contract/manifest.ts'
import type { ValidationIssue } from '../../contract/workflow.ts'
import { describeCron } from '../../model/cron.ts'
import { useWorkflows } from '../context.tsx'
import { Chip, Switch } from '../ui.tsx'
import { CredentialControl, ModelControl } from './PickerControls.tsx'
import { ReferencePicker, referenceOptions } from './ReferencePicker.tsx'

export interface NodeConfigFormProps {
    node: GraphNode
    manifest: NodeManifest | undefined
    graph: WorkflowGraph
    issues: ValidationIssue[]
    onPatch: (patch: Record<string, JsonValue>) => void
    onRename: (label: string) => void
    onDelete: () => void
}

const asText = (v: JsonValue | undefined): string => (v === undefined || v === null ? '' : typeof v === 'string' ? v : JSON.stringify(v))

/** Kinds rendered by TextControl, which prints their help text itself, above the reference picker. */
const TEXT_KINDS: ReadonlySet<ConfigField['kind']> = new Set(['text', 'textarea', 'code', 'model'])

interface FieldProps {
    field: ConfigField
    value: JsonValue | undefined
    onChange: (value: JsonValue) => void
    refs: ReturnType<typeof referenceOptions>
}

/** Text-like control that remembers its caret, so a picked reference lands where the person was typing. */
function TextControl({ field, value, onChange, refs, id }: FieldProps & { id: string }) {
    const { cx } = useWorkflows()
    const el = useRef<HTMLInputElement & HTMLTextAreaElement>(null)
    const caret = useRef<[number, number] | null>(null)
    const text = asText(value)
    const remember = () => {
        if (el.current) caret.current = [el.current.selectionStart ?? text.length, el.current.selectionEnd ?? text.length]
    }
    const insert = (piece: string) => {
        const [from, to] = caret.current ?? [text.length, text.length]
        onChange(text.slice(0, from) + piece + text.slice(to))
        const at = from + piece.length
        caret.current = [at, at]
        window.requestAnimationFrame(() => {
            el.current?.focus()
            el.current?.setSelectionRange(at, at)
        })
    }
    const shared = {
        id,
        ref: el,
        value: text,
        placeholder: field.placeholder,
        onChange: (e: { target: { value: string } }) => onChange(e.target.value),
        onSelect: remember,
        onBlur: remember,
    }
    const multiline = field.kind === 'textarea' || field.kind === 'code'
    return (
        <>
            {multiline ? (
                <textarea
                    {...shared}
                    className={cx(field.kind === 'code' ? 'wf-input wf-input--code' : 'wf-input', 'input')}
                    rows={field.kind === 'code' ? 8 : 4}
                    spellCheck={field.kind === 'code' ? false : undefined}
                    data-language={field.language}
                />
            ) : (
                <input
                    {...shared}
                    className={cx('wf-input', 'input')}
                    type="text"
                    autoComplete="off"
                />
            )}
            {field.help ? <p className="wf-help">{field.help}</p> : null}
            {field.references ? <ReferencePicker options={refs} onPick={insert} /> : null}
        </>
    )
}

function FieldControl(props: FieldProps & { id: string }) {
    const { labels, cx } = useWorkflows()
    const { field, value, onChange, id } = props
    switch (field.kind) {
        case 'boolean':
            return <Switch checked={value === true} label={field.label} onChange={onChange} />
        case 'number':
            return (
                <input
                    id={id}
                    className={cx('wf-input', 'input')}
                    type="number"
                    inputMode="decimal"
                    min={field.min}
                    max={field.max}
                    placeholder={field.placeholder}
                    value={typeof value === 'number' ? value : ''}
                    onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
                />
            )
        case 'select':
            return (
                <select
                    id={id}
                    className={cx('wf-input wf-select', 'select')}
                    value={typeof value === 'string' ? value : ''}
                    onChange={(e) => onChange(e.target.value)}
                >
                    {typeof value === 'string' && value !== '' ? null : <option value="">{labels.choose}</option>}
                    {(field.options ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
            )
        case 'cron': {
            const preview = describeCron(asText(value), labels.cron)
            return (
                <>
                    <input
                        id={id}
                        className={cx('wf-input', 'input')}
                        type="text"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder={field.placeholder ?? '0 9 * * 1-5'}
                        value={asText(value)}
                        onChange={(e) => onChange(e.target.value)}
                    />
                    <p className="wf-cron-preview" data-ok={preview.ok} aria-live="polite">{preview.text}</p>
                </>
            )
        }
        case 'credential':
            return <CredentialControl id={id} field={field} value={value} onChange={onChange} />
        case 'model':
            return <ModelControl id={id} field={field} value={value} onChange={onChange} fallback={<TextControl {...props} />} />
        default:
            return <TextControl {...props} />
    }
}

function Field({ field, value, onChange, refs, fed }: FieldProps & { fed: boolean }) {
    const { labels } = useWorkflows()
    const id = useId()
    return (
        <div className={field.kind === 'boolean' ? 'wf-field wf-field--inline' : 'wf-field'}>
            <label className="wf-field-label" htmlFor={id}>
                {field.label}
                {field.required && !fed ? <span className="wf-required">{labels.requiredField}</span> : null}
            </label>
            {fed ? <p className="wf-help">{field.kind === 'textarea' ? labels.wireAppends : labels.wireFills}</p> : null}
            <FieldControl id={id} field={field} value={value} onChange={onChange} refs={refs} />
            {TEXT_KINDS.has(field.kind) ? null : field.help ? <p className="wf-help">{field.help}</p> : null}
        </div>
    )
}

export function NodeConfigForm({ node, manifest, graph, issues, onPatch, onRename, onDelete }: NodeConfigFormProps) {
    const { labels, manifests, cx } = useWorkflows()
    const nameId = useId()
    const refs = referenceOptions(graph, node.id, manifests ?? [], labels)
    const mine = issues.filter((i) => i.nodeId === node.id)
    return (
        <form className="wf-form" onSubmit={(e) => e.preventDefault()}>
            {manifest ? <p className="wf-form-desc">{manifest.description}</p> : <p className="wf-form-desc">{labels.unknownNode}</p>}
            {mine.length > 0 ? (
                <ul className="wf-form-issues">
                    {mine.map((i, n) => (
                        <li key={`${i.code}-${n}`} className={`wf-issue wf-issue--${i.severity}`}>{i.message}</li>
                    ))}
                </ul>
            ) : null}
            <div className="wf-field">
                <label className="wf-field-label" htmlFor={nameId}>{labels.stepName}</label>
                <input
                    id={nameId}
                    className={cx('wf-input', 'input')}
                    type="text"
                    autoComplete="off"
                    placeholder={manifest?.label}
                    value={node.label ?? ''}
                    onChange={(e) => onRename(e.target.value)}
                />
            </div>
            {(manifest?.config ?? []).map((field) => (
                <Field
                    key={field.key}
                    field={field}
                    value={node.config[field.key]}
                    refs={refs}
                    fed={field.input !== undefined
                        && graph.edges.some((e) => e.to.node === node.id && e.to.port === field.input)}
                    onChange={(value) => onPatch({ [field.key]: value })}
                />
            ))}
            {manifest && manifest.capabilities.length > 0 ? (
                <p className="wf-form-caps">
                    {manifest.capabilities.map((c) => <Chip key={c}>{labels.capabilityNames[c]}</Chip>)}
                </p>
            ) : null}
            <button type="button" className={cx('wf-btn wf-btn--danger', 'danger')} onClick={onDelete}>{labels.deleteStep}</button>
        </form>
    )
}

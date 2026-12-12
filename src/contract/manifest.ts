// What a node type is, as the backend describes it. The editor builds its
// palette, its forms and its port checks from these, so a backend adds a node
// without any front release.

import type { JsonValue } from './graph'

export type PortType = 'any' | 'text' | 'number' | 'boolean' | 'json' | 'file' | 'list'

export interface PortSpec {
    id: string
    label: string
    type: PortType
    /** An input that must be wired before the graph can go live. */
    required?: boolean
    /** An input that accepts several wires (values arrive as a list). */
    many?: boolean
}

/** What a node may touch. Backends use them to refuse unsafe graphs at save time. */
export type Capability =
    | 'reads_private'   // mail, files, memory, calendar...
    | 'writes_public'   // posts somewhere other people can read
    | 'sends_message'   // mail, chat or push to a person
    | 'device_local'    // acts on the person's own computer or phone
    | 'network'         // calls the internet
    | 'llm'             // calls a language model
    | 'code'            // runs code in a sandbox

/** How the engine may retry a step after a crash. */
export type SideEffect = 'pure' | 'idempotent' | 'at_most_once'

export type NodeKind = 'trigger' | 'action' | 'logic'

export type ConfigFieldKind =
    | 'text'
    | 'textarea'
    | 'number'
    | 'boolean'
    | 'select'
    | 'cron'
    | 'code'
    | 'credential'     // the name of a connected account slot, never a secret
    | 'model'          // an LLM model id offered by the backend

export interface ConfigOption {
    value: string
    label: string
}

export interface ConfigField {
    key: string
    label: string
    kind: ConfigFieldKind
    required?: boolean
    /** Allows `{{ ... }}` references in the value. */
    references?: boolean
    options?: ConfigOption[]
    default?: JsonValue
    placeholder?: string
    help?: string
    min?: number
    max?: number
    /** `code` fields: language for highlighting (`python`, `json`...). */
    language?: string
    /** `credential` fields: which `CredentialSlot.kind` it accepts. */
    credentialKind?: string
    /** `credential` fields: abilities the step needs from that slot (`gmail.send`). */
    needs?: string[]
    /** Id of the input port whose wired value fills this field when it is left empty. */
    input?: string
}

export interface NodeManifest {
    type: string
    version: number
    kind: NodeKind
    /** Palette group, e.g. `Déclencheurs`, `Logique`, `IA`, `Google`. */
    category: string
    label: string
    description: string
    /** Font Awesome class without the `fa-` style prefix, e.g. `fa-clock`. */
    icon?: string
    inputs: PortSpec[]
    outputs: PortSpec[]
    config: ConfigField[]
    capabilities: Capability[]
    sideEffect: SideEffect
    /** False when the backend knows the type but cannot run it here (not connected, not built yet). */
    available: boolean
    /** Why it is unavailable, in words for the person. */
    unavailableReason?: string
}

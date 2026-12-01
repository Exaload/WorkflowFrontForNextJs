// Pure helpers behind the `credential` field: which slots a field accepts and what a slot lacks.

import type { CredentialSlot } from '../contract/api.ts'
import type { ConfigField } from '../contract/manifest.ts'

/** Slots of the kind a `credential` field accepts (all of them when the field names no kind). */
export function slotsForField(field: Pick<ConfigField, 'credentialKind'>, slots: CredentialSlot[]): CredentialSlot[] {
    return field.credentialKind ? slots.filter((s) => s.kind === field.credentialKind) : slots
}

/** Abilities the field needs that the slot does not give. */
export function missingAbilities(field: Pick<ConfigField, 'needs'>, slot: CredentialSlot): string[] {
    return (field.needs ?? []).filter((a) => !slot.abilities.includes(a))
}

/** The page where the person connects accounts of this kind: a slot's own link, else the host's. */
export function manageHref(kind: string | undefined, slots: CredentialSlot[], hostHref?: string): string | undefined {
    const own = slots.find((s) => (!kind || s.kind === kind) && s.manageUrl)?.manageUrl
    return own || hostHref
}

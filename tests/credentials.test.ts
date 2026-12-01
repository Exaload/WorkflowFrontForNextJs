import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { CredentialSlot } from '../src/contract/api.ts'
import type { NodeManifest } from '../src/contract/manifest.ts'
import { frLabels } from '../src/labels.ts'
import { localIssues, updateNodeConfig } from '../src/model/graphOps.ts'
import { manageHref, missingAbilities, slotsForField } from '../src/model/credentials.ts'
import { graphOf, manifests, trigger } from './fixtures.ts'

const slot = (over: Partial<CredentialSlot> & Pick<CredentialSlot, 'id' | 'kind'>): CredentialSlot => ({
    label: over.id,
    abilities: [],
    usable: true,
    ...over,
})

const google = slot({ id: 'g1', kind: 'google', abilities: ['drive.read', 'gmail.read'] })
const icloud = slot({ id: 'i1', kind: 'icloud', usable: false, manageUrl: '/settings#icloud' })
const slots = [google, icloud]

describe('slotsForField', () => {
    test('keeps only the kind the field accepts', () => {
        assert.deepEqual(slotsForField({ credentialKind: 'google' }, slots).map((s) => s.id), ['g1'])
        assert.deepEqual(slotsForField({ credentialKind: 'device' }, slots), [])
    })

    test('a field without a kind accepts every slot', () => {
        assert.equal(slotsForField({}, slots).length, 2)
    })
})

describe('missingAbilities', () => {
    test('lists the needed abilities the slot lacks', () => {
        assert.deepEqual(missingAbilities({ needs: ['drive.read', 'gmail.send'] }, google), ['gmail.send'])
        assert.deepEqual(missingAbilities({ needs: ['drive.read'] }, google), [])
        assert.deepEqual(missingAbilities({}, google), [])
    })

    test('names come from the labels, unknown ones as written', () => {
        assert.equal(frLabels.abilityName('gmail.send'), 'Gmail (envoi)')
        assert.equal(frLabels.abilityName('slack.post'), 'slack (post)')
        assert.equal(frLabels.abilityName('plain'), 'plain')
    })
})

describe('manageHref', () => {
    test('a slot of the kind wins over the host link', () => {
        assert.equal(manageHref('icloud', slots, '/host'), '/settings#icloud')
        assert.equal(manageHref('google', slots, '/host'), '/host')
        assert.equal(manageHref('device', [], undefined), undefined)
    })
})

describe('unknown_credential', () => {
    const mail: NodeManifest = {
        ...trigger,
        type: 'google.mail',
        kind: 'action',
        inputs: [],
        config: [{ key: 'account', label: 'Account', kind: 'credential', credentialKind: 'google' }],
    }
    const all = [...manifests, mail]
    const base = graphOf(['a', trigger], ['b', mail])
    const found = (value: string, list: CredentialSlot[] | null) =>
        localIssues(updateNodeConfig(base, 'b', { account: value }), all, undefined, list)
            .map((i) => `${i.code}:${i.severity}:${i.nodeId}`)

    test('a stored id no longer listed is a warning', () => {
        assert.deepEqual(found('gone', slots), ['unknown_credential:warning:b'])
    })

    test('a listed id, an empty value or an unloaded list raise nothing', () => {
        assert.deepEqual(found('g1', slots), [])
        assert.deepEqual(found('', slots), [])
        assert.deepEqual(found('gone', null), [])
    })

    test('a required empty credential is missing_config', () => {
        const strict: NodeManifest = {
            ...mail,
            config: [{ key: 'account', label: 'Account', kind: 'credential', required: true }],
        }
        const g = graphOf(['a', trigger], ['b', strict])
        assert.deepEqual(localIssues(g, [...manifests, strict], undefined, slots).map((i) => i.code), ['missing_config'])
    })
})

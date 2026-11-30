import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { enLabels, frLabels, frLabelsFormal, labelsFor } from '../src/labels.ts'
import { triggerName } from '../src/react/format.ts'
import { trigger } from './fixtures.ts'

describe('labelsFor', () => {
    test('picks the set by language and address', () => {
        assert.equal(labelsFor('fr', false), frLabels)
        assert.equal(labelsFor('fr', true), frLabelsFormal)
        assert.equal(labelsFor('en', true), enLabels)
        assert.equal(labelsFor('en', false), enLabels)
    })

    test('the formal set has no informal pronoun left', () => {
        const informal = /(?<![\p{L}])(tu|ton|ta|tes|toi|Choisis|Crée|Corrige|Mets|Sélectionne)(?![\p{L}])/u
        const strings = Object.values(frLabelsFormal).filter((v): v is string => typeof v === 'string')
        strings.push(...Object.values(frLabelsFormal.capabilityNames), frLabelsFormal.versionAuthor.user)
        assert.deepEqual(strings.filter((s) => informal.test(s)), [])
        assert.ok(strings.some((s) => /vous|votre|vos/.test(s)))
        // Every informal string differs from its formal twin, the others stay shared.
        assert.notEqual(frLabelsFormal.canvasEmpty, frLabels.canvasEmpty)
        assert.equal(frLabelsFormal.addStep, frLabels.addStep)
    })
})

describe('triggerName', () => {
    test('manual and dry run get plain words, a trigger type its manifest label', () => {
        assert.equal(triggerName('manual', [], frLabels), 'à la main')
        assert.equal(triggerName('dry_run', null, frLabels), 'essai à blanc')
        assert.equal(triggerName('trigger.manual', [trigger], frLabels), 'Manual')
        assert.equal(triggerName('trigger.x', [trigger], frLabels), 'trigger.x')
        assert.equal(triggerName('trigger.manual', null, frLabels), 'trigger.manual')
    })
})

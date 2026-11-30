import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { frLabels } from '../src/labels.ts'
import { describeCron } from '../src/model/cron.ts'
import { diffGraphs } from '../src/model/diff.ts'
import { anything, graphOf, trigger } from './fixtures.ts'

const cron = (expr: string) => describeCron(expr, frLabels.cron)

describe('describeCron', () => {
    test('common shapes become sentences', () => {
        assert.equal(cron('* * * * *').text, 'Toutes les minutes')
        assert.equal(cron('*/15 * * * *').text, 'Toutes les 15 minutes')
        assert.equal(cron('0 * * * *').text, 'Toutes les heures pile')
        assert.equal(cron('30 * * * *').text, 'Toutes les heures, à la minute 30')
        assert.equal(cron('5 8 * * *').text, 'Tous les jours à 08:05')
        assert.equal(cron('0 9 * * 1-5').text, 'Chaque lundi, mardi, mercredi, jeudi et vendredi à 09:00')
        assert.equal(cron('0 9 * * 7').text, 'Chaque dimanche à 09:00')
        assert.equal(cron('0 7 15 * *').text, 'Le 15 de chaque mois à 07:00')
    })

    test('other valid expressions are custom, malformed ones invalid', () => {
        assert.deepEqual(cron('0 9 * 6 *'), { ok: true, text: frLabels.cron.custom })
        assert.deepEqual(cron('*/5 9-17 * * *'), { ok: true, text: frLabels.cron.custom })
        assert.equal(cron('0 9 * *').ok, false)
        assert.equal(cron('a b c d e').ok, false)
        assert.equal(cron('').ok, false)
    })
})

describe('diffGraphs', () => {
    const live = graphOf(['a', trigger], ['b', anything], ['c', anything])
    live.edges.push({ id: 'e1', from: { node: 'a', port: 'payload' }, to: { node: 'b', port: 'in' } })

    test('counts added, removed and changed steps and changed wires', () => {
        const draft = graphOf(['a', trigger], ['b', anything], ['d', anything])
        draft.nodes[1] = { ...(draft.nodes[1] as (typeof draft.nodes)[number]), config: { x: 1 } }
        const diff = diffGraphs(live, draft)
        assert.deepEqual(diff, { added: ['d'], removed: ['c'], changed: ['b'], wires: 1 })
    })

    test('moving a node is not a change; no live version means everything is added', () => {
        const moved = { ...live, nodes: live.nodes.map((n) => ({ ...n, position: { x: 9, y: 9 } })) }
        assert.deepEqual(diffGraphs(live, moved), { added: [], removed: [], changed: [], wires: 0 })
        assert.equal(diffGraphs(null, live).added.length, 3)
    })
})

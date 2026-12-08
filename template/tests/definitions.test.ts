import assert from 'node:assert/strict'
import { test } from 'node:test'
import { queue } from 'mimarjs/queue'
import { createTestApp } from 'mimarjs/testing'
import { greetCommand, sendGreeting } from '../src/index.ts'
import { application, env } from './setup.ts'

test("the package's definitions are registered under its name", async () => {
    const app = await createTestApp(application(), { env })
    const source = 'app.add() in the "package-skeleton" provider'
    for (const [kind, name] of [
        ['event', 'package-skeleton.greeted'],
        ['listener', 'package-skeleton.greeted'],
        ['job', 'package-skeleton.greet'],
        ['command', 'package-skeleton:greet'],
        ['workflow', 'package-skeleton.welcome'],
        ['feature', 'package-skeleton.loud-greetings'],
        ['seeder', 'package-skeleton.defaults'],
        ['tick', 'package-skeleton.heartbeat'],
    ]) {
        assert.ok(
            app.app.discovered.some((item) => item.kind === kind && item.name === name && item.source === source),
            `${kind} ${name} is registered`,
        )
    }
    assert.ok(app.app.discovered.some((item) => item.kind === 'schedule' && item.name.includes('package-skeleton.greet')))
})

test('its command runs', async () => {
    const app = await createTestApp(application(), { env })
    ;(await app.app.command(`${greetCommand.name} Ada`)).assertSuccessful().assertOutputContains('Hello, Ada!')
})

test('its job is queued, and runs', async () => {
    const app = await createTestApp(application(), { env })
    await app.app.scope(async () => {
        const queued = queue.fake()
        await sendGreeting.dispatch({ name: 'Ada' })
        queued.assertDispatched(sendGreeting, (payload) => payload.name === 'Ada')
    })
    const ran = await createTestApp(application(), { env })
    await ran.app.scope(() => sendGreeting.dispatch({ name: 'Ada' }))
})

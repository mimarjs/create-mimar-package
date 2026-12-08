import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTestApp } from 'mimarjs/testing'
import { head, html } from 'mimarjs/view'
import { application, env } from './setup.ts'

test("the package's page renders with its view, and every web response carries its header", async () => {
    const app = await createTestApp(application(), { env })
    ;(await app.get('/package-skeleton')).assertOk().assertSee('<h1>Hello, world!</h1>').assertHeader('x-package-skeleton', 'on')
    ;(await app.get('/')).assertOk().assertHeader('x-package-skeleton', 'on')
})

test('the application passes a view of its own in the options', async () => {
    const app = await createTestApp(application({ view: (data) => html`<p class="ours">${data.greeting}</p>` }), { env })
    ;(await app.get('/package-skeleton')).assertOk().assertSee('<p class="ours">Hello, world!</p>')
})

test('the application links to the package page by its handler', async () => {
    const app = await createTestApp(application(), { env })
    assert.deepEqual((await app.get('/links')).json(), { page: '/package-skeleton' })
})

test('the webhook takes the key, and answers 401 without it', async () => {
    const app = await createTestApp(application(), { env })
    const headers = { 'x-package-skeleton-key': 'test-key' }
    assert.deepEqual((await app.post('/package-skeleton/webhook', { json: {}, headers })).assertOk().json(), { received: true })
    const refused = await app.post('/package-skeleton/webhook', { json: {}, headers: { 'x-package-skeleton-key': 'wrong' } })
    assert.equal(refused.status, 401)
    assert.deepEqual(refused.json(), { message: 'The webhook did not send the key in PACKAGE_SKELETON_KEY.' })
})

test('pages start from the head defaults the package sets', async () => {
    const app = await createTestApp(application(), { env })
    assert.deepEqual(app.app.scope(() => head.data()).meta, [{ name: 'package-skeleton', content: 'on' }])
})

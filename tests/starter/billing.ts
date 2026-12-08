// The starter application's test of mimar-billing, a package create-mimar-package made with every part. starter.ts
// copies it to tests/feature/billing.test.ts after it lists BillingServiceProvider in bootstrap/app.ts and runs
// billing:install, as an application does. Each test checks one thing the package adds, in the real application.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { cache } from 'mimarjs/cache'
import { head } from 'mimarjs/view'
import { Billing, BillingItem } from 'mimar-billing'
import { users } from 'app/database/factories/user'
import { test } from 'app/tests/setup'

const env = { BILLING_KEY: 'test-key' }

test("the package's page renders, and the application's pages carry its header", { env }, async (app) => {
    ;(await app.get('/billing')).assertOk().assertSee('<h1>Hello, world!</h1>').assertHeader('x-billing', 'on')
    const user = await app.create(users)
    ;(await app.actingAs(user).get('/dashboard')).assertOk().assertInertia('Dashboard').assertHeader('x-billing', 'on')
})

test('its webhook takes the key, outside the web group, and answers 401 without it', { env }, async (app) => {
    const sent = await app.post('/billing/webhook', { json: {}, headers: { 'x-billing-key': 'test-key' } })
    assert.deepEqual(sent.assertOk().json(), { received: true })
    const refused = await app.post('/billing/webhook', { json: {}, headers: { 'x-billing-key': 'wrong' } })
    assert.equal(refused.status, 401)
    assert.deepEqual(refused.json(), { message: 'The webhook did not send the key in BILLING_KEY.' })
})

test("pages start from the package's head defaults", { env }, () => {
    assert.ok(head.data().meta?.some((meta) => 'name' in meta && meta.name === 'billing' && meta.content === 'on'))
})

test("its migrations run with the application's", { env }, async (app) => {
    await BillingItem.create({ name: 'first' })
    await app.assertDatabaseHas(BillingItem, { name: 'first' })
})

test('its command runs, and its definitions are listed under its name', { env }, async (app) => {
    ;(await app.app.command('billing:greet Ada')).assertSuccessful().assertOutputContains('Hello, Ada!')
    const source = 'app.add() in the "billing" provider'
    for (const [kind, name] of [
        ['event', 'billing.greeted'],
        ['job', 'billing.greet'],
        ['workflow', 'billing.welcome'],
        ['seeder', 'billing.defaults'],
        ['tick', 'billing.heartbeat'],
    ]) {
        assert.ok(
            app.app.discovered.some((item) => item.kind === kind && item.name === name && item.source === source),
            `${kind} ${name} is registered`,
        )
    }
})

test('CACHE_STORE=billing makes its store the application cache', { env: { ...env, CACHE_STORE: 'billing' } }, async () => {
    await cache.put('greeting', 'hello', '1 hour')
    assert.equal(await cache.get('greeting'), 'hello')
})

test('its frontend files are served under /vendor/billing/', { env }, async (app) => {
    const css = (await app.get('/vendor/billing/billing.css')).assertOk()
    assert.match(css.headers.get('content-type') ?? '', /^text\/css/)
})

class Down extends Billing {
    override async ping() {
        return false
    }
}

test("its check joins the application's health route", { env }, async (app) => {
    ;(await app.get('/up')).assertOk()
})

test('the health route fails when the check does', {
    env,
    register: (registrar) => registrar.instance(Billing, new Down('', 'Hello')),
}, async (app) => {
    const response = await app.get('/up')
    assert.equal(response.status, 503)
    assert.match(response.text, /billing/)
})

test('mimar about has a section for it', { env }, async (app) => {
    const about = (await app.app.command('about --json')).assertSuccessful()
    assert.deepEqual(JSON.parse(about.output).billing, { key: 'set' })
})

test('billing:install copied its page into the application', () => {
    assert.ok(existsSync(new URL('../../resources/js/pages/Billing/Greeting.tsx', import.meta.url)))
})

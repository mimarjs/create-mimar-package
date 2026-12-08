import assert from 'node:assert/strict'
import { test } from 'node:test'
import { config } from 'mimarjs'
import { createTestApp } from 'mimarjs/testing'
import { PackageSkeleton, packageSkeletonConfig } from '../src/index.ts'
import { application, env } from './setup.ts'

test('the configuration comes from the environment, and the service from the container', async () => {
    const app = await createTestApp(application(), { env: { ...env, PACKAGE_SKELETON_GREETING: 'Welcome' } })
    app.app.scope(() => {
        assert.equal(config(packageSkeletonConfig).greeting, 'Welcome')
        assert.equal(app.app.resolve(PackageSkeleton).greet('Ada'), 'Welcome, Ada!')
    })
})

test('a test replaces the service with its own', async () => {
    const app = await createTestApp(application(), {
        env,
        register: (registrar) => registrar.instance(PackageSkeleton, new PackageSkeleton('fake', 'Hi')),
    })
    assert.equal(app.app.resolve(PackageSkeleton).greet('Ada'), 'Hi, Ada!')
})

test('mimar about has a section for the package', async () => {
    const app = await createTestApp(application(), { env })
    const about = (await app.app.command('about --json')).assertSuccessful()
    assert.deepEqual(JSON.parse(about.output).packageSkeleton, { key: 'set' })
})

test('in production, a missing key stops startup and names the provider', async () => {
    await assert.rejects(createTestApp(application(), { env: { ...env, APP_ENV: 'production', PACKAGE_SKELETON_KEY: '' } }), {
        message: /The "package-skeleton" provider failed in boot\(\): PACKAGE_SKELETON_KEY is not set\./,
    })
})

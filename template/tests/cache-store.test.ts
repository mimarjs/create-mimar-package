import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cache } from 'mimarjs/cache'
import { createTestApp } from 'mimarjs/testing'
import { testCacheStore } from 'mimarjs/testing/conformance'
import { packageSkeletonCacheStore } from '../src/index.ts'
import { application, env } from './setup.ts'

// The tests every cache store passes, the framework's own included. Set shared to true for a store that several
// servers share, such as one on a network service.
testCacheStore('package-skeleton', packageSkeletonCacheStore, { shared: false })

test('CACHE_STORE=package-skeleton makes it the application cache', async () => {
    const app = await createTestApp(application(), { env: { ...env, CACHE_STORE: 'package-skeleton' } })
    await app.app.scope(async () => {
        await cache.put('greeting', 'hello', '1 hour')
        assert.equal(await cache.get('greeting'), 'hello')
    })
})

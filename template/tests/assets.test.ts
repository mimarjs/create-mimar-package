import assert from 'node:assert/strict'
import { test } from 'node:test'
import { vendorAsset } from 'mimarjs/routing'
import { createTestApp } from 'mimarjs/testing'
import { application, env } from './setup.ts'

test("the package's frontend files are served under /vendor/package-skeleton/, with a hashed link", async () => {
    const app = await createTestApp(application(), { env })
    const css = (await app.get('/vendor/package-skeleton/package-skeleton.css')).assertOk()
    assert.match(css.headers.get('content-type') ?? '', /^text\/css/)
    const link = app.app.scope(() => vendorAsset('package-skeleton', 'package-skeleton.css'))
    assert.match(link, /^\/vendor\/package-skeleton\/package-skeleton\.css\?id=[0-9a-f]{16}$/)
    ;(await app.get(link)).assertOk().assertHeader('cache-control', 'public, max-age=31536000, immutable')
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTestApp } from 'mimarjs/testing'
import { PackageSkeleton } from '../src/index.ts'
import { application, env } from './setup.ts'

test("the package's check joins the application's health route", async () => {
    const app = await createTestApp(application(), { env })
    ;(await app.get('/up')).assertOk()

    class Down extends PackageSkeleton {
        override async ping() {
            return false
        }
    }
    const down = await createTestApp(application(), {
        env,
        register: (registrar) => registrar.instance(PackageSkeleton, new Down('', 'Hello')),
    })
    const response = await down.get('/up')
    assert.equal(response.status, 503)
    assert.match(response.text, /package-skeleton/)
})

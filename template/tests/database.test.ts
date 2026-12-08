import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTestApp } from 'mimarjs/testing'
import { PackageSkeletonItem } from '../src/index.ts'
import { application, env } from './setup.ts'

test("the package's migrations run with the application's, in the order of their names", async () => {
    const app = await createTestApp(application(), { env })
    const output = (await app.app.command('migrate --force')).assertSuccessful().output
    const order = ['create_users_table', 'create_package_skeleton_items_table'].map((migration) => output.indexOf(migration))
    assert.ok(order[0]! !== -1 && order[1]! > order[0]!, output)

    await app.app.scope(() => PackageSkeletonItem.create({ name: 'first' }))
    await app.assertDatabaseHas(PackageSkeletonItem, { name: 'first' })
})

import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { Application } from 'mimarjs'
import { createTestApp } from 'mimarjs/testing'
import { packageSkeleton } from '../src/index.ts'
import { env } from './setup.ts'

const folder = mkdtempSync(join(tmpdir(), 'package-skeleton-install-'))
after(() => rmSync(folder, { recursive: true, force: true }))

test('the install command copies the pages into the application once', async () => {
    // An empty application in a temporary folder, since the command writes into it.
    const app = await createTestApp(Application.configure({ basePath: folder }).withProviders([packageSkeleton()]).create(), { env })
    const first = (await app.app.command('package-skeleton:install')).assertSuccessful()
    assert.match(first.output, /Created resources\/js\/pages\/PackageSkeleton\/Greeting\.tsx/)
    assert.ok(existsSync(join(folder, 'resources', 'js', 'pages', 'PackageSkeleton', 'Greeting.tsx')))
    const again = await app.app.command('package-skeleton:install')
    assert.equal(again.exitCode, 1, 'it refuses to replace the pages without --force')
})

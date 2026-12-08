// The command from start to end, writing real files, with the package manager and Git recorded instead of run
// (tests/generated.test.ts checks, types, tests and builds what it writes).
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { partNames } from '../src/parts.ts'
import type { Prompter } from '../src/prompt.ts'
import { create, temporary } from './support.ts'

/** Every file under a folder, relative to it. */
function filesIn(root: string, folder = ''): string[] {
    return readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => {
        const path = folder === '' ? entry.name : `${folder}/${entry.name}`
        return entry.isDirectory() ? filesIn(root, path) : [path]
    })
}

const read = (root: string, path: string) => readFileSync(join(root, path), 'utf8')
const notInside = (line: string) => (line.startsWith('git rev-parse') ? 128 : 0)

describe('create-mimar-package', () => {
    test('writes the package with every part, installs it and makes a repository', async () => {
        const cwd = temporary()
        const session = await create(['mimar-billing'], cwd, {
            answer: notInside,
            output: (line) => (line === 'git config user.name' ? 'Ada Lovelace\n' : ''),
        })
        assert.equal(session.code, 0, session.err)
        const root = join(cwd, 'mimar-billing')
        assert.deepEqual(session.calls, [
            'git config user.name',
            'npm install',
            'git rev-parse --is-inside-work-tree',
            'git init --quiet',
            'git add --all',
            'git commit --quiet --message Create the package',
        ])
        assert.match(session.out, /Writing BillingServiceProvider \(the provider "billing"\), with every part/)
        assert.match(session.out, /Done\. The package is in mimar-billing\. Next:\n\n {2}cd mimar-billing\n {2}npm run test\n/)

        const files = filesIn(root)
        for (const file of [
            '.gitignore',
            'LICENSE',
            'README.md',
            'package.json',
            'assets/billing.css',
            'pages/Greeting.tsx',
            'src/billing.ts',
            'src/database/migrations/2026_12_09_141500_create_billing_items_table.ts',
            'src/provider.ts',
            'tests/fixture/database/migrations/0001_01_01_000000_create_users_table.ts',
            'tests/cache-store.test.ts',
        ]) {
            assert.ok(files.includes(file), `${file} is written`)
        }
        const provider = read(root, 'src/provider.ts')
        assert.match(provider, /export function billing\(options: BillingOptions = \{\}\): Provider \{/)
        assert.match(provider, /export const BillingServiceProvider = billing\(\)/)
        assert.match(provider, /name: 'billing',/)
        assert.match(read(root, 'src/config.ts'), /env\.string\('BILLING_KEY', ''\)/)
        assert.match(read(root, 'LICENSE'), /^Copyright \(c\) 2026 Ada Lovelace$/m)
        assert.match(read(root, 'README.md'), /npm install \.\.\/mimar-billing\/mimar-billing-0\.1\.0\.tgz/)

        const manifest = JSON.parse(read(root, 'package.json'))
        assert.equal(manifest.name, 'mimar-billing')
        assert.deepEqual(manifest.files, ['dist', 'assets', 'pages'])
        assert.deepEqual(manifest.exports, { '.': { types: './dist/index.d.ts', default: './dist/index.js' } })
        assert.equal(manifest.peerDependencies.mimarjs, manifest.devDependencies.mimarjs)

        for (const file of files) {
            const content = read(root, file)
            assert.doesNotMatch(
                content,
                /#if |#endif|skeleton|PACKAGE_|LICENSE_(?:YEAR|HOLDER)/i,
                `${file} has nothing of the template left`,
            )
        }
    })

    test('a scoped name is the npm name, and its last part the folder', async () => {
        const cwd = temporary()
        const session = await create(['@acme/mimar-stripe-billing', '--no-install', '--no-git'], cwd)
        assert.equal(session.code, 0, session.err)
        const root = join(cwd, 'mimar-stripe-billing')
        assert.equal(JSON.parse(read(root, 'package.json')).name, '@acme/mimar-stripe-billing')
        assert.match(read(root, 'src/provider.ts'), /export const StripeBillingServiceProvider = stripeBilling\(\)/)
        assert.match(read(root, 'src/provider.ts'), /name: 'stripe-billing',/)
        assert.match(read(root, 'README.md'), /npm install @acme\/mimar-stripe-billing\n/)
        assert.match(read(root, 'README.md'), /npm install \.\.\/mimar-stripe-billing\/acme-mimar-stripe-billing-0\.1\.0\.tgz/)
        assert.match(read(root, 'LICENSE'), /^Copyright \(c\) 2026 The @acme\/mimar-stripe-billing authors$/m)
        assert.deepEqual(session.calls, ['git config user.name'])
        assert.match(session.out, / {2}cd mimar-stripe-billing\n {2}npm install\n {2}npm run test\n/)
    })

    test('--with none writes the provider, its configuration and its service only', async () => {
        const cwd = temporary()
        const session = await create(['mimar-sms', '--with', 'none', '--no-install', '--no-git'], cwd)
        assert.equal(session.code, 0, session.err)
        const root = join(cwd, 'mimar-sms')
        assert.deepEqual(filesIn(root).sort(), [
            '.gitignore',
            'LICENSE',
            'README.md',
            'package.json',
            'src/config.ts',
            'src/index.ts',
            'src/provider.ts',
            'src/sms.ts',
            'tests/fixture/routes/web.ts',
            'tests/provider.test.ts',
            'tests/setup.ts',
            'tsconfig.build.json',
            'tsconfig.json',
        ])
        assert.match(read(root, 'src/provider.ts'), /export interface SmsOptions \{\}/)
        assert.doesNotMatch(read(root, 'src/provider.ts'), /routing|migrations|cache\(\)/)
        assert.deepEqual(JSON.parse(read(root, 'package.json')).files, ['dist'])
        assert.match(session.out, /Writing SmsServiceProvider \(the provider "sms"\)\n/)
    })

    test('--with names the parts, and --provider the provider', async () => {
        const cwd = temporary()
        const session = await create(['mimar-search', '--with', 'driver,health', '--provider', 'finder', '--no-install', '--no-git'], cwd)
        assert.equal(session.code, 0, session.err)
        const root = join(cwd, 'mimar-search')
        assert.ok(existsSync(join(root, 'src/cache-store.ts')))
        assert.ok(existsSync(join(root, 'src/health.ts')))
        assert.ok(!existsSync(join(root, 'src/http.ts')))
        assert.match(read(root, 'src/provider.ts'), /app\.cache\(\)\.extend\('finder', finderCacheStore\)/)
        assert.match(session.out, /, with driver, health\n/)
    })

    test('--mimar names a packed framework by its path from the package', async () => {
        const cwd = temporary()
        writeFileSync(join(cwd, 'mimarjs-0.0.1.tgz'), '')
        await create(['mimar-billing', '--mimar', 'mimarjs-0.0.1.tgz', '--no-install', '--no-git'], cwd)
        assert.equal(JSON.parse(read(join(cwd, 'mimar-billing'), 'package.json')).devDependencies.mimarjs, 'file:../mimarjs-0.0.1.tgz')
    })

    test('asks for the name and the parts in a terminal', async () => {
        const cwd = temporary()
        const asked: string[] = []
        const prompter: Prompter = {
            text: async (question) => (asked.push(question), 'mimar-metrics'),
            multiselect: async <T>(question: string, choices: readonly { value: T }[], fallback: readonly T[]) => {
                asked.push(question)
                assert.deepEqual(fallback, partNames, 'every part starts chosen')
                return choices.slice(0, 1).map((choice) => choice.value)
            },
        }
        const session = await create(['--no-install', '--no-git'], cwd, { prompter, interactive: true })
        assert.equal(session.code, 0, session.err)
        assert.deepEqual(asked, [
            'What is the package called on npm?',
            'What does the package bring, besides its provider, configuration and service?',
        ])
        assert.ok(existsSync(join(cwd, 'mimar-metrics', 'src', 'http.ts')))
        assert.ok(!existsSync(join(cwd, 'mimar-metrics', 'src', 'models.ts')))
    })

    test('a failed install says what to run, and the exit code says it failed', async () => {
        const cwd = temporary()
        const failed = await create(['mimar-billing', '--no-git', '--pm', 'pnpm'], cwd, {
            answer: (line) => (line === 'pnpm install' ? 1 : 0),
        })
        assert.equal(failed.code, 1)
        assert.match(failed.out, /! pnpm install failed \(exit code 1\); its output is above\./)
        assert.match(failed.out, / {2}cd mimar-billing\n {2}pnpm install\n {2}pnpm test\n/)
        const missing = await create(['mimar-sms', '--no-git', '--pm', 'bun'], cwd, {
            answer: (line) => (line === 'bun install' ? 127 : 0),
        })
        assert.match(missing.out, /! bun is not installed, so the dependencies are not either\./)
    })

    test('what cannot be made says why', async () => {
        const cwd = temporary()
        mkdirSync(join(cwd, 'mimar-full'))
        writeFileSync(join(cwd, 'mimar-full', 'notes.md'), '')
        const full = await create(['mimar-full'], cwd)
        assert.equal(full.code, 1)
        assert.equal(full.err, 'Error: mimar-full is not empty (it holds notes.md). Choose a new folder.\n')
        assert.match((await create(['Mimar Billing'], cwd)).err, /"Mimar Billing" cannot name an npm package/)
        assert.match((await create(['mimar-config'], cwd)).err, /would make the function config\(\)/)
        assert.equal((await create([], cwd)).err, 'Error: Name the package: npx create-mimar-package@latest mimar-billing\n')
        assert.deepEqual(readdirSync(cwd), ['mimar-full'], 'nothing is written')
    })

    test('--help, --version and a wrong flag', async () => {
        const cwd = temporary()
        assert.match((await create(['--help'], cwd)).out, /^Create a package for Mimar applications\./)
        assert.match((await create(['--version'], cwd)).out, /^create-mimar-package \d+\.\d+\.\d+/)
        const wrong = await create(['--with', 'views'], cwd)
        assert.equal(wrong.code, 2)
        assert.match(wrong.err, /--with takes http, database/)
    })
})

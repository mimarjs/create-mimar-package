// A package made with every part works in the starter application, end to end and as npm publishes both: this
// project packed and run with npm exec makes mimar-billing, whose own checks and tests pass and which packs; the starter
// installs the packed framework and the packed package, lists BillingServiceProvider in bootstrap/app.ts and runs
// billing:install, as its README says; then the starter's checks, its tests with billing.ts among them, and its build
// pass. Build this project first (pnpm build), and set:
//
//   MIMAR_TARBALL  the framework packed with pnpm pack, which the package and the starter both install
//   MIMAR_STARTER  a checkout of the starter application, mimarjs/mimar
//
//   node tests/starter/starter.ts
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, relative, resolve } from 'node:path'
import { run } from '../../src/package-manager.ts'

const root = resolve(import.meta.dirname, '..', '..')
const tarball = required('MIMAR_TARBALL', 'the framework packed with pnpm pack')
const starter = required('MIMAR_STARTER', 'a checkout of the starter application')
assert.ok(existsSync(join(root, 'dist', 'main.js')), 'create-mimar-package is built: run pnpm build first')

const work = realpathSync(mkdtempSync(join(tmpdir(), 'create-mimar-package-starter-')))
process.on('exit', (code) => {
    if (code === 0) rmSync(work, { recursive: true, force: true, maxRetries: 5 })
    else console.error(`The folders are kept in ${work}.`)
})

/** The value of an environment variable naming a file or folder, which exists. */
function required(name: string, what: string): string {
    const value = process.env[name]
    assert.ok(value !== undefined && value !== '', `Set ${name} to ${what}.`)
    assert.ok(existsSync(value), `${name} is ${value}, which does not exist.`)
    return realpathSync(value)
}

/** Runs a command in `cwd`, printing its output; fails when it fails. */
async function step(cwd: string, command: string, ...args: string[]): Promise<void> {
    console.log(`\n> ${command} ${args.join(' ')}  (in ${cwd.startsWith(work) ? relative(work, cwd) || '.' : cwd})`)
    const { code } = await run(command, args, { cwd })
    assert.equal(code, 0, `${command} ${args.join(' ')} exited with ${code}`)
}

/** The one file in `folder` whose name ends in `.tgz`. */
function packed(folder: string): string {
    const found = readdirSync(folder).filter((file) => file.endsWith('.tgz'))
    assert.equal(found.length, 1, `one .tgz in ${folder}: ${found.join(', ')}`)
    return join(folder, found[0]!)
}

// create-mimar-package, as npm publishes it and npm create runs it.
await step(root, 'npm', 'pack', '--ignore-scripts', '--pack-destination', work)
const command = packed(work)
await step(
    work,
    'npm',
    'exec',
    '--yes',
    `--package=${command}`,
    '--',
    'create-mimar-package',
    'mimar-billing',
    '--with',
    'all',
    '--mimar',
    tarball,
    '--no-interaction',
    '--no-git',
)

// The package's own checks and tests, then its tarball, as npm publish would make it.
const billing = join(work, 'mimar-billing')
await step(billing, 'npm', 'run', 'check')
await step(billing, 'npm', 'test')
await step(billing, 'npm', 'pack')
const library = packed(billing)

// The starter, without what a checkout may hold besides its files.
const app = join(work, 'app')
const skipped = new Set(['.git', 'node_modules', '.env', '.mimar', 'build', 'database.sqlite'])
cpSync(starter, app, { recursive: true, filter: (source) => !skipped.has(basename(source)) })
await step(app, 'npm', 'pkg', 'set', `dependencies.mimarjs=file:${relative(app, tarball).replaceAll('\\', '/')}`)
await step(app, 'npm', 'install', '--no-fund', '--no-audit')
await step(app, 'npm', 'install', '--no-fund', '--no-audit', library)
cpSync(join(app, '.env.example'), join(app, '.env'))
await step(app, 'npx', 'mimar', 'key:generate')

// What the package's README tells an application to do.
const bootstrap = join(app, 'bootstrap', 'app.ts')
const before = readFileSync(bootstrap, 'utf8')
const after = before
    .replace(
        "import { Application } from 'mimarjs'\n",
        "import { Application } from 'mimarjs'\nimport { BillingServiceProvider } from 'mimar-billing'\n",
    )
    .replace('.withProviders([AppServiceProvider])', '.withProviders([BillingServiceProvider, AppServiceProvider])')
assert.equal(
    after.split('BillingServiceProvider').length,
    3,
    'bootstrap/app.ts imports mimarjs and lists withProviders([AppServiceProvider])',
)
writeFileSync(bootstrap, after)
await step(app, 'npx', 'mimar', 'billing:install')
cpSync(join(import.meta.dirname, 'billing.ts'), join(app, 'tests', 'feature', 'billing.test.ts'))

// The starter's own checks, its tests with the package's among them, and its build.
await step(app, 'npm', 'run', 'check')
await step(app, 'npm', 'test')
await step(app, 'npm', 'run', 'build')
console.log('\nmimar-billing works in the starter application.')

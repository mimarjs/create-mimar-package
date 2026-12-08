// What the command writes works: packages with every part, with none, and with each part alone are type-checked,
// tested and built, against the framework checkout in MIMAR_FRAMEWORK (built with pnpm build). The template uses the
// framework's newest API, so it is checked against the framework's code rather than its last release.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, realpathSync, symlinkSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, test } from 'node:test'
import { generate, mimarRange, templateNames, write } from '../src/generate.ts'
import { namesFor } from '../src/names.ts'
import { type PartName, partNames } from '../src/parts.ts'
import { now, temporary } from './support.ts'

const framework = process.env.MIMAR_FRAMEWORK === undefined ? undefined : resolve(process.env.MIMAR_FRAMEWORK)
const skip = framework === undefined ? 'set MIMAR_FRAMEWORK to a framework checkout built with pnpm build' : false
const tsc = join(realpathSync(join(import.meta.dirname, '..', 'node_modules', 'typescript')), 'bin', 'tsc')
const nodeTypes = realpathSync(join(import.meta.dirname, '..', 'node_modules', '@types', 'node'))

/** Runs Node with `args` in `cwd`; fails with its output when it fails. */
function node(args: readonly string[], cwd: string): Promise<string> {
    const env = { ...process.env }
    // Without this the inner test runner would report to this one instead of printing.
    delete env.NODE_TEST_CONTEXT
    return new Promise((done, fail) => {
        const child = spawn(process.execPath, args, { cwd, env, stdio: 'pipe' })
        let output = ''
        child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()))
        child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()))
        child.on('close', (code) =>
            code === 0 ? done(output) : fail(new Error(`node ${args.join(' ')} in ${cwd} exited with ${code}:\n${output}`)),
        )
    })
}

/** Writes a package and links its dependencies: the framework checkout, and this project's Node types. */
function made(npm: string, chosen: readonly PartName[]): string {
    const root = join(temporary('create-mimar-package-generated-'), 'package')
    write(
        root,
        generate({
            names: namesFor(npm, undefined, templateNames()),
            parts: new Set(chosen),
            folder: 'package',
            mimar: mimarRange,
            holder: 'Test',
            now,
        }),
    )
    mkdirSync(join(root, 'node_modules', '@types'), { recursive: true })
    symlinkSync(framework!, join(root, 'node_modules', 'mimarjs'), 'junction')
    symlinkSync(nodeTypes, join(root, 'node_modules', '@types', 'node'), 'junction')
    return root
}

const variants: { npm: string; parts: readonly PartName[] }[] = [
    { npm: '@acme/mimar-stripe-billing', parts: partNames },
    { npm: 'mimar-sms', parts: [] },
    ...partNames.map((part) => ({ npm: `mimar-only-${part}`, parts: [part] })),
]

describe('the packages it writes', { skip, concurrency: true }, () => {
    test('the peer dependency admits the framework checked here', () => {
        assert.ok(existsSync(join(framework!, 'dist', 'index.js')), `${framework} is built: run pnpm build there`)
        const { version } = JSON.parse(readFileSync(join(framework!, 'package.json'), 'utf8')) as { version: string }
        assert.equal(mimarRange, `~${version}`, 'mimarRange names the version of mimarjs the template is written for')
    })

    for (const variant of variants) {
        const label =
            variant.parts.length === partNames.length ? 'every part' : variant.parts.length === 0 ? 'no part' : variant.parts.join(', ')
        test(`${variant.npm}, with ${label}: its types check, its tests pass, and it builds`, async () => {
            const root = made(variant.npm, variant.parts)
            await node([tsc, '--noEmit', '-p', 'tsconfig.json'], root)
            const output = await node(['--test', 'tests/**/*.test.ts'], root)
            assert.match(output, /^ℹ fail 0$/m, output)
            await node([tsc, '-p', 'tsconfig.build.json'], root)
            for (const file of ['index.js', 'index.d.ts', 'provider.js', 'provider.d.ts']) {
                assert.ok(existsSync(join(root, 'dist', file)), `dist/${file} is built`)
            }
            assert.ok(!existsSync(join(root, 'dist', 'tests')), 'the tests are not published')
            if (variant.parts.includes('database')) {
                const migrations = join(root, 'dist', 'database', 'migrations')
                assert.ok(existsSync(migrations), 'the migrations are compiled beside the code')
            }
        })
    }
})

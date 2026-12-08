import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { parseOptions } from '../src/options.ts'
import { partNames } from '../src/parts.ts'

describe('options', () => {
    test('the defaults', () => {
        assert.deepEqual(parseOptions(['mimar-billing']), {
            folder: 'mimar-billing',
            name: undefined,
            provider: undefined,
            parts: undefined,
            packageManager: undefined,
            git: true,
            install: true,
            interaction: true,
            mimar: undefined,
            help: false,
            version: false,
        })
    })

    test('the flags', () => {
        const options = parseOptions([
            'billing',
            '--name',
            '@acme/mimar-billing',
            '--provider',
            'pay',
            '--with',
            'http, driver',
            '--pm',
            'pnpm',
            '--no-install',
            '--no-git',
            '-n',
            '--mimar',
            '../mimarjs-0.0.1.tgz',
        ])
        assert.equal(options.name, '@acme/mimar-billing')
        assert.equal(options.provider, 'pay')
        assert.deepEqual(options.parts, ['http', 'driver'])
        assert.equal(options.packageManager, 'pnpm')
        assert.equal(options.install, false)
        assert.equal(options.git, false)
        assert.equal(options.interaction, false)
        assert.equal(options.mimar, '../mimarjs-0.0.1.tgz')
    })

    test('--with all and --with none', () => {
        assert.deepEqual(parseOptions(['--with', 'all']).parts, partNames)
        assert.deepEqual(parseOptions(['--with', 'none']).parts, [])
        assert.deepEqual(parseOptions(['--with', 'pages,http']).parts, ['http', 'pages'], 'in the order of the parts')
    })

    test('what cannot be used says so', () => {
        assert.throws(() => parseOptions(['--with', 'views']), {
            name: 'UsageError',
            message: `--with takes ${partNames.join(', ')} (separated by commas), all or none, not "views".`,
        })
        assert.throws(() => parseOptions(['--pm', 'pip']), { message: '--pm takes npm, pnpm, yarn, bun, not "pip".' })
        assert.throws(() => parseOptions(['a', 'b']), { message: 'Give one folder, not 2: a b.' })
        assert.throws(() => parseOptions(['--db', 'sqlite']), {
            message: /^Unknown option '--db'\. Run create-mimar-package --help for the flags\.$/,
        })
    })
})

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { declaredIn, templateNames } from '../src/generate.ts'
import { NameError, namesFor, providerNameFor } from '../src/names.ts'

describe('names', () => {
    test("the provider's name comes from the npm name, without its scope and mimar-", () => {
        assert.equal(providerNameFor('mimar-billing'), 'billing')
        assert.equal(providerNameFor('@acme/mimar-stripe-billing'), 'stripe-billing')
        assert.equal(providerNameFor('billing-mimar'), 'billing')
        assert.equal(providerNameFor('mimarjs-search'), 'search')
        assert.equal(providerNameFor('acme.search_engine'), 'acme-search-engine')
    })

    test('every spelling the code needs', () => {
        assert.deepEqual(namesFor('@acme/mimar-stripe-billing'), {
            npm: '@acme/mimar-stripe-billing',
            kebab: 'stripe-billing',
            camel: 'stripeBilling',
            pascal: 'StripeBilling',
            snake: 'stripe_billing',
            upper: 'STRIPE_BILLING',
            title: 'Stripe Billing',
        })
        assert.equal(namesFor('mimar-billing', 'payments2').pascal, 'Payments2')
    })

    test('a name npm refuses, or one the code cannot be written with, says what to do', () => {
        assert.throws(() => namesFor('Mimar Billing'), {
            name: 'NameError',
            message:
                '"Mimar Billing" cannot name an npm package: use lower-case letters, digits, "-", "." and "_", optionally after a scope (@acme/mimar-billing).',
        })
        assert.throws(() => namesFor('mimar-2fa'), {
            message:
                '"2fa" cannot name the provider: use lower-case words of letters and digits joined by "-", starting with a letter, such as billing or stripe-billing. Choose one with --provider.',
        })
        assert.throws(() => namesFor('mimar-config', undefined, new Set(['config'])), {
            message:
                'The provider\'s name "config" would make the function config(), a name the package\'s code already uses. Choose another with --provider, such as config-kit.',
        })
        assert.throws(() => namesFor('mimar-delete'), {
            name: NameError.name,
            message: /would make the function delete\(\), a name JavaScript reserves\./,
        })
        assert.throws(() => namesFor('mimar-model', undefined, new Set(['Model'])), { message: /would make the class Model,/ })
    })

    test("a provider's name that would make a name the package's code declares is refused", () => {
        const names = templateNames()
        for (const name of ['config', 'cache', 'resolve', 'Application', 'Model', 'webhook', 'assert', 'request']) {
            assert.ok(names.has(name), `${name} is among the template's names`)
        }
        assert.ok(![...names].some((name) => /skeleton/i.test(name)), "the template's own names are left out")
        assert.throws(() => namesFor('mimar-cache', undefined, names), {
            message: /would make the function cache\(\), a name the package's code/,
        })
        assert.equal(namesFor('mimar-billing', undefined, names).camel, 'billing')
    })

    test('declarations are found in imports, declarations, destructuring and parameters', () => {
        const source = [
            "import assert from 'node:assert/strict'",
            "import { a, type B, c as d } from 'x'",
            'const e = 1',
            '    let f = 2',
            'export class G {}',
            'for (const [h, i] of list) {}',
            'const { j, k } = value',
            'const m = async (n, { o }: { o: string }) => n',
            'function p(q: string, r = 1) {}',
            '    method(s, t) {',
        ].join('\n')
        const found = new Set(declaredIn(source))
        const missing = 'assert a B d e f G h i j k m n o p q r s t'.split(' ').filter((name) => !found.has(name))
        assert.deepEqual(missing, [])
    })
})

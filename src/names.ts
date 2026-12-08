// The names a package is written with: its npm name, and its provider's name in each spelling the code needs. The
// provider's name `stripe-billing` makes `StripeBillingServiceProvider`, the options function `stripeBilling()`, the
// configuration section `stripeBillingConfig`, the variables `STRIPE_BILLING_*` and the table `stripe_billing_items`.

export interface Names {
    /** The npm name: `mimar-stripe-billing` or `@acme/mimar-stripe-billing`. */
    readonly npm: string
    /** The provider's name, also its folder under /vendor/ and the prefix of its commands: `stripe-billing`. */
    readonly kebab: string
    readonly camel: string
    readonly pascal: string
    readonly snake: string
    readonly upper: string
    /** For people: `Stripe Billing`. */
    readonly title: string
}

export class NameError extends Error {
    override readonly name = 'NameError'
}

const npmName = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/
const providerName = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

/** Words JavaScript reserves, or that a module cannot declare: a provider's name must not make one. */
const reserved = new Set(
    (
        'arguments await break case catch class const continue debugger default delete do else enum eval export extends false ' +
        'finally for function if implements import in instanceof interface let new null package private protected public ' +
        'return static super switch this throw true try typeof var void while with yield'
    ).split(' '),
)

/** Refuses a name npm would refuse. */
export function checkNpmName(name: string): void {
    if (name.length > 214 || !npmName.test(name)) {
        throw new NameError(
            `"${name}" cannot name an npm package: use lower-case letters, digits, "-", "." and "_", optionally after a scope (@acme/mimar-billing).`,
        )
    }
}

/** The provider's name a package name suggests: `@acme/mimar-stripe-billing` is `stripe-billing`. */
export function providerNameFor(npm: string): string {
    return npm
        .replace(/^@[^/]+\//, '')
        .replace(/^mimar(?:js)?-/, '')
        .replace(/-mimar(?:js)?$/, '')
        .replace(/[._~]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
}

/**
 * Every spelling of the package's names, or an error that says which name to choose instead. `taken` holds the names
 * the package's code declares, which the provider's function and class must not take: a provider named `config` would
 * make an options function `config()` beside the framework's.
 */
export function namesFor(npm: string, provider: string = providerNameFor(npm), taken: ReadonlySet<string> = new Set()): Names {
    checkNpmName(npm)
    if (!providerName.test(provider)) {
        throw new NameError(
            `"${provider}" cannot name the provider: use lower-case words of letters and digits joined by "-", starting with a letter, such as billing or stripe-billing. Choose one with --provider.`,
        )
    }
    const words = provider.split('-')
    const capital = (word: string) => word[0]!.toUpperCase() + word.slice(1)
    const camel = words[0] + words.slice(1).map(capital).join('')
    const pascal = words.map(capital).join('')
    if (reserved.has(camel) || taken.has(camel) || taken.has(pascal)) {
        const made = reserved.has(camel) || taken.has(camel) ? `the function ${camel}()` : `the class ${pascal}`
        throw new NameError(
            `The provider's name "${provider}" would make ${made}, a name ${reserved.has(camel) ? 'JavaScript reserves' : "the package's code already uses"}. Choose another with --provider, such as ${provider}-kit.`,
        )
    }
    return {
        npm,
        kebab: provider,
        camel,
        pascal,
        snake: words.join('_'),
        upper: words.join('_').toUpperCase(),
        title: words.map(capital).join(' '),
    }
}

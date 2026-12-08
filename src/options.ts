// The command line: `create-mimar-package [folder] [flags]`.
import { parseArgs } from 'node:util'
import { type PackageManager, packageManagers } from './package-manager.ts'
import { type PartName, partNames } from './parts.ts'

export interface Options {
    readonly folder: string | undefined
    /** The npm name, when it is not the folder's. */
    readonly name: string | undefined
    readonly provider: string | undefined
    /** The parts to write, when --with chose them. */
    readonly parts: readonly PartName[] | undefined
    readonly packageManager: PackageManager | undefined
    readonly git: boolean
    readonly install: boolean
    readonly interaction: boolean
    readonly mimar: string | undefined
    readonly help: boolean
    readonly version: boolean
}

export class UsageError extends Error {
    override readonly name = 'UsageError'
}

export const help = `Create a package for Mimar applications.

Usage: npx create-mimar-package@latest [folder] [flags]
       npm create mimar-package@latest [folder] -- [flags]
       pnpm create mimar-package [folder] [flags]   (also yarn create, bun create)

The folder names the package on npm: mimar-billing. A scoped name, such as @acme/mimar-billing, makes the folder
mimar-billing.

  --name <name>        The npm name, when it is not the folder's
  --provider <name>    The provider's name (the default is the npm name without its scope and mimar-: billing)
  --with <parts>       What the package contributes besides its provider, configuration and service, separated by
                       commas: ${partNames.join(', ')}; or all (the default) or none
  --pm <name>          Install with ${packageManagers.join(', ')} (the default is the one running this)
  --no-install         Leave the dependencies uninstalled
  --no-git             Make no Git repository
  --no-interaction     Ask nothing: every question takes its default

For testing unreleased versions:
  --mimar <spec>       The mimarjs dev dependency: a version, or a packed framework (mimarjs-0.0.1.tgz)

  -h, --help           This text
  -v, --version        This command's version`

/** Reads the arguments after the command's name. */
export function parseOptions(argv: readonly string[]): Options {
    let parsed: ReturnType<typeof parse>
    try {
        parsed = parse(argv)
    } catch (error) {
        throw new UsageError(`${(error as Error).message.replace(/\. To specify.*$/s, '.')} Run create-mimar-package --help for the flags.`)
    }
    const { values, positionals } = parsed
    if (positionals.length > 1) throw new UsageError(`Give one folder, not ${positionals.length}: ${positionals.join(' ')}.`)
    return {
        folder: positionals[0],
        name: values.name,
        provider: values.provider,
        parts: values.with === undefined ? undefined : partsFrom(values.with),
        packageManager: oneOf('--pm', values.pm, packageManagers),
        git: !values['no-git'],
        install: !values['no-install'],
        interaction: !values['no-interaction'],
        mimar: values.mimar,
        help: values.help ?? false,
        version: values.version ?? false,
    }
}

/** `--with http,driver`, `--with all`, `--with none`. */
function partsFrom(value: string): readonly PartName[] {
    const given = value
        .split(',')
        .map((part) => part.trim())
        .filter((part) => part !== '')
    if (given.length === 1 && given[0] === 'all') return partNames
    if (given.length === 1 && given[0] === 'none') return []
    const unknown = given.filter((part) => !partNames.includes(part as PartName))
    if (unknown.length > 0 || given.length === 0) {
        throw new UsageError(`--with takes ${partNames.join(', ')} (separated by commas), all or none, not "${value}".`)
    }
    return partNames.filter((part) => given.includes(part))
}

function parse(argv: readonly string[]) {
    return parseArgs({
        args: [...argv],
        allowPositionals: true,
        strict: true,
        options: {
            name: { type: 'string' },
            provider: { type: 'string' },
            with: { type: 'string' },
            pm: { type: 'string' },
            'no-install': { type: 'boolean' },
            'no-git': { type: 'boolean' },
            'no-interaction': { type: 'boolean', short: 'n' },
            mimar: { type: 'string' },
            help: { type: 'boolean', short: 'h' },
            version: { type: 'boolean', short: 'v' },
        },
    })
}

function oneOf<T extends string>(flag: string, value: string | undefined, allowed: readonly T[]): T | undefined {
    if (value === undefined) return undefined
    if (allowed.includes(value as T)) return value as T
    throw new UsageError(`${flag} takes ${allowed.join(', ')}, not "${value}".`)
}

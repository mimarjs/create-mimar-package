// `create-mimar-package [folder] [flags]`: writes a package for Mimar applications into a new folder, installs its
// dependencies, makes a Git repository and says what to do next. A step that fails on the user's machine (the package
// manager, Git) says what to run by hand instead of leaving the package half made.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { styleText } from 'node:util'
import { generate, mimarRange, templateNames, write } from './generate.ts'
import { NameError, type Names, namesFor } from './names.ts'
import { help, type Options, parseOptions, UsageError } from './options.ts'
import { detect, prepareYarn, type Runner, run, runScript } from './package-manager.ts'
import { type PartName, partNames, parts } from './parts.ts'
import { defaults, type Prompter, terminal } from './prompt.ts'

export interface Environment {
    readonly cwd: string
    readonly stdout: NodeJS.WritableStream
    readonly stderr: NodeJS.WritableStream
    /** Whether a person can answer questions: stdin is a terminal. */
    readonly interactive: boolean
    readonly prompter: Prompter
    readonly run: Runner
    readonly userAgent: string | undefined
    readonly now: () => Date
}

class CreateError extends Error {
    override readonly name = 'CreateError'
}

/** Folders may hold these and still count as empty. */
const ignorable = new Set(['.DS_Store', 'Thumbs.db', '.git'])

/** Runs the command and answers the exit code. */
export async function main(argv: readonly string[], environment: Environment = processEnvironment()): Promise<number> {
    const out = (line = '') => environment.stdout.write(`${line}\n`)
    let options: Options
    try {
        options = parseOptions(argv)
    } catch (error) {
        if (!(error instanceof UsageError)) throw error
        environment.stderr.write(`${error.message}\n`)
        return 2
    }
    if (options.help) {
        out(help)
        return 0
    }
    if (options.version) {
        out(`create-mimar-package ${version()}`)
        return 0
    }
    const prompter = options.interaction && environment.interactive ? environment.prompter : defaults
    try {
        return await create(options, prompter, environment)
    } catch (error) {
        if (error instanceof CreateError || error instanceof NameError) {
            environment.stderr.write(`${styleText('red', 'Error:', { stream: environment.stderr })} ${error.message}\n`)
            return 1
        }
        throw error
    }
}

async function create(options: Options, ask: Prompter, environment: Environment): Promise<number> {
    const out = (line = '') => environment.stdout.write(`${line}\n`)
    const style = (format: Parameters<typeof styleText>[0], text: string) => styleText(format, text, { stream: environment.stdout })
    const step = (text: string) => out(`${style('cyan', '›')} ${text}`)
    const note = (text: string) => out(`${style('yellow', '!')} ${text}`)

    const answered =
        options.folder ?? (ask === defaults ? undefined : await ask.text('What is the package called on npm?', 'mimar-example'))
    if (answered === undefined) throw new CreateError('Name the package: npx create-mimar-package@latest mimar-billing')
    // A scoped name is the npm name, and its last part the folder: @acme/mimar-billing is written to mimar-billing.
    const scoped = /^@[^/]+\/[^/]+$/.test(answered)
    const root = resolve(environment.cwd, scoped ? answered.split('/')[1]! : answered)
    const names = namesFor(options.name ?? (scoped ? answered : basename(root)), options.provider, templateNames())
    checkEmpty(root, environment.cwd)
    const chosen =
        options.parts ??
        (await ask.multiselect(
            'What does the package bring, besides its provider, configuration and service?',
            parts.map((part) => ({ value: part.name, label: part.label })),
            partNames,
        ))
    const manager = options.packageManager ?? detect(environment.userAgent)
    const shown = display(root, environment.cwd)

    out()
    out(`Creating the package ${style('bold', names.npm)} in ${style('bold', shown)}`)
    out()
    step(`Writing ${names.pascal}ServiceProvider (the provider "${names.kebab}")${describe(chosen)}`)
    const holder = await gitUser(environment.run, environment.cwd)
    write(
        root,
        generate({
            names,
            parts: new Set(chosen),
            folder: basename(root),
            mimar: options.mimar === undefined ? mimarRange : mimarSpec(options.mimar, root, environment.cwd),
            holder: holder ?? `The ${names.npm} authors`,
            now: environment.now(),
        }),
    )

    const later: string[] = []
    let installed = false
    if (options.install) {
        const flags = manager === 'yarn' ? await prepareYarn(root, environment.run) : []
        step(`Installing the dependencies with ${manager}`)
        const result = await environment.run(manager, ['install', ...flags], { cwd: root })
        installed = result.code === 0
        if (result.code === 127) note(`${manager} is not installed, so the dependencies are not either.`)
        else if (!installed) note(`${manager} install failed (exit code ${result.code}); its output is above.`)
        if (!installed) later.push(`${manager} install`)
    } else later.push(`${manager} install`)

    if (options.git) await makeRepository(root, environment.run, step, note)

    out()
    out(`${style('green', 'Done.')} The package is in ${shown}. Next:`)
    out()
    if (shown !== '.') out(`  cd ${shown}`)
    for (const command of later) out(`  ${command}`)
    out(`  ${runScript(manager, 'test')}`)
    out()
    out(usage(names))
    return installed || !options.install ? 0 : 1
}

function describe(chosen: readonly PartName[]): string {
    if (chosen.length === 0) return ''
    if (chosen.length === partNames.length) return ', with every part'
    return `, with ${chosen.join(', ')}`
}

/** How an application installs the package, once it is published. */
function usage(names: Names): string {
    return [
        `An application installs it with npm install ${names.npm}, and lists ${names.pascal}ServiceProvider in`,
        'withProviders in bootstrap/app.ts. To try it in one first, run npm pack here and install the .tgz there.',
    ].join('\n')
}

/** The dev dependency for --mimar: a version as given, or a packed framework by its path from the package. */
function mimarSpec(spec: string, root: string, cwd: string): string {
    const local = /\.(tgz|tar\.gz)$/.test(spec) || spec.startsWith('.') || isAbsolute(spec) || spec.startsWith('file:')
    if (!local) return spec
    return `file:${relative(root, resolve(cwd, spec.replace(/^file:/, '')))
        .split(sep)
        .join('/')}`
}

/** Refuses a folder that holds files. */
function checkEmpty(root: string, cwd: string): void {
    if (!existsSync(root)) return
    if (!statSync(root).isDirectory()) throw new CreateError(`${display(root, cwd)} is a file, not a folder.`)
    const files = readdirSync(root).filter((name) => !ignorable.has(name))
    if (files.length > 0) {
        throw new CreateError(
            `${display(root, cwd)} is not empty (it holds ${files.slice(0, 3).join(', ')}${files.length > 3 ? ', …' : ''}). Choose a new folder.`,
        )
    }
}

/** The name Git commits with, for the copyright in LICENSE. */
async function gitUser(runCommand: Runner, cwd: string): Promise<string | null> {
    const result = await runCommand('git', ['config', 'user.name'], { cwd, quiet: true })
    const name = result.output.trim()
    return result.code === 0 && name !== '' ? name : null
}

async function makeRepository(root: string, runCommand: Runner, step: (text: string) => void, note: (text: string) => void): Promise<void> {
    const inside = await runCommand('git', ['rev-parse', '--is-inside-work-tree'], { cwd: join(root, '..'), quiet: true })
    if (inside.code === 127) return note('Git is not installed, so the package has no repository.')
    if (inside.code === 0 && inside.output.trim() === 'true') {
        return note('The folder is inside a Git repository already, so it was not made a repository of its own.')
    }
    step('Making a Git repository')
    const quiet = { cwd: root, quiet: true }
    if ((await runCommand('git', ['init', '--quiet'], quiet)).code !== 0) return note('git init failed, so the package has no repository.')
    await runCommand('git', ['add', '--all'], quiet)
    const commit = await runCommand('git', ['commit', '--quiet', '--message', 'Create the package'], quiet)
    if (commit.code !== 0) {
        note(
            'The first commit was not made: Git needs your name and email (git config --global user.name and user.email). The files are staged.',
        )
    }
}

/** The path as the user would type it: relative to where they are, unless that climbs out. */
function display(path: string, cwd: string): string {
    const shown = relative(cwd, path)
    if (shown === '') return '.'
    return shown.startsWith('..') || isAbsolute(shown) ? path : shown
}

function version(): string {
    return (JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }).version
}

function processEnvironment(): Environment {
    return {
        cwd: process.cwd(),
        stdout: process.stdout,
        stderr: process.stderr,
        interactive: process.stdin.isTTY === true && process.stdout.isTTY === true,
        prompter: terminal(),
        run,
        userAgent: process.env.npm_config_user_agent,
        now: () => new Date(),
    }
}

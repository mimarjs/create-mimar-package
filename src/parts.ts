// What a package can contribute beyond its provider, configuration and service, which every package has. Each part is a
// set of template files, plus the lines between `// #if <part>` and `// #endif` (`<!-- … -->` in Markdown) in the
// files every package has.

export type PartName = 'http' | 'database' | 'definitions' | 'driver' | 'assets' | 'pages' | 'health'

export interface Part {
    readonly name: PartName
    readonly label: string
    /** The template's files and folders (ending in /) that only this part has. */
    readonly files: readonly string[]
}

export const parts: readonly Part[] = [
    {
        name: 'http',
        label: 'Routes: a page with a view the application can replace, a webhook, middleware, error rendering, head defaults',
        files: ['src/http.ts', 'src/views.ts', 'tests/http.test.ts'],
    },
    {
        name: 'database',
        label: 'A migration and a model',
        files: ['src/database/', 'src/models.ts', 'tests/database.test.ts', 'tests/fixture/database/'],
    },
    {
        name: 'definitions',
        label: 'A job, an event and a listener, a command, a schedule, a workflow, a feature flag, a seeder, a tick',
        files: ['src/definitions.ts', 'tests/definitions.test.ts'],
    },
    {
        name: 'driver',
        label: 'A cache store, tested with the conformance suite',
        files: ['src/cache-store.ts', 'tests/cache-store.test.ts'],
    },
    {
        name: 'assets',
        label: 'Frontend files, served at /vendor/<name>/',
        files: ['assets/', 'tests/assets.test.ts'],
    },
    {
        name: 'pages',
        label: 'Inertia pages, and the command that copies them into the application',
        files: ['pages/', 'src/install.ts', 'tests/pages.test.ts'],
    },
    {
        name: 'health',
        label: "A check on the application's health route",
        files: ['src/health.ts', 'tests/health.test.ts'],
    },
]

export const partNames: readonly PartName[] = parts.map((part) => part.name)

export class TemplateError extends Error {
    override readonly name = 'TemplateError'
}

/** The part a template file belongs to, or null for a file every package has. */
export function partOf(path: string): PartName | null {
    for (const part of parts) {
        if (part.files.some((file) => (file.endsWith('/') ? path.startsWith(file) : path === file))) return part.name
    }
    return null
}

const marker = /^\s*(?:\/\/|<!--)\s*#(if ([a-z]+)|endif)\s*(?:-->)?\s*$/

/**
 * Keeps the lines between `#if <part>` and `#endif` when the part is chosen and drops them when it is not; the marker
 * lines go either way. An interface left with no members closes on its own line: `{}`.
 */
export function render(text: string, chosen: ReadonlySet<PartName>, file = 'the template'): string {
    const kept: string[] = []
    let open: PartName | null = null
    for (const [index, line] of text.split('\n').entries()) {
        const match = marker.exec(line)
        if (match === null) {
            if (open === null || chosen.has(open)) kept.push(line)
            continue
        }
        const where = `${file}, line ${index + 1}`
        if (match[1] === 'endif') {
            if (open === null) throw new TemplateError(`${where}: #endif without #if.`)
            open = null
            continue
        }
        if (open !== null) throw new TemplateError(`${where}: #if inside #if ${open}.`)
        const name = match[2] as PartName
        if (!partNames.includes(name)) throw new TemplateError(`${where}: no part is named "${name}".`)
        open = name
    }
    if (open !== null) throw new TemplateError(`${file}: #if ${open} has no #endif.`)
    return kept.join('\n').replace(/\{\n\s*\}/g, '{}')
}

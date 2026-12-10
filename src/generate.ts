// Writes a package from the template: the files of the chosen parts, the lines between their markers, the names the
// package was given in place of the template's, and a package.json.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Names } from './names.ts'
import { type PartName, partOf, render } from './parts.ts'

/** The versions of mimarjs a new package works with: its peer dependency, and its dev dependency unless --mimar says otherwise. */
export const mimarRange = '~0.0.1-alpha.3'
const typescriptRange = '^7.0.2'
const nodeTypesRange = '^26.6.11'

/** The template, a package named `mimar-package-skeleton` with every part. It ships beside dist/. */
export const templateRoot = fileURLToPath(new URL('../template/', import.meta.url))

export interface Plan {
    readonly names: Names
    readonly parts: ReadonlySet<PartName>
    /** The folder the package is written to, for the README's example. */
    readonly folder: string
    /** The dev dependency on mimarjs: a range, or `file:…` for a packed framework. */
    readonly mimar: string
    /** Who the copyright in LICENSE names. */
    readonly holder: string
    /** When the package is made: its migration is named for it, and LICENSE gives its year. */
    readonly now: Date
}

export interface GeneratedFile {
    /** The path inside the package, with `/` between folders. */
    readonly path: string
    readonly content: string
}

const tokens = /mimar-package-skeleton|Package Skeleton|package-skeleton|packageSkeleton|PackageSkeleton|package_skeleton|PACKAGE_SKELETON/g

/** The package's files, in the order of their paths. */
export function generate(plan: Plan): GeneratedFile[] {
    const { names } = plan
    const spelled: Record<string, string> = {
        'mimar-package-skeleton': names.npm,
        'Package Skeleton': names.title,
        'package-skeleton': names.kebab,
        packageSkeleton: names.camel,
        PackageSkeleton: names.pascal,
        package_skeleton: names.snake,
        PACKAGE_SKELETON: names.upper,
    }
    const rename = (text: string) => text.replace(tokens, (token) => spelled[token]!)
    const placeholders: Record<string, string> = {
        PACKAGE_DESCRIPTION: `A package for [Mimar](https://github.com/mimarjs/framework) applications.`,
        PACKAGE_FOLDER: plan.folder,
        PACKAGE_TARBALL: `${names.npm.replace(/^@/, '').replace('/', '-')}-0.1.0.tgz`,
        LICENSE_YEAR: String(plan.now.getUTCFullYear()),
        LICENSE_HOLDER: plan.holder,
    }
    const fill = (text: string) =>
        text.replace(/\b(?:PACKAGE_DESCRIPTION|PACKAGE_FOLDER|PACKAGE_TARBALL|LICENSE_YEAR|LICENSE_HOLDER)\b/g, (key) => placeholders[key]!)

    const files: GeneratedFile[] = []
    for (const path of templateFiles()) {
        const part = partOf(path)
        if (part !== null && !plan.parts.has(part)) continue
        const content = fill(rename(render(readFileSync(join(templateRoot, path), 'utf8'), plan.parts, path)))
        files.push({ path: rename(outputPath(path, plan.now)), content })
    }
    files.push({ path: 'package.json', content: manifest(plan) })
    return files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
}

/** Writes the files under `root`. */
export function write(root: string, files: readonly GeneratedFile[]): void {
    for (const file of files) {
        const path = join(root, ...file.path.split('/'))
        mkdirSync(dirname(path), { recursive: true })
        writeFileSync(path, file.content)
    }
}

/** The template's files, relative to it, with `/` between folders. */
export function templateFiles(folder = ''): string[] {
    const found: string[] = []
    for (const entry of readdirSync(join(templateRoot, folder)).sort()) {
        const path = folder === '' ? entry : `${folder}/${entry}`
        if (statSync(join(templateRoot, path)).isDirectory()) found.push(...templateFiles(path))
        else found.push(path)
    }
    return found
}

/**
 * The names the template's code declares or imports, other than its own (`packageSkeleton`, `PackageSkeleton`, …):
 * imports, declarations at any depth, destructured bindings and parameters. A provider's name that would make one of
 * them is refused, since the package would not compile. Read from the template, so it never falls behind it.
 */
export function templateNames(): Set<string> {
    const names = new Set<string>()
    for (const file of templateFiles().filter((path) => /\.tsx?$/.test(path))) {
        for (const name of declaredIn(readFileSync(join(templateRoot, file), 'utf8'))) {
            if (!/package-?skeleton/i.test(name)) names.add(name)
        }
    }
    return names
}

/** The names a source file binds, found by pattern: enough for the template's plain code. */
export function declaredIn(source: string): string[] {
    const found: string[] = []
    const add = (list: string) => {
        for (const piece of list.replace(/[{}[\]]/g, ',').split(',')) {
            const name = piece
                .trim()
                .replace(/^(?:type\s+|\.\.\.)/, '')
                .split(/\s+as\s+/)
                .at(-1)!
                .split(/[:=?]/)[0]!
                .trim()
            if (/^[A-Za-z_$][\w$]*$/.test(name)) found.push(name)
        }
    }
    const patterns = [
        /\bimport\s+(?:type\s+)?([A-Za-z_$][\w$]*)\s*(?:,|\bfrom\b)/g,
        /\bimport\s+(?:type\s+)?(?:[\w$]+\s*,\s*)?\{([^}]*)\}/g,
        /\bimport\s+\*\s+as\s+([\w$]+)/g,
        /\b(?:const|let|var|class|function|interface|type)\s+([A-Za-z_$][\w$]*)/g,
        /\b(?:const|let|var)\s*([[{][^=]*?[\]}])\s*(?:of\b|=)/g,
        /\(([^()]*)\)\s*(?::[^=>{]+)?=>/g,
        /\bfunction\b[^(]*\(([^)]*)\)/g,
        /^\s*(?:async\s+)?[A-Za-z_$][\w$]*\s*\(([^()]*)\)\s*(?::[^{]+)?\{/gm,
    ]
    for (const pattern of patterns) for (const match of source.matchAll(pattern)) add(match[1]!)
    return found
}

/**
 * Where a template file goes. npm leaves .gitignore files out of a published package, so the template's is named
 * gitignore. The migration is named for the moment the package is made, so it sorts after the migrations that the
 * applications installing it already have.
 */
function outputPath(path: string, now: Date): string {
    if (path === 'gitignore') return '.gitignore'
    if (path.startsWith('src/database/migrations/')) return path.replace(/\/\d{4}_\d{2}_\d{2}_\d{6}_/, `/${timestamp(now)}_`)
    return path
}

/** `2026_12_09_141500`, in UTC. */
export function timestamp(now: Date): string {
    const two = (value: number) => String(value).padStart(2, '0')
    return `${now.getUTCFullYear()}_${two(now.getUTCMonth() + 1)}_${two(now.getUTCDate())}_${two(now.getUTCHours())}${two(now.getUTCMinutes())}${two(now.getUTCSeconds())}`
}

function manifest(plan: Plan): string {
    const files = ['dist', ...(plan.parts.has('assets') ? ['assets'] : []), ...(plan.parts.has('pages') ? ['pages'] : [])]
    const content = {
        name: plan.names.npm,
        version: '0.1.0',
        description: 'A package for Mimar applications.',
        license: 'MIT',
        keywords: ['mimar', 'mimarjs'],
        type: 'module',
        exports: {
            '.': {
                types: './dist/index.d.ts',
                default: './dist/index.js',
            },
        },
        files,
        engines: {
            node: '>=26.14.0',
        },
        scripts: {
            build: 'node --run clean && tsc -p tsconfig.build.json',
            check: 'tsc --noEmit',
            clean: `node -e "require('node:fs').rmSync('dist', { recursive: true, force: true })"`,
            test: 'node --test "tests/**/*.test.ts"',
            prepack: 'node --run build',
        },
        peerDependencies: {
            mimarjs: mimarRange,
        },
        devDependencies: {
            '@types/node': nodeTypesRange,
            mimarjs: plan.mimar,
            typescript: typescriptRange,
        },
    }
    return `${JSON.stringify(content, null, 4)}\n`
}

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { templateFiles, templateRoot } from '../src/generate.ts'
import { type PartName, partNames, partOf, parts, render } from '../src/parts.ts'

const all = new Set(partNames)

describe('template markers', () => {
    test('the lines of a chosen part stay and the others go; the markers go either way', () => {
        const text = ['a', '// #if http', 'b', '// #endif', '<!-- #if database -->', 'c', '<!-- #endif -->', 'd'].join('\n')
        assert.equal(render(text, new Set<PartName>(['http'])), 'a\nb\nd')
        assert.equal(render(text, new Set<PartName>(['database'])), 'a\nc\nd')
        assert.equal(render(text, all), 'a\nb\nc\nd')
    })

    test('an interface left without members closes on its line', () => {
        const text = ['export interface Options {', '    // #if http', '    view?: string', '    // #endif', '}'].join('\n')
        assert.equal(render(text, new Set()), 'export interface Options {}')
        assert.equal(render(text, all), 'export interface Options {\n    view?: string\n}')
    })

    test('a marker that does not pair or names no part says where it is', () => {
        assert.throws(() => render('// #if http\na', all, 'src/a.ts'), { message: 'src/a.ts: #if http has no #endif.' })
        assert.throws(() => render('a\n// #endif', all, 'src/a.ts'), { message: 'src/a.ts, line 2: #endif without #if.' })
        assert.throws(() => render('// #if http\n// #if pages', all, 'src/a.ts'), { message: 'src/a.ts, line 2: #if inside #if http.' })
        assert.throws(() => render('// #if views\n// #endif', all, 'src/a.ts'), { message: 'src/a.ts, line 1: no part is named "views".' })
    })
})

describe('the template', () => {
    test("every part's files exist, and every marker in it pairs and names a part", () => {
        for (const part of parts) {
            for (const file of part.files) assert.ok(existsSync(join(templateRoot, file)), `${part.name}: ${file} exists`)
        }
        for (const file of templateFiles()) render(readFileSync(join(templateRoot, file), 'utf8'), all, file)
    })

    test('files belong to their part, and the rest to every package', () => {
        assert.equal(partOf('src/http.ts'), 'http')
        assert.equal(partOf('src/database/migrations/2026_01_01_000000_create_package_skeleton_items_table.ts'), 'database')
        assert.equal(partOf('assets/package-skeleton.css'), 'assets')
        assert.equal(partOf('src/provider.ts'), null)
        assert.equal(partOf('tests/setup.ts'), null)
    })

    test('each part is used by a marker in the files every package has, or has files of its own', () => {
        const shared = templateFiles()
            .filter((file) => partOf(file) === null)
            .map((file) => readFileSync(join(templateRoot, file), 'utf8'))
            .join('\n')
        for (const part of parts) assert.ok(shared.includes(`#if ${part.name}`) || part.files.length > 0, part.name)
    })
})

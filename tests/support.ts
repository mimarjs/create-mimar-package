// Helpers for the tests: temporary folders, captured output, and the command run with its package manager and Git
// recorded instead of run.
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Writable } from 'node:stream'
import { after } from 'node:test'
import { type Environment, main } from '../src/main.ts'
import type { Runner } from '../src/package-manager.ts'
import { defaults, type Prompter } from '../src/prompt.ts'

const folders: string[] = []

after(() => {
    for (const folder of folders) rmSync(folder, { recursive: true, force: true, maxRetries: 5 })
})

/** A new empty folder, removed after the tests. */
export function temporary(prefix = 'create-mimar-package-'): string {
    const folder = realpathSync(mkdtempSync(join(tmpdir(), prefix)))
    folders.push(folder)
    return folder
}

export function capture(): { stream: NodeJS.WritableStream; text: () => string } {
    let text = ''
    const stream = new Writable({
        write(chunk: Buffer, _encoding, done) {
            text += chunk.toString()
            done()
        },
    })
    return { stream, text: () => text }
}

export interface Session {
    readonly code: number
    readonly out: string
    readonly err: string
    /** The commands run, as `git init --quiet`. */
    readonly calls: string[]
}

/** 2026-12-09 14:15:00 UTC: the moment every test's package is made. */
export const now = new Date(Date.UTC(2026, 11, 9, 14, 15, 0))

/** Runs the command in `cwd`; `answer` gives each command's exit code (0 by default) and `output` what it prints. */
export async function create(
    argv: readonly string[],
    cwd: string,
    options: {
        answer?: (command: string) => number
        output?: (command: string) => string
        prompter?: Prompter
        interactive?: boolean
    } = {},
): Promise<Session> {
    const stdout = capture()
    const stderr = capture()
    const calls: string[] = []
    const runner: Runner = async (command, args) => {
        const line = [command, ...args].join(' ')
        calls.push(line)
        return { code: options.answer?.(line) ?? 0, output: options.output?.(line) ?? '' }
    }
    const environment: Environment = {
        cwd,
        stdout: stdout.stream,
        stderr: stderr.stream,
        interactive: options.interactive ?? false,
        prompter: options.prompter ?? defaults,
        run: runner,
        userAgent: undefined,
        now: () => now,
    }
    const code = await main(argv, environment)
    return { code, out: stdout.text(), err: stderr.text(), calls }
}

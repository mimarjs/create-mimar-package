// The questions. Without a terminal, or with --no-interaction, nothing is asked and each answer is its default, so
// scripts never wait for input. (The same as create-mimar's, with a question of several answers.)
import { emitKeypressEvents } from 'node:readline'
import { createInterface } from 'node:readline/promises'
import { styleText } from 'node:util'

export interface Choice<T> {
    readonly value: T
    readonly label: string
}

export interface Prompter {
    text(question: string, fallback: string): Promise<string>
    /** Several answers: every choice starts chosen when `fallback` holds it. */
    multiselect<T>(question: string, choices: readonly Choice<T>[], fallback: readonly T[]): Promise<T[]>
}

/** Answers every question with its default. */
export const defaults: Prompter = {
    text: async (_question, fallback) => fallback,
    multiselect: async (_question, _choices, fallback) => [...fallback],
}

/** Asks in the terminal. */
export function terminal(input: NodeJS.ReadStream = process.stdin, output: NodeJS.WriteStream = process.stdout): Prompter {
    const style = (format: Parameters<typeof styleText>[0], text: string) => styleText(format, text, { stream: output })
    return {
        async text(question, fallback) {
            const reader = createInterface({ input, output })
            try {
                const answer = (await reader.question(`${style('green', '?')} ${question} ${style('dim', `(${fallback})`)} `)).trim()
                return answer === '' ? fallback : answer
            } finally {
                reader.close()
            }
        },
        multiselect(question, choices, fallback) {
            const chosen = new Set(choices.filter((choice) => fallback.includes(choice.value)).map((choice) => choice.value))
            let current = 0
            const line = (index: number) => {
                const choice = choices[index]!
                const box = chosen.has(choice.value) ? style('green', '◉') : '◯'
                const text = `${box} ${choice.label}`
                return index === current ? style('cyan', `❯ ${text}`) : `  ${text}`
            }
            const draw = (first: boolean) => {
                if (!first) output.write(`\x1b[${choices.length}A`)
                for (const index of choices.keys()) output.write(`\x1b[2K${line(index)}\n`)
            }
            output.write(`${style('green', '?')} ${question} ${style('dim', '(arrow keys and space, a for all, then Enter)')}\n`)
            draw(true)
            return new Promise((resolve) => {
                emitKeypressEvents(input)
                const raw = input.isRaw
                input.setRawMode(true)
                input.resume()
                const finish = () => {
                    input.off('keypress', onKey)
                    input.setRawMode(raw)
                    input.pause()
                    const answer = choices.filter((choice) => chosen.has(choice.value))
                    const shown = answer.length === 0 ? 'none' : `${answer.length} of ${choices.length}`
                    output.write(`\x1b[${choices.length}A\x1b[0J${style('dim', `  ${shown}`)}\n`)
                    resolve(answer.map((choice) => choice.value))
                }
                const onKey = (_sequence: string | undefined, key: { name?: string; ctrl?: boolean } | undefined) => {
                    if (key?.ctrl && key.name === 'c') {
                        input.setRawMode(raw)
                        output.write('\n')
                        process.exit(130)
                    }
                    const value = choices[current]!.value
                    if (key?.name === 'up' || key?.name === 'k') current = (current + choices.length - 1) % choices.length
                    else if (key?.name === 'down' || key?.name === 'j') current = (current + 1) % choices.length
                    else if (key?.name === 'space') chosen.has(value) ? chosen.delete(value) : chosen.add(value)
                    else if (key?.name === 'a') {
                        if (chosen.size === choices.length) chosen.clear()
                        else for (const choice of choices) chosen.add(choice.value)
                    } else if (key?.name === 'return' || key?.name === 'enter') return finish()
                    else return
                    draw(false)
                }
                input.on('keypress', onKey)
            })
        },
    }
}

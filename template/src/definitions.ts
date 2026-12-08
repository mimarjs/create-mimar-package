// What the provider adds with app.add(), one of each kind. Every name starts with the package's, so that two packages
// cannot take the same one. Keep what your package needs.
import { resolve } from 'mimarjs'
import { arg, defineCommand } from 'mimarjs/console'
import { defineEvent, listen } from 'mimarjs/events'
import { defineSeeder } from 'mimarjs/factory'
import { defineFeature } from 'mimarjs/feature'
import { log } from 'mimarjs/log'
import { defineJob } from 'mimarjs/queue'
import { defineSchedule } from 'mimarjs/schedule'
import { tick } from 'mimarjs/task'
import { defineWorkflow } from 'mimarjs/workflow'
import { PackageSkeleton } from './package-skeleton.ts'

/** An event: packageSkeletonGreeted.dispatch({ name }). */
export const packageSkeletonGreeted = defineEvent<{ name: string }>('package-skeleton.greeted')

/** A listener of it. */
export const logGreeting = listen(packageSkeletonGreeted, ({ name }) => {
    log.info(`Greeted ${name}.`)
})

/** A job: sendGreeting.dispatch({ name }) queues it. */
export const sendGreeting = defineJob({
    name: 'package-skeleton.greet',
    async handle(payload: { name: string }) {
        resolve(PackageSkeleton).greet(payload.name)
        await packageSkeletonGreeted.dispatch({ name: payload.name })
    },
})

/** A command: npx mimar package-skeleton:greet Ada */
export const greetCommand = defineCommand({
    name: 'package-skeleton:greet',
    description: 'Greet someone, as the package does.',
    args: {
        name: arg.string('Who to greet.'),
    },
    run: ({ args, io }) => io.line(resolve(PackageSkeleton).greet(args.name)),
})

/** The package's scheduled tasks. They run where the application runs its schedule. */
export const packageSkeletonSchedule = defineSchedule((schedule) => {
    schedule.job(sendGreeting, { name: 'the team' }).daily()
})

/** A workflow, for work that must survive restarts. */
export const welcomeWorkflow = defineWorkflow('package-skeleton.welcome', async (run, input: { name: string }) => {
    await run.step('greet', () => resolve(PackageSkeleton).greet(input.name))
})

/** A feature flag the application can turn on for some users. */
export const loudGreetings = defineFeature('package-skeleton.loud-greetings', () => false)

/** A seeder: npx mimar db:seed package-skeleton.defaults */
export const packageSkeletonSeeder = defineSeeder('package-skeleton.defaults', () => {})

/** A tick: work that runs every minute inside each server process. */
export const packageSkeletonTick = tick('package-skeleton.heartbeat', '1m', () => {})

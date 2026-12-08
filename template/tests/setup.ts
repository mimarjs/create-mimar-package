// The fixture application the tests install the package into: tests/fixture holds what an application has (routes,
// migrations), and the package's provider is listed in withProviders, as an application lists it.
import { join } from 'node:path'
import { Application } from 'mimarjs'
import { type PackageSkeletonOptions, packageSkeleton } from '../src/index.ts'
import web from './fixture/routes/web.ts'

export const fixture = join(import.meta.dirname, 'fixture')

/** The fixture application with the package, given these options. Each test boots its own with createTestApp(). */
export function application(options: PackageSkeletonOptions = {}): Application {
    return Application.configure({ basePath: fixture })
        .withRouting((routing) => {
            routing.web(web).health('/up')
        })
        .withProviders([packageSkeleton(options)])
        .create()
}

/** The environment of every test: an SQLite database in memory, and no log output. */
export const env = {
    LOG_CHANNEL: 'null',
    DB_DATABASE: ':memory:',
    PACKAGE_SKELETON_KEY: 'test-key',
}

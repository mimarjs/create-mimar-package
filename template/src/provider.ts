import { config, defineProvider, type Provider } from 'mimarjs'
// #if http
import { json } from 'mimarjs/http'
// #endif
// #if driver
import { packageSkeletonCacheStore } from './cache-store.ts'
// #endif
import { packageSkeletonConfig } from './config.ts'
// #if definitions
import {
    greetCommand,
    logGreeting,
    loudGreetings,
    packageSkeletonGreeted,
    packageSkeletonSchedule,
    packageSkeletonSeeder,
    packageSkeletonTick,
    sendGreeting,
    welcomeWorkflow,
} from './definitions.ts'
// #endif
// #if http
import { PackageSkeletonError, packageSkeletonHeader, show, webhook } from './http.ts'
// #endif
// #if health
import { packageSkeletonCheck } from './health.ts'
// #endif
// #if pages
import { installPackageSkeleton } from './install.ts'
// #endif
import { PackageSkeleton } from './package-skeleton.ts'
// #if http
import { type PackageSkeletonView, PackageSkeletonViews, packageSkeletonView } from './views.ts'
// #endif

/**
 * What the application chooses in code, as packageSkeleton({ … }) in withProviders. Secrets and values that change
 * between environments belong in the environment, read by packageSkeletonConfig.
 */
export interface PackageSkeletonOptions {
    // #if http
    /** The view the package's page renders with. */
    view?: PackageSkeletonView
    // #endif
}

/** The package's provider, with the application's options. */
export function packageSkeleton(options: PackageSkeletonOptions = {}): Provider {
    return defineProvider({
        // Unique among the application's providers. It names the package in messages and in `mimar about`, and its
        // frontend files are served under /vendor/package-skeleton/.
        name: 'package-skeleton',

        config(settings) {
            settings.add(packageSkeletonConfig)
        },

        register(app) {
            app.singleton(PackageSkeleton, () => PackageSkeleton.fromConfig())
            app.about('Package Skeleton', () => ({ Key: config(packageSkeletonConfig).key === '' ? 'not set' : 'set' }))
            // #if http

            app.instance(PackageSkeletonViews, new PackageSkeletonViews(options.view ?? packageSkeletonView))
            app.routing()
                .web((route) => {
                    route.get('/package-skeleton', show)
                })
                .routes((route) => {
                    route.post('/package-skeleton/webhook', webhook)
                })
            app.middleware().web.append(packageSkeletonHeader())
            app.exceptions().render(PackageSkeletonError, (error) => json({ message: error.message }, 401))
            app.head().defaults({ meta: [{ name: 'package-skeleton', content: 'on' }] })
            // #endif
            // #if database

            app.migrations().add(new URL('./database/migrations', import.meta.url))
            // #endif
            // #if definitions

            app.add(
                packageSkeletonGreeted,
                logGreeting,
                sendGreeting,
                greetCommand,
                packageSkeletonSchedule,
                welcomeWorkflow,
                loudGreetings,
                packageSkeletonSeeder,
                packageSkeletonTick,
            )
            // #endif
            // #if driver

            app.cache().extend('package-skeleton', packageSkeletonCacheStore)
            // #endif
            // #if assets

            app.routing().assets(new URL('../assets', import.meta.url))
            // #endif
            // #if pages

            app.add(installPackageSkeleton)
            // #endif
            // #if health

            app.routing().health('/up', [packageSkeletonCheck])
            // #endif
        },

        boot(app) {
            // A startup check: an error here stops the application and names the provider.
            if (app.config.app.environment === 'production' && app.resolve(PackageSkeleton).key === '') {
                throw new Error('PACKAGE_SKELETON_KEY is not set.')
            }
        },
    })
}

/** The provider with its defaults: list PackageSkeletonServiceProvider in withProviders, or packageSkeleton({ … }). */
export const PackageSkeletonServiceProvider = packageSkeleton()

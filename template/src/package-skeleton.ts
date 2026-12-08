import { config } from 'mimarjs'
import { packageSkeletonConfig } from './config.ts'

/**
 * The service the package binds. The application resolves it with resolve(PackageSkeleton), and its tests replace it
 * with app.swap(PackageSkeleton, fake). Replace greet() with what your package does.
 */
export class PackageSkeleton {
    readonly key: string
    readonly greeting: string

    constructor(key: string, greeting: string) {
        this.key = key
        this.greeting = greeting
    }

    /** Built from the package's configuration, inside the application's scope, as the provider's factory runs. */
    static fromConfig(): PackageSkeleton {
        const settings = config(packageSkeletonConfig)
        return new PackageSkeleton(settings.key, settings.greeting)
    }

    greet(name: string): string {
        return `${this.greeting}, ${name}!`
    }
    // #if health

    /** Whether the service answers: the package's health check asks. */
    async ping(): Promise<boolean> {
        return true
    }
    // #endif
}

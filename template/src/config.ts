import { defineConfig } from 'mimarjs'

/**
 * The package's configuration section, read with config(packageSkeletonConfig). Its values come from the environment, so
 * each deployment sets its own and the application never edits the package.
 */
export const packageSkeletonConfig = defineConfig((env) => ({
    /** The key for the service the package talks to. */
    key: env.string('PACKAGE_SKELETON_KEY', ''),
    /** How the package greets. Replace it with the settings your package needs. */
    greeting: env.string('PACKAGE_SKELETON_GREETING', 'Hello'),
}))

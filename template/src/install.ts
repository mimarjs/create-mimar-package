import { defineInstallCommand } from 'mimarjs'

/**
 * Copies the package's Inertia pages into the application, which builds and changes them from then on:
 * npx mimar package-skeleton:install
 */
export const installPackageSkeleton = defineInstallCommand({
    name: 'package-skeleton:install',
    description: 'Copy the Package Skeleton pages into resources/js/pages/PackageSkeleton.',
    files: [{ from: new URL('../pages', import.meta.url), to: 'resources/js/pages/PackageSkeleton' }],
    next: "Render the page from a handler: inertia.render('PackageSkeleton/Greeting', { greeting }).",
})

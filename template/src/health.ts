import { resolve } from 'mimarjs'
import { check } from 'mimarjs/health'
import { PackageSkeleton } from './package-skeleton.ts'

/** The package's health check, added to the application's health route: it fails when the service does not answer. */
export const packageSkeletonCheck = check('package-skeleton', () => resolve(PackageSkeleton).ping())

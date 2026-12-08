import { createHash, timingSafeEqual } from 'node:crypto'
import { resolve } from 'mimarjs'
import { defineMiddleware, type HttpRequest, json, view } from 'mimarjs/http'
import { PackageSkeleton } from './package-skeleton.ts'
import { PackageSkeletonViews } from './views.ts'

/** Thrown when a webhook carries the wrong key. The provider renders it as a 401. */
export class PackageSkeletonError extends Error {
    override readonly name = 'PackageSkeletonError'
}

/** The package's page. It is exported, so the application links to it with route(show). */
export async function show(_request: HttpRequest) {
    return view(resolve(PackageSkeletonViews).page, { greeting: resolve(PackageSkeleton).greet('world') })
}

/** The service's webhook: outside the web group, so it needs no session or CSRF token, only the key. */
export async function webhook(request: HttpRequest) {
    const key = resolve(PackageSkeleton).key
    if (key === '' || !sameText(request.headers.get('x-package-skeleton-key') ?? '', key)) {
        throw new PackageSkeletonError('The webhook did not send the key in PACKAGE_SKELETON_KEY.')
    }
    return json({ received: true })
}

/** Added to the application's web group: every page carries the header. Replace it with what your package does on each request. */
export const packageSkeletonHeader = defineMiddleware(
    () => async (request, next) => (await next(request)).header('x-package-skeleton', 'on'),
    'packageSkeletonHeader',
)

/** Compares two strings in a time that does not depend on where they differ. */
function sameText(given: string, expected: string): boolean {
    const digest = (text: string) => createHash('sha256').update(text).digest()
    return timingSafeEqual(digest(given), digest(expected))
}

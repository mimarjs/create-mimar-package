import { type CacheStoreFactory, MemoryCacheStore } from 'mimarjs/cache'

/**
 * A cache store the package brings. A real one talks to its service; this one keeps entries in memory until you write
 * yours. tests/cache-store.test.ts checks it with the conformance suite the framework's own stores pass.
 */
export class PackageSkeletonCacheStore extends MemoryCacheStore {}

/** Registered as the cache store "package-skeleton": CACHE_STORE=package-skeleton makes it the application's. */
export const packageSkeletonCacheStore: CacheStoreFactory = (context) => new PackageSkeletonCacheStore(context.clock)

# Package Skeleton

PACKAGE_DESCRIPTION

## Installing

```bash
npm install mimar-package-skeleton
```

Then list its provider in `bootstrap/app.ts`, before the application's own:

```ts
import { PackageSkeletonServiceProvider } from 'mimar-package-skeleton'

export const app = Application.configure({ basePath: `${import.meta.dirname}/..` })
    // …
    .withProviders([PackageSkeletonServiceProvider, AppServiceProvider])
    .create()
```

<!-- #if http -->
To choose something in code, list `packageSkeleton({ … })` instead, with the options in `PackageSkeletonOptions`.

<!-- #endif -->
## Configuration

| Variable                    | Default | Does                                                             |
| --------------------------- | ------- | ---------------------------------------------------------------- |
| `PACKAGE_SKELETON_KEY`      | none    | The key for the service. Startup stops in production without it. |
| `PACKAGE_SKELETON_GREETING` | `Hello` | How the package greets                                           |

## What it adds

- The service `PackageSkeleton`: `resolve(PackageSkeleton).greet('Ada')`.
<!-- #if http -->
- The page `/package-skeleton` (link to it with `route(show)`), a webhook at `/package-skeleton/webhook`, a middleware on the web group, and head defaults.
<!-- #endif -->
<!-- #if database -->
- A migration that creates `package_skeleton_items`, which `npx mimar migrate` runs with the application's, and the model `PackageSkeletonItem`.
<!-- #endif -->
<!-- #if definitions -->
- A job, an event and its listener, the command `npx mimar package-skeleton:greet <name>`, a daily scheduled job, a workflow, a feature flag, a seeder and a tick.
<!-- #endif -->
<!-- #if driver -->
- The cache store `package-skeleton`: `CACHE_STORE=package-skeleton`.
<!-- #endif -->
<!-- #if assets -->
- Frontend files at `/vendor/package-skeleton/`: link to one with `vendorAsset('package-skeleton', 'package-skeleton.css')`.
<!-- #endif -->
<!-- #if pages -->
- Inertia pages, which `npx mimar package-skeleton:install` copies into `resources/js/pages/PackageSkeleton`.
<!-- #endif -->
<!-- #if health -->
- A check on the application's health route, `/up`.
<!-- #endif -->
- A section in `npx mimar about`.

## Developing

```bash
npm test          # the tests, against the fixture application in tests/fixture
npm run check     # the types
npm run build     # dist/, as npm publishes it
```

The sources are TypeScript, which Node runs directly in the tests. What npm publishes is compiled: Node strips no types inside `node_modules`. To try the package in an application before publishing it, pack it and install the archive there:

```bash
npm pack
cd ../my-app
npm install ../PACKAGE_FOLDER/PACKAGE_TARBALL
```

An archive installs the package as npm would. Installing the folder itself links it instead, and its own copy of `mimarjs` would then load beside the application's.

How to write each part is in the Packages guide: `npx mimar docs packages` in an application.

## License

MIT. See [LICENSE](LICENSE).

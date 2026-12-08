# Mimar package scaffolder

Creates a package for [Mimar](https://github.com/mimarjs/framework) applications. It is published on npm as `create-mimar-package`:

```bash
npm create mimar-package@latest mimar-billing
```

`npx create-mimar-package@latest mimar-billing` does the same. So do `pnpm create mimar-package mimar-billing`, `yarn create mimar-package mimar-billing` and `bun create mimar-package mimar-billing`, and the package is installed with the package manager that ran the command. It needs Node.js 26.14 or newer.

> **Status: alpha.** Releases are 0.0.x, like Mimar's, and the flags and the package it writes may change between them.

## What it writes

The folder is the package's name on npm. A scoped name such as `@acme/mimar-billing` makes the folder `mimar-billing`. The provider is named after the package, without its scope and the `mimar-` prefix: `billing`. Every package has:

- `BillingServiceProvider`, and `billing(options)` for an application that chooses something in code
- `billingConfig`, a configuration section read from `BILLING_KEY` and `BILLING_GREETING`
- a `Billing` service in the container, a section in `npx mimar about`, and a startup check that stops production without a key
- a fixture application in `tests/fixture/`, with a test of each thing the package adds
- a README for its users, a license, `tsconfig.json`, and a build that publishes compiled ES modules with declarations, with `mimarjs` as a peer dependency

The command asks which of these to add as well (all of them by default):

| Part          | What it writes                                                                                                         |
| ------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `http`        | A page with a view the application can replace, a webhook, middleware on the web group, error rendering, head defaults |
| `database`    | A migration and a model                                                                                                |
| `definitions` | A job, an event and a listener, a command, a schedule, a workflow, a feature flag, a seeder, a tick                    |
| `driver`      | A cache store, tested with the conformance suite                                                                       |
| `assets`      | Frontend files, served at `/vendor/billing/`                                                                           |
| `pages`       | An Inertia page, and the install command that copies it into the application                                           |
| `health`      | A check on the application's health route                                                                              |

Then it installs the dependencies, makes a Git repository with a first commit, and prints what to run next. The [Packages guide](https://github.com/mimarjs/docs/blob/main/packages.md) explains each part.

## Flags

| Flag                | Does                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------- |
| `--name <name>`     | The npm name, when it is not the folder's                                                 |
| `--provider <name>` | The provider's name, instead of the one made from the npm name                            |
| `--with <parts>`    | The parts, separated by commas (`http,database`), or `all` (the default) or `none`        |
| `--pm <name>`       | Install with `npm`, `pnpm`, `yarn` or `bun` instead of the package manager that ran it    |
| `--no-install`      | Leave the dependencies uninstalled                                                        |
| `--no-git`          | Make no Git repository                                                                    |
| `--no-interaction`  | Ask nothing: every question takes its default. Without a terminal nothing is asked either |
| `--mimar <spec>`    | The `mimarjs` dev dependency: a version, or a packed framework (`mimarjs-0.0.1.tgz`)      |

Flags follow the folder: `npx create-mimar-package@latest mimar-billing --with http,database`. With `npm create` they go after `--`: `npm create mimar-package@latest mimar-billing -- --with http,database`.

## Developing

```bash
pnpm install
pnpm check
pnpm build
pnpm test
node bin/create-mimar-package.js mimar-billing --mimar ../mimarjs-0.0.0.tgz
```

The template is in `template/`: a complete package named `mimar-package-skeleton`, whose names (`PackageSkeleton`, `packageSkeleton`, `package-skeleton`, `PACKAGE_SKELETON`) are replaced with the new package's. Lines between `// #if <part>` and `// #endif` (`<!-- … -->` in Markdown) are kept only with that part.

The template uses the framework's newest API, so its tests run against a framework checkout built with `pnpm build`:

```bash
MIMAR_FRAMEWORK=../framework pnpm test
```

Without `MIMAR_FRAMEWORK`, those tests are skipped. `pnpm test:starter` installs a package with every part into the starter application, then runs the starter's checks, tests and build. It needs `MIMAR_TARBALL`, the framework packed with `pnpm pack`, and `MIMAR_STARTER`, a checkout of [mimarjs/mimar](https://github.com/mimarjs/mimar). CI runs both, against the framework's and the starter's main branches.

## License

MIT. See [LICENSE](LICENSE).

# create-mimar-package

## 0.0.1-alpha.1

### Patch Changes

- 5d9abb2: The package scaffolder: `npm create mimar-package@latest mimar-billing` (or `pnpm create`, `yarn create`, `bun create`) writes a package for Mimar applications. It has a service provider with its options function, a configuration section, a service, a fixture application with tests, a README and a license. It can also have any of: routes with a replaceable view, a webhook, middleware, error rendering and head defaults; a migration and a model; a job, event, listener, command, schedule, workflow, feature flag, seeder and tick; a cache store tested with the conformance suite; frontend files; Inertia pages with their install command; and a health check. The package publishes compiled ES modules with declarations, with `mimarjs` as a peer dependency. The command installs the dependencies with the package manager that ran it and makes a Git repository with a first commit. `--with`, `--provider` and `--no-interaction` make it run unattended.

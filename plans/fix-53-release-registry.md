# fix: `yarn release` stops at the npm login check (#53)

## Problem

Yarn v1 exports `npm_config_registry=https://registry.yarnpkg.com` to every script it runs. Inside `yarn release`, `scripts/release.sh` calls `npm whoami`, `npm view` and `npm publish`, which then talk to the yarn mirror, where the npm login (stored for `registry.npmjs.org`) does not apply. The login check fails although the user is logged in, and the other two calls ask, or would publish to, the wrong registry.

## Approach

- Name the public registry once in the script and pass it with `--registry` to the three calls that contact a registry: `npm view` (already-published check), `npm whoami` (login check), `npm publish`.
- `npm pack --dry-run` is left alone: it does not contact a registry.
- Exporting `npm_config_registry` inside the script was not chosen: a flag on each call is visible at the call site and cannot leak into `yarn install`, which the script also runs.

## Verification

Run the real script through `yarn release` in a throwaway clone whose `origin` is a local bare repository, with a version that is not on npm (`9.9.9-harness`) and a matching ChangeLog entry, answering `n` at the publish prompt. Nothing is published. The old script stops at the login check; the new one passes every check and stops only at the prompt (`release: not published`).

# Distribution contract

> **Decisions in force:** this contract describes the current behavior. Where it contradicts the [decisions in force after task 7](ai-project-context.md#decisions-in-force-after-task-7), those decisions prevail.

This document defines the supported entry points of the package and how it is published
on the public npm registry from the GitHub repository
[shellrent/tick-tock-picker](https://github.com/shellrent/tick-tock-picker).
The [component](component-contract.md), [value](value-contract.md),
[lifecycle](lifecycle-contract.md), [theme](style-contract.md) and
[interaction](interaction-contract.md) contracts keep applying inside the integrations.
Work status and checks are in the [project context](ai-project-context.md).

## Exports and package content

The package is `@shellrent/tick-tock-picker`, public on the npm registry
(`publishConfig.access` is `public`). `npm pack` and installing from an archive stay
available. Popper 2 is a required peer dependency of the ESM and CommonJS builds;
jQuery is an optional peer dependency, used only when the adapter is chosen.
Alpine, React and Next.js are development dependencies, used to verify the examples.

| Supported import or path | Content |
| --- | --- |
| `@shellrent/tick-tock-picker` | Named exports `Calendar`, `DatePicker`, `DateRangePicker`, `TimePicker`, `TimeRangePicker`, `init`, `format`, `parse`, `PlainDate`, `PlainTime`, `PlainDateTime` (#24) |
| `@shellrent/tick-tock-picker/jquery` | Optional adapter: automatic registration on `window.jQuery`, `registerJQueryPlugins($)` for a jQuery that is not global; no runtime import of jQuery |
| `@shellrent/tick-tock-picker/css` | Default theme, LTR |
| `@shellrent/tick-tock-picker/css/rtl` | Default theme, RTL |
| `@shellrent/tick-tock-picker/css/bootstrap` | Standalone Bootstrap variant, LTR |
| `@shellrent/tick-tock-picker/css/bootstrap/rtl` | Standalone Bootstrap variant, RTL |
| `@shellrent/tick-tock-picker/dist/css/*.css` | Full CSS paths, including variants and minified files |
| `@shellrent/tick-tock-picker/dist/js/*.js` | UMD builds for script tags |
| `@shellrent/tick-tock-picker/scss/*` | Configurable Sass entry points and partials |
| `@shellrent/tick-tock-picker/package.json` | Metadata |

The conditional exports select ESM (`.mjs`) or CommonJS (`.cjs`) and the matching
`.d.mts`/`.d.cts` declarations. The CSS exports have a declaration for side-effect
imports, also with `noUncheckedSideEffectImports`. `main` points to CommonJS; `module`,
`types`, `style` and `sass` stay available for the tools that read them.
The `sass` condition of the root supports `@use "pkg:@shellrent/tick-tock-picker"`
with the Sass NodePackageImporter; the `/scss/*` subpaths expose the other entry points.
There is no default ESM export. The other utilities and the JS sources are internal;
the old direct imports from `js/src/` are not supported entry points. The UMD bundle
exposes the same exports in `window.tickTockPicker`; the one with the adapter adds
`registerJQueryPlugins` in `window.tickTockPickerJQuery`.

The ESM and CommonJS builds have chunks shared by the core and the adapter: do not copy
only the main file. Ship the whole archive or let the bundler follow the imports. Do not
mix ESM, CommonJS and UMD in the same page: each format has its own instance registry.
Do not declare `sideEffects: false`: the entry point starts the initialization of the
markup at `DOMContentLoaded`, and the CSS imports must be kept.

The archive contains `dist/`, the Sass sources, the public documents of `docs/` (usage
guide and contracts), `README.md`, `CHANGELOG.md` and `LICENSE`; the project context for
agents is excluded. The references of the contracts to tests, examples and sources
describe the repository checkout: these development materials are not in the archive.
It contains no dependencies, tests, build scripts or JS sources to consume directly.
The JS and CSS source maps embed their sources. Generated files are not versioned.
The runtime version and the banner come from `package.json`; there is no second manual
constant to update. The source declarations are in [types/](../types/index.d.ts) and are
copied by the build, without a TypeScript rewrite of the core.

## Server and browser imports

Importing the core and the adapter works without `window` or `document`, in ESM and in
CommonJS. The server import creates no control and registers no DOM listener.
Creating an instance or calling `init` requires a browser; without a DOM an explicit
error is thrown. The interaction methods and the Data API stay client features.
`format`, `parse` and the `Plain*` classes also work in Node, with the same rules as the
fields (#24).

In the browser, too, the import adds no `click` or `keyup` listener to the document: the
first picker created adds them, once. At `DOMContentLoaded`, or immediately if the
document is already parsed, the entry point initializes the markup with
`data-tick-tock-toggle`, unless `data-tick-tock-no-auto-init` is on `<html>` or `<body>`.
Content added later is initialized with `init(root)`, which creates no duplicates
(see the [component contract](component-contract.md#html-attributes-and-configuration)).
In applications that create the pickers from JavaScript (React, Alpine) the hosts must
not have `data-tick-tock-toggle`, or the page uses the opt-out.

```js
import { DatePicker } from '@shellrent/tick-tock-picker'
import '@shellrent/tick-tock-picker/css'

const picker = new DatePicker('#arrival-picker', {
  locale: 'it-IT', inputId: 'arrival', name: 'arrival', footer: true
})
// When the application removes the component:
// picker.dispose()
```

```js
import { init, format, parse, PlainDate } from '@shellrent/tick-tock-picker'

// HTML fragment loaded from the server after the page has started.
container.innerHTML = html
init(container)

format(new PlainDate(2026, 10, 23), 'd F Y', 'it-IT') // "23 ottobre 2026"
parse('23/10/2026 17:45', 'd/m/Y H:i')                // PlainDateTime 2026-10-23 17:45:00
parse('31/02/2026', 'd/m/Y')                          // null
```

The events keep direct properties, without `detail`: `event.date`,
`event.startDate`/`endDate`, `event.reason`. The declarations map the names of
`eventName()` to `HTMLElementEventMap`; a native listener receives the right payload.
Days and times are `Date | null`, periods can be canonical strings;
`DateValue` keeps this union. Do not convert these values indiscriminately with
`toISOString()`: local days, instants and periods have different meanings.
Forms keep submitting the localized fields, without additional ISO fields.

## jQuery adapter

The core **contains no jQuery code**: it does not look for `window.jQuery`, does not
recognize jQuery objects and does not emit jQuery events. It offers only a generic
extension point (`setEventBridge` in `js/src/dom/event-handler.js`), used by the adapter.
The absence of jQuery is checked on the sources by `tests/unit/public-api.test.js` and on
the core bundles and chunks by `tests/package/check.mjs`.

The adapter works only when it is imported or loaded:
- with `window.jQuery` already there, it registers the plugins at import;
- if jQuery arrives later, while the page loads, it registers them at `DOMContentLoaded`;
- with jQuery imported as a module (no global), call `registerJQueryPlugins($)`.

For TypeScript, also install `@types/jquery` in the application.

```js
import $ from 'jquery'
import { registerJQueryPlugins } from '@shellrent/tick-tock-picker/jquery'

registerJQueryPlugins($)
$('#date').tickTockDatePicker({ locale: 'it-IT' })
$('#date').tickTockDatePicker('update', { footer: true })
$('#date').tickTockDatePicker('show')
$('#date').tickTockDatePicker('confirm', 'application')
$('#date').tickTockDatePicker('dispose')
```

The names are `tickTockDatePicker`, `tickTockDateRangePicker`, `tickTockTimePicker`, `tickTockTimeRangePicker`.
Calendar has no plugin. jQuery objects in the options (for example `container`) are
converted to the DOM element, because the core accepts only elements and selectors.
An object configures only the initial creation;
to change an existing instance use `'update', options`.
The allowed methods are `show`, `hide`, `toggle`, `confirm`, `cancel`, `clear`, `reset`,
`update`, `dispose`. The arguments go to the native signatures, without adding the DOM
element. The plugins return the collection for chaining; for the boolean result or the
instance use `Constructor.getInstance(element)`.
Private methods, the constructor and unknown names are rejected.

`Constructor` exposes the same class as the core imported in the same format.
Repeated registration is idempotent; `noConflict()` restores the previous plugin and
returns the interface, to assign to another name if needed.
The registration enables the event bridge for the instances of that format, even when
they are created with the constructor. The bridge keeps the payload, the propagation and
the `preventDefault` of the show/hide events. With several jQuery objects, the last one
registered is the one used by the bridge.
`data-tick-tock-no-jquery` on the body prevents the registration and disables the bridge.

For script tags only, choose `dist/js/tick-tock-picker.jquery.bundle.js` or `.min.js`:
it includes the core and Popper, exposes `window.tickTockPickerJQuery` and registers the
plugins on `window.jQuery` by itself, even if jQuery is loaded after the adapter in the
same page. Use this bundle instead of the other UMD builds. The UMD bundles of the core
alone keep exposing `window.tickTockPicker`; the one without `.bundle` requires a global
Popper. jQuery is not embedded in any bundle. The regressions use real jQuery 3.7 and 4.

## Verifiable examples

After `npm ci` and `npm run build`, start `npm run dev` and open:

- [JavaScript without a bundler](../examples/integrations/vanilla.html): UMD with Popper.
- [Vite](../examples/integrations/vite/index.html): imports from the package name and CSS.
- [jQuery](../examples/integrations/jquery.html): explicit registration and chaining.
- [Alpine](../examples/integrations/alpine.html): instance kept out of the reactive proxy,
  host ignored by Alpine and disposal in the `destroy` lifecycle.

For Next.js run `npx next dev examples/integrations/next --webpack`, then open `/next`.
The [App Router example](../examples/integrations/next/app/picker.jsx) uses a
`'use client'` component, builds the picker in `useEffect` and removes the instance and
its listeners in the cleanup. The server markup contains only the empty host: do not
render by hand the children managed by the picker. The CSS is imported by the layout.
Unmounting and mounting the component again is also verified in production.

The examples keep HTML labels, events, native submit/reset and localized text.
Alpine uses `destroy` to release the instance; React uses the cleanup of the effect;
Vite also uses the HMR cleanup. Do not pass picker objects through reactive proxies
and do not rebuild the host at every change event.

## Checks and CI

`npm run check` runs lint, unit tests, build, types, consumption of the archive,
production integrations in the three engines and the component suite in Chromium. To
repeat the component suite in the three engines and the time zone matrix, use
`npm run test:browser:all`; `npm run test:browser:time-zones` runs only the `UTC`,
`America/New_York` and `Asia/Kolkata` time zones in Chromium. `npm run test:coverage`
runs the unit tests with coverage and the minimum thresholds.
The `test:types`, `test:package` and `test:integrations` commands use the current build.
`test:integrations:build` prepares the test sites in `.cache/`; `test:integrations`
builds them and tests them with Playwright in Chromium, Firefox and WebKit.

- [public-api.test.js](../tests/unit/public-api.test.js): server import, version,
  same exports in ESM and UMD, `format`/`parse`/`Plain*` without a DOM and match between
  the public runtime options and the declarations, Calendar included.
- [data-api.spec.js](../tests/browser/data-api.spec.js): `init(root)`, initialization
  at `DOMContentLoaded` before a slow image, opt-out and document listeners.
- [tests/types](../tests/types/core.mts): ESM/CommonJS, NodeNext/Bundler resolution,
  callbacks, payloads and expected type errors, jQuery included.
- [tests/package/check.mjs](../tests/package/check.mjs): creates and really installs
  an archive in a temporary project, checks content, exports, imports without a DOM,
  utilities in Node, compilation of the types without the development dependencies of
  the library and Sass configuration of the installed package, RTL/Bootstrap variants
  included.
- [jquery.spec.js](../tests/browser/jquery.spec.js): real jQuery, reasons and arguments,
  payload, preventDefault, opt-out, noConflict, update and cleanup of pending work.
- [tests/integrations/check.mjs](../tests/integrations/check.mjs) and
  [browser.spec.js](../tests/integrations/browser.spec.js): Vite/Alpine/jQuery production
  builds and Next.js prerendering from the installed archive; checks on forms, values,
  reset, cleanup and mounting again in the three engines. JavaScript uses the installed
  UMD builds.

The [CI workflow](../.github/workflows/ci.yml) runs on pull requests and on `main` with
Node 24 and `npm ci`; the jobs are in the shared [checks workflow](../.github/workflows/checks.yml):

- **Lint, unit tests and build:** lint, unit tests with coverage, build, types, installed
  package and the npm archive; `dist/` and the archive are the `build` artifact, used by
  the following jobs and published by the release workflow.
- **Components:** the component suite in Chromium, Firefox and WebKit (time zone
  Europe/Rome), and the time zone matrix in Chromium (`chromium-utc`,
  `chromium-new-york` and `chromium-kolkata` projects) for values, forms, sessions and
  requirements.
- **Integrations:** the examples built from the installed archive and the documentation
  site, in the three engines.

Every job uploads its JUnit report, and the build job also the coverage. Reports and
traces of failures stay for seven days.

On GitHub, the ruleset of `main` requires a pull request, the checks of these jobs and
CodeQL code scanning; release tags (`v*`) can be created, moved or deleted only by the
repository administrators. Dependabot proposes weekly updates of the development
dependencies and of the actions, which are pinned to a commit.

## Documentation site

The site at [tick-tock-picker.shellrent.dev](https://tick-tock-picker.shellrent.dev/) is
built with VitePress from the repository (`.vitepress/config.mjs`):

- the README is the home page;
- the public documents are its pages: the usage guide, the contracts and the changelog.
  Internal documents, such as the project context, are excluded;
- relative links to files that are not pages (tests, examples, workflows, internal
  documents) are rewritten to GitHub, so the same Markdown works on GitHub and on the
  site.

`npm run docs:dev` serves the site in development and `npm run docs:build` builds it
into `.vitepress/dist/`; `npm run test:site` builds the site and tests its pages and
demos. The [Pages workflow](../.github/workflows/pages.yml) builds and deploys the site
to GitHub Pages at every push to `main`. The integration job of the CI builds it and
tests it in the three engines.

## Publication

Releases start only from `vX.Y.Z[-pre]` tags. The [release workflow](../.github/workflows/release.yml)
runs the same checks and then [`build/release.mjs`](../build/release.mjs) in the `npm`
environment, with trusted publishing (OIDC) and no token. The script:

- fails if the tag is not exactly `v` followed by the `version` of `package.json`;
- chooses the dist-tag: `next` for prereleases (a version with `-`), `latest` for
  stable versions;
- fails with an explicit message if the version is already in the registry, without
  overwriting anything;
- publishes exactly the archive verified by the `build` job, found in
  `.cache/packages/`, with scripts disabled, without rebuilding or reinstalling the
  dependencies. The archive is staged with `npm stage publish`, and it goes live only
  when an owner of the npm organization approves it with 2FA; npm adds the provenance.

The rules are tested in [release.test.js](../tests/unit/release.test.js).
`RELEASE_TAG=vX.Y.Z node build/release.mjs --dry-run`, with the archive in
`.cache/packages/`, runs every check locally and shows what would be published, without
uploading anything. `--direct` publishes at once with `npm publish` instead of staging
the archive, and `--otp=<code>` passes a code of an authenticator app: they are meant
for the first publication, done by hand.

## Release flow

The tag must point to a commit where the `version` of `package.json` is already the new
version: a tag created on a commit with the previous version makes the release fail.

1. **Version change**, in a pull request like every change to `main`:
   `npm version <increment> --no-git-tag-version` updates `package.json` and
   `package-lock.json` without creating the tag. The most common increments are:

   | From | Command | To |
   | --- | --- | --- |
   | `0.0.1` | `npm version preminor --preid rc` | `0.1.0-rc.0` (first release candidate of a minor) |
   | `0.1.0-rc.0` | `npm version prerelease --preid rc` | `0.1.0-rc.1` (next release candidate) |
   | `0.1.0-rc.1` | `npm version minor` | `0.1.0` (stable version) |
   | `0.1.0` | `npm version patch` | `0.1.1` |
   | `0.1.0-rc.0` | `npm version premajor --preid rc` | `1.0.0-rc.0` (first release candidate of a major) |
   | `1.0.0-rc.0` | `npm version major` | `1.0.0` (stable version) |

   In the same commit, move the `Unreleased` entries of the [CHANGELOG](../CHANGELOG.md)
   to a section with the new version and the date, and update the links at the bottom.
2. **Tag**, after the merge: create the `v<version>` tag from an up-to-date `main` and
   push it, for example `git tag -a v1.0.0 -m "v1.0.0"` and `git push origin v1.0.0`.
3. **Staging:** the release workflow of the tag repeats the checks and, if they pass,
   stages the verified archive on npm. The log reports the version and the dist-tag used.
4. **Approval:** an owner of the npm organization approves the version in the
   *Staged Packages* tab of the package on npmjs.com (or with `npm stage approve <id>`),
   with 2FA: only then is it published, with provenance.
5. **Check:** `npm view @shellrent/tick-tock-picker dist-tags` shows `next` or `latest`.
   Check the dist-tags after every publication. If a prerelease that follows a stable
   version moved `latest`, put it back on the stable version with
   `npm dist-tag add @shellrent/tick-tock-picker@<stable> latest`.

Do not try to overwrite an existing version: to fix a release, publish a new version.
The runtime version and the banner follow `package.json` automatically.

**First publication.** A trusted publisher can only be configured in the settings of a
package that already exists, so a maintainer who owns the npm organization publishes the
first version by hand, with 2FA, from the archive verified by the tag workflow:

```sh
# The archive of the tag run: gh extracts the artifact only into an empty folder.
rm -rf .cache/packages /tmp/tick-tock-picker-build && mkdir -p .cache/packages
gh run download <run-id> -n build -D /tmp/tick-tock-picker-build
cp /tmp/tick-tock-picker-build/.cache/packages/*.tgz .cache/packages/
npm login
RELEASE_TAG=v<version> node build/release.mjs --direct --dry-run
RELEASE_TAG=v<version> node build/release.mjs --direct
npm logout
```

The artifact of the tag run stays for seven days: if it has expired, run the tag workflow
again before publishing. The `Stage on npm` job of that first tag run fails with `E401`,
because no trusted publisher exists yet: reject its approval, or let it fail.

Then, in the package *Settings* on npmjs.com: GitHub Actions trusted publisher
(`shellrent`, `tick-tock-picker`, workflow `release.yml`, environment `npm`) and
*Require two-factor authentication and disallow tokens*. From the next version on, the
flow above applies.

References: [Node.js exports](https://nodejs.org/api/packages.html#conditional-exports),
[TypeScript resolution](https://www.typescriptlang.org/docs/handbook/modules/reference.html),
[Alpine lifecycle](https://alpinejs.dev/globals/alpine-data),
[Next.js client boundary](https://nextjs.org/docs/app/api-reference/directives/use-client).

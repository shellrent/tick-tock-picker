# Instructions for AI agents

These instructions apply to the whole repository. Before making changes, read
[the project context](docs/ai-project-context.md) and the [README](README.md).

## Goal and identity

- Maintain a JavaScript library of date pickers, date range pickers and time pickers,
  independent of frameworks and customizable in its look.
- npm name: `@shellrent/tick-tock-picker`. Project name: Tick Tock Picker.
- Author: Tobia Zanarella. Project license: MIT. The library is an original work written
  from scratch; the few helpers adapted from Bootstrap keep their attribution (see
  [LICENSE](LICENSE)).
- Public repository [github.com/shellrent/tick-tock-picker](https://github.com/shellrent/tick-tock-picker)
  (`git@github.com:shellrent/tick-tock-picker.git`), default branch `main`. The package is
  public on the npm registry, in the npm organization `shellrent`.
- No npm token in the repository or in the secrets: the [release workflow](.github/workflows/release.yml)
  starts only from `vX.Y.Z[-pre]` tags, uses trusted publishing (OIDC) and runs
  `build/release.mjs`, which stages the version on npm; an owner publishes it by
  approving it with 2FA. Do not create release tags, publish or approve versions without
  an explicit request from the maintainer.

## Planned work and decisions in force

- Work is planned in the [GitHub issues](https://github.com/shellrent/tick-tock-picker/issues).
  Before making changes, read the issue, including its comments, and respect its
  acceptance criteria and dependencies.
- The decisions taken after task 7 are listed in
  [Decisions in force after task 7](docs/ai-project-context.md#decisions-in-force-after-task-7).
  Where they contradict a contract in `docs/`, **the decision prevails** until the issue
  that changes code, tests and contract together. Do not realign the code to a
  superseded rule.
- **Issue numbers.** GitHub issues are cited as `GH-n` in commits, sources and documents
  (GitHub links `GH-n` in commit messages); `#n` is used only in the text of issues and
  pull requests on GitHub. In the sources, tests and documents, `#1`–`#31` and "task
  1–7" are the numbers of the tasks completed before the move to GitHub: keep them as
  historical references, do not turn them into links.
- One branch per issue (`<type>/<GitHub number>-<description>`, for example
  `feat/12-week-presets`) and a pull request to `main`. Close an issue only after
  verifying all its acceptance criteria, with a comment that reports commits and checks.
- Pull requests: "closes #n" in the description, so the issue closes at merge. The
  description reports what changes, the checks run and the **choices to confirm**, which
  enter the project context after confirmation.

## Way of working

- Check the branch and `git status` before making changes and respect the work already
  there. Proceed in small tasks and commits, as agreed.
- Limit changes to the requested task. Record problems that belong to later tasks
  without widening the change.
- Code, identifiers, documentation, commit messages, issues and pull requests in English;
  conversations with the maintainer in Italian.
- Public documents (README, usage guide, contracts, changelog, site) describe the
  library only: no internal tools, services or projects of the maintainer's company.
- Use `package.json` and `package-lock.json` as the reference for dependencies and
  commands. Update the lockfile when dependencies change.
- Do not edit by hand or version `dist/`, `node_modules/`, reports or caches. Change the
  sources and regenerate the outputs with the build.
- Keep README and agent documentation up to date when commands, architecture, decisions
  or task status change. Do not record as done work that has not been verified.
- The [usage guide](docs/usage.md) is for integrators; the contracts stay the reference
  for developers. When options, defaults, attributes, events, methods or exports change,
  update the guide: `tests/unit/usage-docs.test.js` compares its option tables with
  `DefaultType`/`Default`, and `tests/browser/usage-docs.spec.js` runs the examples marked
  `<!-- smoke -->`. Every change visible to users adds an entry under "Unreleased" in the
  [changelog](CHANGELOG.md). A new requirement scenario also goes into the demo
  (`examples/main.js`), where `smoke.spec.js` compares the `FormData` with the fields.
- Keep `docs/` as the operating reference for agents: the context collects status,
  decisions and open problems; a contract describes verified behavior and invariants and
  links the relevant regressions. Avoid duplicating counts or turning these documents
  into a log of runs. Clearly separate current behavior, agreed decisions and planned
  work.

## Technical guidelines

- Keep the core independent of jQuery and of other frameworks. Integrations must be
  optional and separate from the behavior of the pickers. Follow the
  [distribution contract](docs/distribution-contract.md): server imports without DOM,
  creation only on the client, consistent exports and types. **The core contains nothing
  jQuery** (checked by `tests/unit/public-api.test.js` on the sources and by
  `tests/package/check.mjs` on the bundles). Everything about jQuery is in the optional
  adapter `js/jquery.js`, which uses the generic extension point `setEventBridge` of
  `dom/event-handler.js` and registers itself when it finds `window.jQuery`.
  Do not set `sideEffects: false`: the data API and the CSS have needed side effects.
  The data API is in `js/src/data-api.js` (#24): the import only registers the
  components, the `click`/`keyup` document listeners are created with the first picker
  and the entry point initializes the markup at `DOMContentLoaded`; `init(root)` must not
  create duplicates. The runtime version comes from `package.json`; change the types in
  `types/` and regenerate `dist/types/`, without editing generated declarations or chunks
  by hand.
- Events and HTML attributes follow the [component contract](docs/component-contract.md);
  classes and CSS variables the [theme contract](docs/style-contract.md).
  All generated classes and custom properties use `tick-tock-`, states included.
  Avoid blind global replacements: check producers and consumers of every name and the
  attributions of the sources.
- Dates, times and ranges follow the [value contract](docs/value-contract.md).
  Use shared parsers and validators for configuration, typing and forms; do not add
  fallbacks to `Date.parse` for localized values. Keep the last valid model while the
  user types invalid text and copy `Date` objects at the API boundaries.
  Configuration accepts only the technical format, `Date` or the time-zone-free values of
  `js/src/util/plain-date.js` (#9); `Date.parse` and `new Date('…')` are forbidden in the
  sources (ESLint rule). The TimePicker state is a `PlainTime` (#14); the state of date
  pickers with a time is a `PlainDateTime` (#15); days, periods and the calendar use
  `PlainDate` (#29). `Date` objects exist only at the boundaries (incoming configuration,
  `date` of events, public predicates and callbacks).
  The text of date and time fields uses the PHP token engine of `js/src/util/format.js`
  (#10, #14), never `Intl` for values; the format decides the time columns and
  `minutes`/`seconds` are only filters: the issue that changes this updates code, tests
  and `docs/value-contract.md` together.
- Semantic validation of the configuration goes through `_validateConfig` after the
  merge and the type check, before the instance is registered. Keep the values offered
  by the controls, typed values, constraints and emitted payloads aligned.
- Consider creation, update and destruction of instances, including listeners, timers,
  Popper and inner components, when changing the lifecycle. Follow the
  [lifecycle contract](docs/lifecycle-contract.md): prepare views before replacing them,
  use `ResourceScope` for listeners and timers, distinguish selection, opening snapshot
  and reset value. A failed update must keep the valid view; the application nodes of
  the host do not belong to the picker.
- Follow the [interaction contract](docs/interaction-contract.md) for keyboard, ARIA,
  forms and localization. The popup is non-modal: Tab leaves it; with a footer it
  cancels, while submit confirms valid text without waiting for the debounce. Keep the
  names and localized values of the fields, HTML labels and stable IDs. Use `labels` for
  UI texts and messages, passing them on to the inner components too.
- Styles keep only what the pickers need, in a standalone theme. Base rules must coexist
  with the host application. Use `scss/tick-tock-picker.scss` and only the modules its
  entry points reach; do not bring back global resets, utilities or variables of a
  framework. The Bootstrap and RTL variants must compile on their own. Keep source maps
  portable and check external popups when token inheritance changes.
- A header alone does not prove where a file comes from. Keep the attributions that
  actually apply (the Bootstrap-derived helpers listed in [LICENSE](LICENSE)); if a
  non-trivial fragment is taken from another MIT project, keep its notice in the file,
  add it to LICENSE and point it out in the pull request. Never assign a license to
  someone else's code automatically.

## Checks

- Recommended environment: Node.js 24 LTS, selected through `.nvmrc`; reproducible
  install with `npm ci`.
- `npm run lint`: ESLint, Stylelint and `knip` (`npm run lint:dead`), which fails on
  unused files, exports and dependencies. Do not add exceptions to `knip.json` to make
  dead code pass: remove it. New entry points (bundle entries, examples, type tests, the
  site) are declared in `entry`. `knip` does not see class methods that are never
  called: check them by hand when removing a feature.
- `npm test`: Vitest unit tests in `tests/unit/`. `npm run test:coverage` adds coverage
  of `js/src` with minimum thresholds, which are raised when coverage grows and never
  lowered to make a change pass.
- `npm run build`: JS and CSS build with minified versions and source maps.
- `npm run test:browser`: build and Playwright tests in Chromium. Install the browser
  with `npx playwright install chromium` when needed.
- `npm run test:browser:all`: the same suite in Chromium, Firefox and WebKit, plus the
  time zone matrix; install the three engines and their libraries with Playwright.
  For interactions, forms, focus, layout and CSS run the full matrix when the
  environment allows it.
- `npm run test:browser:time-zones`: values, forms, sessions and requirements in
  Chromium in the `UTC`, `America/New_York` and `Asia/Kolkata` time zones (projects in
  `playwright.config.mjs`). New suites that depend on dates and times are added to that
  matrix. A test tied to a specific time zone declares it with `test.skip` on the
  `timezoneId` of the project.
- `tests/browser/requirements/` collects the functional requirements; a new requirement
  starts as `test.fixme` naming its issue, and the issue that implements it turns it into
  `test`, keeping the title. Do not remove a `fixme` without implementing it.
- `npm run test:types`: ESM/CommonJS type contracts in NodeNext and Bundler.
- `npm run test:package`: creates and installs an archive in a temporary project,
  checks exports, server import, contents and the consumption of the types.
- `npm run test:integrations`: build and tests of the plain JavaScript, Vite, jQuery,
  Alpine and Next.js examples in the three engines. It needs the same browsers as the
  full matrix. These three commands assume an up-to-date build.
- `npm run test:site`: builds the documentation site (`.vitepress/`, `site/`) and tests
  its pages and demos. The site publishes the README and the public documents listed in
  `PAGES` of `.vitepress/config.mjs`: add a new public document there. Relative links to
  other files are rewritten to GitHub; the build fails on any other dead link.
- `npm run check`: lint, unit tests, a single build, types, package, integrations in the
  three engines and components in Chromium. The CI ([checks.yml](.github/workflows/checks.yml))
  also runs the component suites in the three engines and in the time zone matrix, the
  site tests, and keeps the archive as an artifact. The release workflow publishes
  exactly that archive without rebuilding it. An ordinary run never publishes.
- Choose the checks according to the change: for functional fixes add meaningful
  regressions and run the relevant checks; for documentation-only changes verify links,
  commands and `git diff --check`.
- Browser regressions also check identity, attributes, configuration, events,
  selections and lifecycle. Their success does not certify every parsing path in every
  locale, accessibility or the complete integration of forms. For namespace changes
  verify together emitted and listened events, `eventName`, `getInstance`, the data API
  and the cleanup of listeners.
- The jQuery tests use the real versions 3.7 and 4, also without a global. Keep
  idempotent registration, noConflict, opt-out, method signatures, reasons,
  `preventDefault` and cleanup. The examples check the installed archive, localized
  forms and removal/remount in Alpine and React/Next.js.
- Value tests include Node in separate time zones, DST and a browser test west of UTC.
  When changing the parser, keep the regressions on non-existent dates, zero timestamps,
  hidden precision, periods, ranges and isolation of `Date` objects. Timestamps and ISO
  forms with `T`, `Z` or an offset in the configuration were removed with #9. Since #15
  the times skipped or repeated by daylight saving time are kept as chosen: keep the
  requirements in `requirements.spec.js` that prove it.
- When changing sessions or rebuilds, keep the regressions on null, event order, separate
  snapshot and reset, rejected updates, partial children, pending timers, external
  containers and cleanup after dispose, also inside callbacks.
- The theme tests are in `tests/unit/styles.test.js` and `tests/browser/styles.spec.js`:
  keep namespace, fallbacks, Sass configuration, artifacts, coexistence with the host
  styles, RTL, reduced motion, forced colors (`forced-colors`) and light/dark themes.
- The `accessibility.spec.js`, `forms.spec.js` and `responsive.spec.js` suites check
  roles/names and axe, navigation and focus, native forms and resize/simulated touch.
  Keep the tests of Tab in external menus, explorable disabled cells, keyboard limits,
  pending text, snapshots and timers during resize, reset from real buttons, prevented
  resets and queued work after dispose. The axe analyses go through
  `tests/browser/support/axe.js`, with explicit WCAG 2.2 AA rules (`target-size`
  included): use it in new scenarios too. Automatic checks do not certify WCAG or every
  screen reader and device.
- In the final report, state what changed, which checks were run and any limits or
  problems still open.

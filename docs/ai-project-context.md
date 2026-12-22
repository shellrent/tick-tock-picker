# Project context for AI agents

This document collects decisions, status and open problems, so that agents can pick up
the work without depending on a chat history. Operating instructions are in
[AGENTS.md](../AGENTS.md); development commands and build outputs are in the
[README](../README.md). Identity, attributes, configuration and events are defined in
the [component contract](component-contract.md); parsing, values and validation in the
[value contract](value-contract.md); sessions, updates and resources in the
[lifecycle contract](lifecycle-contract.md); CSS, Sass and customization in the
[theme contract](style-contract.md); keyboard, accessibility, forms and localization in
the [interaction contract](interaction-contract.md); exports, types, integrations, CI and
releases in the [distribution contract](distribution-contract.md). The integrator's
guide is [usage.md](usage.md).

## Goal and identity

A JavaScript/npm package of date, date range, time and time range pickers and a
calendar, usable with plain JavaScript and in applications based on jQuery, Alpine,
Vite, Next.js and other environments. The look must be customizable without a CSS
framework.

| Topic | Decision |
| --- | --- |
| Package | `@shellrent/tick-tock-picker`, public on the npm registry, in the npm organization `shellrent` |
| Author and license | Tobia Zanarella, MIT. The library is an original work written from scratch; the few helpers adapted from Bootstrap (MIT) keep their attribution in their headers and are listed in [LICENSE](../LICENSE) |
| Repository | Public on GitHub, [shellrent/tick-tock-picker](https://github.com/shellrent/tick-tock-picker), default branch `main`. Locally in `~/projects/github/tick-tock-picker/` |
| History | The repository starts from a snapshot of the code at version `1.0.0-rc.0`; the earlier history stayed in the previous private repository and is not published |
| Issues | GitHub issues, cited as `GH-n` in commits, sources and documents. `#1`–`#31` and "task 1–7" are the numbers of the tasks completed before the move to GitHub: they stay in sources, tests and documents as historical references, and are not GitHub links |
| Releases | GitHub Actions with npm trusted publishing (OIDC, no token in the repository): see the [distribution contract](distribution-contract.md#release-flow) |
| Documentation site | VitePress, with the repository as its source; the README is the home page. Published by GitHub Pages at [tick-tock-picker.shellrent.dev](https://tick-tock-picker.shellrent.dev/) |
| Language | Code, documentation, commits, issues and pull requests in English |
| Public prefix | `tick-tock` for classes, custom properties, attributes, events and instance keys |

The sibling project [Super Select](https://github.com/shellrent/super-select) shares
structure, build, theme approach, base code, CI and release flow; when a convention is
changed in one project, consider the other.

## Decisions in force after task 7

After task 7 the maintainer reviewed some choices and asked for new features, carried
out in tasks #1–#30. Every decision below is applied in the code, the tests and the
contracts.

| Topic | Decision in force | Tasks | How it is applied |
| --- | --- | --- | --- |
| Value model | `PlainDate`/`PlainTime`/`PlainDateTime` objects without time zone; `Date` only at the boundaries and in events for convenience. The value submitted with the form is the one shown. Times that do not exist or repeat because of daylight saving time are kept as chosen | #9, then #10, #14, #15, #29 | With #9: `Plain*` types, configuration only in the technical format, `value`/`technicalValue`/`plain` in events, `Date.parse` forbidden. With #14 the TimePicker state is a `PlainTime`; with #15 the state of date pickers with a time is a `PlainDateTime` and times skipped or repeated by daylight saving time are kept. With #29 days, periods and the calendar use `PlainDate`: the state no longer contains `Date` |
| Configuration values | Only the fixed technical format: `Y-m-d`, `Y-m-d H:i:s`, `H:i:s`, `Y-m`, `Y`, `o-\WW`, `Y-\Qq`, or `Date`/`Plain*` from JavaScript | #9, #12 | With #12 the `disabledDates` predicates receive a `PlainDate` and every rejected value names its technical format |
| Display formats | One engine with PHP-style tokens, `format` option. Without `format`, defaults from a fixed table: `it` → `d/m/Y`, `H:i`; `en-US` → `m/d/Y`, `h:i A`; others → `Y-m-d`, `H:i:s` | #10, #13, #14, #15 | #10: token engine and locale defaults, `inputDateFormat`/`inputDateParse` removed. #14: TimePicker and the time part of date pickers from the same table, independent of `minutes`/`seconds`. #15: without `format` a date picker is date only, `format: 'datetime'` uses the date and time of the table. #13: `format` also for periods, with the technical format as default |
| Typed input | Accepted only in the configured format | #10, #13, #14 | Dates, periods and times |
| Time and date-time | The format decides columns and the 12/24-hour cycle; time tokens replace the `timepicker` option; `format: 'datetime'` asks for the default date and time of the locale; `defaultTime` option | #14, #15 | `minutes` and `seconds` are only filters (array or function); `timepicker` throws a `TypeError`; `defaultTime` for days chosen without a time and for Today |
| Week | `firstDayOfWeek` from 0 to 6, default 1; in week selection rows always start on Monday; technical formats with a hyphen (`2026-W45`, `2026-Q4`) | #13 | Applied |
| jQuery | Not a dependency. The core contains no jQuery code. An optional adapter (`./jquery`, `*.jquery.*` bundles) offers the `tickTock*` plugins and registers itself when `window.jQuery` exists (or at `DOMContentLoaded`); `registerJQueryPlugins($)` for a non-global jQuery | #8 | Applied |
| Popup | Non-modal, `tick-tock-` prefix for classes and custom properties | — | Applied |
| Existing inputs | The pickers can enhance `<input>` elements already in the page; prefilling comes from the `value` written by the server | #11, #16 | One `<input>` or the two inputs of a container; attributes and labels kept; `value` read with `format` as initial selection and reset value; given back with `dispose()` |
| `required` | With existing inputs the attribute decides; with generated inputs the default is `false` | #19 | In a range both fields. Unreadable text shows an example in the format (`invalidDate`/`invalidTime`); a readable value outside the constraints `unavailableDate`/`unavailableTime` |
| Ranges | `allowDisabledInRange` (default `false`), optional `maxRange`, presets computed from today; a selection is never cancelled silently | #21 | Active segment rules, periods beyond the limit disabled while the "to" is chosen, `maxRange` in periods (an `H:i:s` duration in the TimeRangePicker) with the `rangeTooLong` message, presets as pairs or functions of today, disabled outside the constraints and with `aria-pressed` |
| Endpoint order | A range that ends before it starts has its own message when the order is the only problem; limits, disabled dates and times not offered keep `unavailableDate`/`unavailableTime` | GH-14 | `rangeReversed` for days and periods; `timeRangeReversed` for two times of the same day and for the TimeRangePicker without `allowOvernight` |
| Validity of the text | `getValidity()` and `validityChange` expose the errors of the fields with stable reasons. The state at creation is only readable. While typing, an error is notified at once and the return to valid only when the text becomes the value. `pending` is only in the method. The `invalid` option stays visual | GH-15 | One source, `_fieldErrors`, for messages, native validity and reasons; one event per operation, queued in a microtask. With jQuery the event arrives through the adapter, the method is read from the instance |
| Clicked element | The element clicked in the popup or in a Calendar stays in the document until its click has finished: the view is redrawn at once and the old fragment is removed in the following task, instead of updating the cells in place. `dispose()` during the click removes it at once. The clear button keeps stopping its click. With `container` the application's menu must also accept the clicks inside the container | GH-16 | Applied once in `BaseComponent` with `util/clicked-node.js`; the fragment is hidden, marked `data-tick-tock-leaving` and its fields are disabled |
| Time ranges | `TimeRangePicker` component with the `allowOvernight` option | #16, #21 | Two segments in one field, two inline TimePickers in the popup, `overnight` in events, existing inputs, jQuery plugin, `maxRange` |
| HTML attributes | An empty attribute means the option is present (`true` for booleans); an invalid `data-tick-tock-config` is an error; JSON with `%` stays JSON. Aligned with Super Select before 1.0.0, because it would be a breaking change afterwards | #30 | `normalizeData` keeps `''` and tries `JSON.parse` before the encoded form, `Config` translates the empty attribute from the type in `DefaultType`, `Manipulator.getJsonAttribute` throws a `TypeError` |
| API | `init(root)`, initialization at `DOMContentLoaded`, exports of `Calendar`, `format`/`parse` and `Plain*` | #24 | `init(root)` without duplicates, initialization at `DOMContentLoaded` (or at once on an already parsed document) with the `data-tick-tock-no-auto-init` opt-out, a single `click`/`keyup` document listener from the first instance, exports in ESM, CommonJS and `window.tickTockPicker` |
| Coverage | The 90% target applies to unit and browser coverage merged together, not to the unit coverage alone; it does not block releases | #31, now GH-1 | The unit thresholds in `vitest.config.mjs` sit just below the measured values |

## Source map

| Path | Responsibility |
| --- | --- |
| `js/index.esm.js`, `js/index.umd.js` | Entry points: components, `init`, `format`/`parse`, `Plain*` and automatic initialization |
| `js/src/data-api.js` | Data API: component registry, `init(root)`, `DOMContentLoaded` and shared document listeners |
| `js/src/date-picker.js` | Single picker, derived from DateRangePicker |
| `js/src/date-range-picker.js` | Date fields, popup, coordination of calendar and times |
| `js/src/time-picker.js`, `js/src/time-range-picker.js` | Time selection, dropdown and inline modes; time ranges |
| `js/src/calendar.js` | Calendar rendering and interaction |
| `js/src/base-component.js`, `js/src/picker-component.js` | Preparation and replacement of views, sessions and common lifecycle |
| `js/src/util/`, `js/src/dom/` | Date/time logic, configuration, events and DOM helpers |
| `js/src/util/resource-scope.js`, `js/src/util/host.js` | Listeners and timers of a view, restoration of the host |
| `js/src/util/form-controller.js`, `picker-accessibility.js` | Forms, accessible validation, labels and descriptions |
| `js/src/util/labels.js`, `calendar-navigation.js`, `focus-state.js` | Dictionaries, focus arithmetic and restoration during updates |
| `js/src/util/value-parser.js`, `value-validation.js` | Shared parsing, copies and formatting; semantic normalization, limits and ranges |
| `js/src/util/format.js` | Display formats with PHP tokens: `compileFormat`, `formatValue`, `parseValue`, `getDefaultFormat` |
| `js/src/util/plain-date.js` | `PlainDate`, `PlainTime`, `PlainDateTime`: values without time zone and calendar arithmetic without `Date` |
| `types/`, `js/jquery.js` | Public declarations and the optional jQuery adapter |
| `scss/` | Standalone theme, tokens, local base, helpers and Bootstrap variant |
| `build/` | Rollup, Sass, PostCSS, minification, banner, types and `release.mjs` |
| `examples/` | Vite demo from the sources: a form for each scenario of the requirements with the submitted `FormData`, locale, theme and color selectors |
| `examples/integrations/`, `tests/package/`, `tests/integrations/` | Examples and consumption of the installed archive, Vite/Next production builds, framework cleanup |
| `.vitepress/`, `site/` | Documentation site: configuration, theme and the pages that exist only on the site (demos) |
| `.github/` | CI, release and Pages workflows, Dependabot, issue and pull request templates |
| `tests/unit/`, `tests/browser/`, `tests/site/` | Vitest unit tests; Playwright suites of the page and generated bundles; tests of the built site |
| `docs/` | Usage guide, contracts and this context |

Popper is a peer dependency and a development dependency. The build creates ESM and UMD
with Popper external, plus UMD with Popper included; the UMD global is `tickTockPicker`.
The Sass entry point is `scss/tick-tock-picker.scss`. The default and Bootstrap CSS
variants compile on their own, RTL and minified included. The theme adds no page reset
or foreign components; classes and custom properties use `tick-tock-`.

## Current status

Tasks 1–7 (foundation, identity, values, lifecycle, theme, accessibility and forms,
distribution) and the later tasks #1–#30 are complete: the behavior they produced is
described in the contracts, which link the regressions. Version `1.0.0-rc.0` is the
last version released before the move to GitHub. Version `1.0.0` (tag `v1.0.0`,
2026-12-18) is the first stable version and the first one on the public npm registry;
it has the same component as `1.0.0-rc.0`. It was published by hand from the archive
of the tag run, because a trusted publisher can only be configured on a package that
exists; staging it also left the deprecated `0.0.0-stage` placeholder on npm. `1.0.1`,
with the same component, is the first version published by the release workflow with
trusted publishing and provenance: from then on every version follows the
[release flow](distribution-contract.md#release-flow). Version `1.1.0` (2026-12-22) adds
the message for a reversed range (GH-14), `getValidity()` with `validityChange` (GH-15)
and the clicked element kept in the document (GH-16).

The move to GitHub (2026-12-18) renamed the package to `@shellrent/tick-tock-picker`,
translated the documentation into English, replaced the previous CI with GitHub
Actions (`.github/workflows/`) and the release with npm trusted publishing, and added
the documentation site. The component did not change.

`overrides` in `package.json` gives VitePress 1.6.4 the version 6.4.6 of Vite, accepted by
its Vue plugin: the 5.x it asks for has known vulnerabilities in its development server
and no fix. Remove it when a stable VitePress uses a fixed Vite. It concerns only the
site: the project itself uses Vite 8, and the package does not contain it.

The browser suites run in Europe/Rome in Chromium, Firefox and WebKit, and the value,
form, session and requirement suites also in `UTC`, `America/New_York` and
`Asia/Kolkata` (Chromium). The functional requirements in
`tests/browser/requirements/` are all implemented. Firefox and WebKit need the system
libraries of Playwright (`npx playwright install-deps`); without them, as in a fresh WSL,
only Chromium runs locally and the CI checks the three engines.

## Open work

- [GH-1](https://github.com/shellrent/tick-tock-picker/issues/1): merged coverage of
  unit tests and the Chromium Playwright suites, with a 90% target on lines and branches.
- [GH-2](https://github.com/shellrent/tick-tock-picker/issues/2) (to be confirmed): the
  base code shared with Super Select in a common package.
- **Manual checks of the host application:** the automatic suites do not certify WCAG,
  every screen reader or physical touch devices and virtual keyboards. Repeat contrast,
  focus and assistive reading after customizing tokens, renderers or the form structure;
  passing axe is not an accessibility certification.

## How to maintain this documentation

After every task, update status, decisions and solved problems. Keep operating
instructions in `AGENTS.md`, status and decisions in this document, runtime identity in
`component-contract.md`, values in `value-contract.md`, sessions and resources in
`lifecycle-contract.md`, the theme in `style-contract.md`, interaction, forms and
localization in `interaction-contract.md`, exports, types, integrations, CI and releases
in `distribution-contract.md`. For every substantial invariant keep the link to the
relevant regression. Consolidate superseded paragraphs and avoid a log of test runs.
`CLAUDE.md` includes `AGENTS.md` with the `@AGENTS.md` directive and must not become a
second source of instructions.

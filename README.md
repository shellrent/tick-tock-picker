<p align="center" class="readme-logo">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/shellrent/tick-tock-picker/main/docs/assets/tick-tock-picker-logo-dark.svg">
    <img src="https://raw.githubusercontent.com/shellrent/tick-tock-picker/main/docs/assets/tick-tock-picker-logo.svg" alt="Tick Tock Picker" width="530">
  </picture>
</p>

<p align="center">
  Date, date range and time pickers in plain JavaScript, without jQuery.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@shellrent/tick-tock-picker"><img src="https://img.shields.io/npm/v/@shellrent/tick-tock-picker" alt="npm version"></a>
  <a href="https://github.com/shellrent/tick-tock-picker/actions/workflows/ci.yml"><img src="https://github.com/shellrent/tick-tock-picker/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>

**[Documentation and demos](https://tick-tock-picker.shellrent.dev/)**

Tick Tock Picker is a set of framework-independent pickers for dates, date ranges,
periods and times, with a customizable look:

| Component | Use |
| --- | --- |
| `DatePicker` | A date, a date with a time, or a period (week, month, quarter, year) |
| `DateRangePicker` | A "from/to" range of the same values, with presets |
| `TimePicker` | A time, in a popup or inline |
| `TimeRangePicker` | A "from/to" range of times in one field, also across midnight |
| `Calendar` | A calendar without field or popup, whose events you listen to |

- **The submitted value is the one shown, with no time zones.** The form sends the text
  of the field: `23/10/2026 09:30` is 09:30 on 23 October everywhere. Dates and times
  are plain values (`PlainDate`, `PlainTime`, `PlainDateTime`), never shifted by the
  browser time zone or by daylight saving time.
- **PHP-style formats** (`d/m/Y`, `Y-m-d H:i`, `h:i A`…) with a default for each locale:
  typed text is accepted only in the format of the field, and the format decides which
  time columns are shown.
- **Native forms:** pickers adopt the `<input>` elements written by the server, keeping
  `name`, `id`, labels and attributes; submit, `FormData`, reset, `required` and
  validation messages work without extra code.
- **Accessible:** keyboard navigation, ARIA grids and names, a non-modal popup, visible
  focus, reduced motion and forced colors, checked with axe against WCAG 2.2 AA rules.
- **Standalone theme:** no CSS framework needed, Sass variables and CSS custom
  properties, light and dark themes, RTL, and a variant with the Bootstrap look.
- **No dependencies but Popper**, for positioning; an optional jQuery adapter, an HTML
  data API and TypeScript declarations. Works with or without a bundler, and in Vite,
  Alpine, React/Next.js and jQuery pages.

## Installation

```sh
npm install @shellrent/tick-tock-picker @popperjs/core
```

```js
import { DatePicker, DateRangePicker } from '@shellrent/tick-tock-picker'
import '@shellrent/tick-tock-picker/css'              // default theme
// import '@shellrent/tick-tock-picker/css/bootstrap' // or the Bootstrap look
```

Without a bundler, load the CSS and the UMD bundle, which includes Popper and exposes
`window.tickTockPicker`:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@shellrent/tick-tock-picker/dist/css/tick-tock-picker.min.css">
<script src="https://cdn.jsdelivr.net/npm/@shellrent/tick-tock-picker/dist/js/tick-tock-picker.bundle.min.js"></script>
```

## Usage

### From HTML

Elements with `data-tick-tock-toggle` are initialized when the page is loaded. Options
are `data-tick-tock-*` attributes in kebab-case. On an `<input>` written by the server,
the picker adopts it: its `value` becomes the initial selection and the value restored
by a form reset. For content added later, call `init(container)`.

```html
<label for="arrival">Arrival</label>
<input type="text" id="arrival" name="arrival" value="10/23/2026"
  data-tick-tock-toggle="date-picker" data-tick-tock-locale="en-US" data-tick-tock-format="m/d/Y">

<div data-tick-tock-toggle="time-range-picker" data-tick-tock-format="H:i" data-tick-tock-allow-overnight="true">
  <label for="from">From</label> <input type="text" id="from" name="from" value="22:00">
  <label for="to">To</label> <input type="text" id="to" name="to" value="06:00">
</div>
```

### From JavaScript

```js
import { DateRangePicker, TimePicker } from '@shellrent/tick-tock-picker'

new DateRangePicker('#stay', {
  locale: 'en-US', startDate: '2026-12-01', endDate: '2026-12-07', maxRange: 14,
  startName: 'check_in', endName: 'check_out',
  ranges: {
    'Next 7 days': today => [today, today.add({ days: 6 })],
    Christmas: ['2026-12-24', '2026-12-26']
  }
})

new TimePicker('#alarm', { locale: 'en-US', format: 'h:i A', time: '07:15:00', minutes: [0, 15, 30, 45] })

document.querySelector('#stay').addEventListener(DateRangePicker.eventName('endDateChange'), event => {
  console.log(event.value) // the text that the form sends, such as "12/07/2026"
})
```

Configuration values use the technical format (`2026-12-01`, `2026-12-01 09:30:00`,
`09:30:00`, `2026-W45`, `2026-10`, `2026-Q4`), a `Date` or a `Plain*` value. `format` and
`parse` are exported to convert values with the same tokens.

The [usage guide](docs/usage.md) covers every component, format, option, method and
event, the behavior rules and customization. The changes of each version are in the
[changelog](CHANGELOG.md).

### jQuery

The core does not use jQuery. Pages that use it can load the optional adapter, which
registers the `tickTockDatePicker`, `tickTockDateRangePicker`, `tickTockTimePicker`,
`tickTockTimeRangePicker` and `tickTockCalendar` plugins on `window.jQuery`:

```js
import '@shellrent/tick-tock-picker/jquery'

$('#arrival').tickTockDatePicker({ locale: 'en-US', format: 'm/d/Y' })
```

Without a bundler, use `dist/js/tick-tock-picker.jquery.bundle.min.js` instead of the
other UMD bundles. For a jQuery that is not global, see the
[usage guide](docs/usage.md#with-jquery).

### Theme

Import one CSS file: `@shellrent/tick-tock-picker/css` (default), `/css/bootstrap`
(Bootstrap look, without Bootstrap) and their `/rtl` variants. Colors, sizes and spacing
are CSS custom properties (`--tick-tock-*`) and Sass variables:

```scss
@use "pkg:@shellrent/tick-tock-picker" with ($primary: #12654a);
```

`data-tick-tock-theme="dark"` (or `auto`, which follows the system) switches to the dark
theme. See [customization](docs/usage.md#customization) and the
[theme contract](docs/style-contract.md).

## Documentation

- [Usage guide](docs/usage.md): installation, examples, formats, options, methods,
  events, behavior rules, customization and known limits.
- Contracts, the detailed reference of every behavior:
  [component](docs/component-contract.md), [values](docs/value-contract.md),
  [lifecycle](docs/lifecycle-contract.md), [interaction](docs/interaction-contract.md),
  [theme](docs/style-contract.md) and [distribution](docs/distribution-contract.md).
- [Changelog](CHANGELOG.md), [contributing](CONTRIBUTING.md) and
  [security policy](SECURITY.md).

## Development

Node.js 24 LTS (`.nvmrc`) and npm; dependencies are pinned by `package-lock.json`.

```sh
nvm use
npm ci
npm run dev
```

Open [the demo](http://127.0.0.1:5173/examples/): the Vite server loads the JS and SCSS
sources directly. The demo has a form for each scenario of the requirements, which shows
the submitted `FormData` to compare with the text of the fields; locale, theme (default,
Bootstrap, RTL) and colors are chosen at the top of the page. Dates are fixed to make
the checks repeatable.

| Command | Purpose |
| --- | --- |
| `npm run dev` / `npm start` | Local Vite server |
| `npm run lint` | ESLint, Stylelint and `knip` for unused files, exports and dependencies |
| `npm test` | Vitest unit tests |
| `npm run test:coverage` | Unit tests with coverage of `js/src` and minimum thresholds (report in `coverage/`) |
| `npm run build` | Rebuilds `dist/` with JS, CSS, minified versions and source maps |
| `npm run build:js` / `npm run build:css` | Rebuilds only one part, without emptying `dist/` |
| `npm run test:browser` | Build and Playwright browser tests in Chromium |
| `npm run test:browser:all` | Build and the full suite in Chromium, Firefox and WebKit, plus the time zone matrix |
| `npm run test:browser:time-zones` | Build and the value, form, session and requirement suites in Chromium in `UTC`, `America/New_York` and `Asia/Kolkata` |
| `npm run test:types` | TypeScript contracts, ESM/CommonJS, NodeNext and Bundler (after a build) |
| `npm run test:package` | The packed archive installed in an external project (after a build) |
| `npm run test:integrations` | Production builds of the plain JavaScript, Vite, jQuery, Alpine and Next.js examples in three engines (after a build) |
| `npm run docs:dev` / `npm run docs:build` | The documentation site (VitePress), in development or built into `.vitepress/dist/` |
| `npm run test:site` | Builds the documentation site and tests its pages and demos |
| `npm run check` | Lint, unit tests, build, types, package, integrations in three engines and components in Chromium |

Before the browser tests, install the browsers:

```sh
npx playwright install chromium
# For the full matrix, with the system libraries of the three engines:
npx playwright install --with-deps chromium firefox webkit
```

The browser time zones beyond the default `Europe/Rome` are Playwright projects
(`chromium-utc`, `chromium-new-york`, `chromium-kolkata`) defined in
`playwright.config.mjs`. The suites in `tests/browser/` are organized by contract:

| Suite | Responsibility |
| --- | --- |
| `identity`, `component-contract`, `distribution` | Namespace, configuration, events, instances and distributed formats |
| `values`, `lifecycle` | Parsing in the pickers, constraints, sessions, reset/update and release of resources |
| `range-selection`, `time-range`, `time-zone` | Active endpoint, `maxRange` and presets; `TimeRangePicker`; the browser of each project runs in its time zone |
| `validity`, `clicked-node` | `getValidity()` and `validityChange`; the clicked element kept in the document inside a menu that closes on an outside click |
| `styles`, `smoke` | CSS artifacts, tokens, themes, coexistence with the host; the demo and the `FormData` of every scenario |
| `data-api`, `usage-docs` | `init(root)`, initialization at `DOMContentLoaded`, document listeners; the examples of the usage guide run in the browser |
| `jquery` | The optional adapter with real jQuery 3 and 4 |
| `accessibility` | Names, roles, grids, keyboard, focus, Tab, localization and axe |
| `forms` | Submit before the debounce, confirmation, native reset, `FormData` and labels |
| `responsive` | Resize, pending text, viewports from 320 px, simulated touch and RTL |
| `requirements/` | The functional requirements: every format, round trip and time zone |

`tests/unit/usage-docs.test.js` fails when an option of `DefaultType` is missing from
the tables of the [usage guide](docs/usage.md#options), or when its default or HTML
attribute differ. The axe checks use explicit WCAG 2.2 AA rules; they do not certify
WCAG conformance, nor replace manual checks with screen readers, touch devices and
virtual keyboards.

### Build output

- `dist/js/tick-tock-picker.esm.mjs` and `.cjs`: ESM and CommonJS modules, with Popper external.
- `dist/js/tick-tock-picker.jquery.esm.mjs` and `.cjs`: the optional jQuery adapter.
- `dist/js/tick-tock-picker.js`: UMD, needs the global `Popper`; `.bundle.js` includes Popper.
  The core UMD bundles expose `window.tickTockPicker`.
- `dist/js/tick-tock-picker.jquery.bundle.js`: core, Popper and the jQuery adapter, global
  `tickTockPickerJQuery`; use it instead of the other UMD bundles.
- `dist/css/tick-tock-picker.css` and `.rtl.css`; `dist/css/themes/bootstrap/`: the Bootstrap look.
- `dist/types/`: ESM and CommonJS declarations, chosen by the conditional exports.
- Every JS and CSS output also has a `.min` version and a source map. ESM and CommonJS
  share chunks in `dist/js/chunks/`.

Generated files are not versioned. Exports, types and package contents are described
in the [distribution contract](docs/distribution-contract.md).

### Release

Releases are published on npm by the [release workflow](.github/workflows/release.yml)
from a `v<version>` tag, with trusted publishing and provenance; the steps are in the
[distribution contract](docs/distribution-contract.md#release-flow).

## License

[MIT](LICENSE) © 2026 Tobia Zanarella. Tick Tock Picker is an original work, written
from scratch; a few small internal helpers adapted from Bootstrap (MIT) keep their
attribution, as listed in the [license](LICENSE).

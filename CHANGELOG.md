# Changelog

All notable changes to `@shellrent/tick-tock-picker`. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[semantic versioning](https://semver.org/). `GH-n` refers to the
[GitHub issues](https://github.com/shellrent/tick-tock-picker/issues); `#1`–`#31` and
"task 1–7" are the numbers of the tasks completed before the move to GitHub.

## [Unreleased]

## [1.1.0] - 2026-12-22

### Added

- `getValidity()` method and `validityChange` event in all the pickers: an application that
  does not submit a form can know whether the visible text is the value and why it is not,
  with a `reason` that does not depend on the language and, in a range, the endpoint
  (GH-15).
- `rangeReversed` and `timeRangeReversed` labels: a typed range that ends before it starts
  now says so, instead of the generic `unavailableDate`/`unavailableTime` message, when
  the order is the only problem (GH-14). An application that customizes those two labels
  may want to customize the new ones too.

### Fixed

- The element clicked inside the popup or a Calendar stays in the document until its click
  has finished: a menu, dropdown or popover that contains the picker and closes on an
  outside click no longer closes while the user browses the months or selects a value
  (GH-16).

## [1.0.1] - 2026-12-18

The component is the same as in 1.0.0.

### Changed

- First version published by the release workflow with npm trusted publishing, with
  the provenance of the build.

## [1.0.0] - 2026-12-18

First stable version, and the first one published on the public npm registry. The
component is the same as in 1.0.0-rc.0.

### Changed

- The package is public on npm as `@shellrent/tick-tock-picker`, with its source on
  [GitHub](https://github.com/shellrent/tick-tock-picker); versions are published by a
  GitHub Actions workflow with trusted publishing and provenance.
- Documentation in English.

### Added

- Documentation site with live demos of every component at
  [tick-tock-picker.shellrent.dev](https://tick-tock-picker.shellrent.dev/).
- Contributing guide, security policy and issue templates.

## 1.0.0-rc.0 - 2026-12-15

First release candidate of 1.0.0, distributed privately before the move to GitHub. It
completes the planned work: a value model without time zones, formats with PHP
tokens, new components and the final public API.

### Added

- Time-zone-free values `PlainDate`, `PlainTime` and `PlainDateTime`: the state of the
  pickers contains no `Date`, which remains only at the boundaries (#9, #14, #15, #29).
- Events with `value` (the text submitted by the form), `technicalValue` and `plain` (#9).
- `format` option with PHP-style tokens for dates, times, dates with a time and periods,
  with defaults for each locale and typed input accepted only in the format (#10, #13,
  #14, #15).
- Time selection enabled by the time tokens of the format, `format: 'datetime'` and
  `defaultTime` (#15).
- Period formats (ISO week, month, quarter with the `q` token, year) (#13).
- Adoption of `<input>` elements written by the server: `value` as the initial selection
  and the base of the reset, `name`, `id`, labels and attributes kept (#11).
- `TimeRangePicker`: "from/to" times in one field, with `allowOvernight` (#16).
- `allowDisabledInRange`, `maxRange` and presets computed from today (#21).
- Validation messages with an example in the format (`invalidDate`, `invalidTime`) and
  for unavailable values (`unavailableDate`, `unavailableTime`) (#19).
- Styles for forced colors (Windows high contrast) and axe analysis with the WCAG 2.2 AA
  rules (#23).
- `init(root)`, initialization at `DOMContentLoaded` with the
  `data-tick-tock-no-auto-init` opt-out; exports of `Calendar`, `init`, `format`, `parse`
  and `Plain*` in ESM, CommonJS and UMD (#24).
- The [usage guide](docs/usage.md), this changelog and a demo with a form for each
  scenario of the requirements, which shows the submitted `FormData` (#26).

### Changed

- The configuration accepts only the technical format (`Y-m-d`, `Y-m-d H:i:s`, `H:i:s`,
  `2026-W45`, `2026-10`, `2026-Q4`, `2026`), a `Date` or a `Plain*` value (#9).
- The `disabledDates` predicates receive a `PlainDate`; the same constraints apply to
  the calendar, the time controls and typed text (#12).
- `minutes` and `seconds` filter the offered values; the format decides the columns (#14).
- `required` is `false` by default; with existing inputs it follows their attribute (#19).
- Range selection with explicit rules on the active segment; no selection is cancelled
  silently (#21).
- The markup is initialized at `DOMContentLoaded` instead of `window.load`, and the
  document listeners are created with the first picker (#24).
- A `data-tick-tock-*` attribute without a value turns boolean options on (it was a type
  error before); for options that accept only strings it is `''` (#30).
- **Breaking:** a `data-tick-tock-config` that does not contain a valid JSON object
  throws a `TypeError` instead of being silently ignored (#30).
- A JSON value with `%` in the attributes, such as `{"url":"/search/%QUERY"}`, stays JSON
  instead of becoming text (#30).

### Removed

- Dead code (#7).
- jQuery from the core: the `tickTock*` plugins are in the optional adapter
  `@shellrent/tick-tock-picker/jquery`, which registers itself on `window.jQuery` (#8).
- Numeric timestamps and ISO forms with `T`, `Z` or an offset in the configuration (#9).
- `inputDateFormat`/`inputDateParse` (#10) and the `timepicker` option (#15), replaced by
  `format`.

## 0.1.0-rc.0 - 2026-11-20

First release candidate, distributed privately.

### Added

- `DatePicker`, `DateRangePicker` and `TimePicker` with uniform identity,
  `data-tick-tock-*` attributes, `tick-tock.*` events and instances (task 2).
- Value contract: strict parsing, constraints and dates isolated from the time zone
  (task 3).
- Confirmation and cancellation, snapshots, reset, partial updates and destruction
  without leftover resources (task 4).
- Standalone theme with `tick-tock-*` classes and custom properties, Bootstrap and RTL
  variants, light and dark themes (task 5).
- Keyboard, ARIA, non-modal popup, integration with native forms, mobile and
  Italian/English localization (task 6).
- ESM, CommonJS and UMD exports, TypeScript types, jQuery adapter, examples for plain
  JavaScript, Vite, jQuery, Alpine and Next.js (task 7).
- Requirement matrix and time zones in the browser suite (#4).
- Manual publication from release tags (#5).

[Unreleased]: https://github.com/shellrent/tick-tock-picker/compare/v1.1.0...main
[1.1.0]: https://github.com/shellrent/tick-tock-picker/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/shellrent/tick-tock-picker/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/shellrent/tick-tock-picker/releases/tag/v1.0.0

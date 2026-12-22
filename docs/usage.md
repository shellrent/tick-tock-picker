# Usage guide

This guide is for people who **use** Tick Tock Picker in an application. If you develop
the library, commands, architecture and checks are in the [README](../README.md#development)
and in the contracts in `docs/`, which describe every behavior in detail.

- [Introduction](#introduction)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Formats](#formats)
- [Options](#options)
- [Methods and events](#methods-and-events)
- [Behavior rules](#behavior-rules)
- [Customization](#customization)
- [Known limitations](#known-limitations)

## Introduction

| Component | Use |
| --- | --- |
| `DatePicker` | A date, a date with a time, or a period (week, month, quarter, year) |
| `DateRangePicker` | A "from/to" range of the same values, with presets |
| `TimePicker` | A time, in a popup or inline |
| `TimeRangePicker` | A "from/to" time range in a single field, even across midnight |
| `Calendar` | A calendar without a field or popup, whose events you listen to |

The library is plain JavaScript with no framework dependencies (Popper positions the
popups). It works with or without a bundler; jQuery is optional.

**The submitted value is the displayed one, with no time zones.** The field contains the
text in the configured format (`23/10/2026 09:30`) and the form submits exactly that text.
No value is converted into an instant: `2026-10-23 09:30:00` is 09:30 on October 23 in any
browser time zone. If a time zone is needed, the server decides it.

## Installation

The package is published on npm as `@shellrent/tick-tock-picker`. Popper 2
(`@popperjs/core`) is a peer dependency and must be installed together with the library:

```sh
npm install @shellrent/tick-tock-picker @popperjs/core   # dist-tag latest
npm install @shellrent/tick-tock-picker@next             # latest release candidate
```

Without a bundler, the UMD files can be loaded from `node_modules` or from a CDN such as
jsDelivr (see [With script tags](#with-script-tags-umd)).

### With a bundler (ESM or CommonJS)

```js
import { DatePicker } from '@shellrent/tick-tock-picker'
import '@shellrent/tick-tock-picker/css'
```

All exports are named: `Calendar`, `DatePicker`, `DateRangePicker`,
`TimePicker`, `TimeRangePicker`, `init`, `format`, `parse`, `PlainDate`, `PlainTime`,
`PlainDateTime`. TypeScript types are included. The import also works on the server
(SSR) without a DOM; pickers can only be created in the browser.

### With script tags (UMD)

```html
<link rel="stylesheet" href="node_modules/@shellrent/tick-tock-picker/dist/css/tick-tock-picker.min.css">
<script src="node_modules/@shellrent/tick-tock-picker/dist/js/tick-tock-picker.bundle.min.js"></script>
<script>
  const { DatePicker } = window.tickTockPicker
</script>
```

The same files are available from jsDelivr:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@shellrent/tick-tock-picker/dist/css/tick-tock-picker.min.css">
<script src="https://cdn.jsdelivr.net/npm/@shellrent/tick-tock-picker/dist/js/tick-tock-picker.bundle.min.js"></script>
```

In production, pin a version in the URL (`@shellrent/tick-tock-picker@<version>`).

`tick-tock-picker.bundle.min.js` includes Popper; `tick-tock-picker.min.js` requires
Popper to be already loaded as `window.Popper`. With jQuery, use
`tick-tock-picker.jquery.bundle.min.js` ([see below](#with-jquery)).

### CSS

Load **only one** stylesheet:

| Import | File | Theme |
| --- | --- | --- |
| `@shellrent/tick-tock-picker/css` | `dist/css/tick-tock-picker.css` | Default |
| `@shellrent/tick-tock-picker/css/rtl` | `dist/css/tick-tock-picker.rtl.css` | Default, right-to-left |
| `@shellrent/tick-tock-picker/css/bootstrap` | `dist/css/themes/bootstrap/tick-tock-picker.css` | Bootstrap look, without Bootstrap |
| `@shellrent/tick-tock-picker/css/bootstrap/rtl` | `dist/css/themes/bootstrap/tick-tock-picker.rtl.css` | Bootstrap, right-to-left |

Each file also comes in a `.min.css` version. No Bootstrap, reset or external fonts are
needed, and the styles do not touch the application's elements. For Sass, see
[Customization](#customization).

## Quick start

A picker can be created in two ways:

- **From markup:** an element with `data-tick-tock-toggle` and the options as
  `data-tick-tock-*` attributes. The library initializes it on `DOMContentLoaded`, without
  writing any JavaScript. On an `<input>` already rendered by the server, the picker adopts
  the input: `id`, `name`, label and attributes stay those of the page, and the `value`
  becomes the initial selection and the form reset value.
- **From JavaScript:** `new DatePicker(element, options)` on an empty container or on an
  existing input.

Content added after page load, for example an HTML fragment returned by the server, is
initialized with `init(container)`; instances that already exist are not duplicated.
`data-tick-tock-no-auto-init` on `<html>` or `<body>` disables automatic initialization.

### DatePicker

<!-- smoke -->
```html
<form>
  <label for="arrival">Arrival</label>
  <input type="text" id="arrival" name="arrival" value="23/10/2026" required
    data-tick-tock-toggle="date-picker" data-tick-tock-locale="it-IT" data-tick-tock-format="d/m/Y">
</form>
```

<!-- smoke -->
```html
<label for="delivery-input">Delivery</label>
<div id="delivery"></div>
```

```js
import { DatePicker } from '@shellrent/tick-tock-picker'

const picker = new DatePicker('#delivery', {
  locale: 'it-IT', format: 'd/m/Y H:i', date: '2026-10-23 09:30:00',
  inputId: 'delivery-input', name: 'delivery', minDate: '2026-10-01 08:00:00'
})
```

### DateRangePicker

A container with two existing inputs becomes a prefilled range:

<!-- smoke -->
```html
<form>
  <div data-tick-tock-toggle="date-range-picker" data-tick-tock-locale="it-IT" data-tick-tock-format="d/m/Y">
    <label for="check-in">From</label>
    <input type="text" id="check-in" name="check-in" value="01/12/2026">
    <label for="check-out">To</label>
    <input type="text" id="check-out" name="check-out" value="31/12/2026">
  </div>
</form>
```

<!-- smoke -->
```html
<div id="stay"></div>
```

```js
import { DateRangePicker } from '@shellrent/tick-tock-picker'

new DateRangePicker('#stay', {
  locale: 'it-IT', startDate: '2026-12-01', endDate: '2026-12-07',
  startName: 'check-in', endName: 'check-out', maxRange: 14,
  ranges: {
    'Next 7 days': today => [today, today.add({ days: 6 })],
    Christmas: ['2026-12-24', '2026-12-26']
  }
})
```

### TimePicker

<!-- smoke -->
```html
<label for="time">Time</label>
<input type="text" id="time" name="time" value="09:30"
  data-tick-tock-toggle="time-picker" data-tick-tock-format="H:i" data-tick-tock-minutes="[0, 15, 30, 45]">
```

<!-- smoke -->
```html
<div id="alarm"></div>
```

```js
import { TimePicker } from '@shellrent/tick-tock-picker'

new TimePicker('#alarm', { locale: 'en-US', format: 'h:i A', time: '07:15:00', type: 'inline', variant: 'select' })
```

### TimeRangePicker

<!-- smoke -->
```html
<div data-tick-tock-toggle="time-range-picker" data-tick-tock-format="H:i" data-tick-tock-allow-overnight="true">
  <label for="from">From</label>
  <input type="text" id="from" name="from" value="22:00">
  <label for="to">To</label>
  <input type="text" id="to" name="to" value="06:00">
</div>
```

<!-- smoke -->
```html
<div id="shift"></div>
```

```js
import { TimeRangePicker } from '@shellrent/tick-tock-picker'

new TimeRangePicker('#shift', {
  locale: 'it-IT', format: 'H:i', startTime: '08:00:00', endTime: '12:00:00',
  startName: 'from', endName: 'to', maxRange: '08:00:00', minutes: [0, 30]
})
```

### Calendar

<!-- smoke -->
```html
<div data-tick-tock-toggle="calendar" data-tick-tock-locale="it-IT" data-tick-tock-calendar-date="2026-12-01"></div>
```

<!-- smoke -->
```html
<div id="agenda"></div>
<output id="week"></output>
```

```js
import { Calendar } from '@shellrent/tick-tock-picker'

const element = document.getElementById('agenda')
new Calendar(element, { locale: 'it-IT', selectionType: 'week', showWeekNumber: true })
element.addEventListener(Calendar.eventName('startDateChange'), event => {
  document.getElementById('week').textContent = event.date ? `Week of ${event.date}` : ''
})
```

## Formats

### Tokens

The `format` option describes the field text with PHP-style tokens. A backslash makes the
next letter literal (`\W`, `\Q`); all other characters are separators.

| Token | Meaning | Example |
| --- | --- | --- |
| `d` / `j` | Day with two digits / without a leading zero | `05` / `5` |
| `m` / `n` | Month with two digits / without a leading zero | `03` / `3` |
| `M` / `F` | Short / full month name, in the `locale` language | `dic` / `dicembre` |
| `Y` | Four-digit year | `2026` |
| `H` / `G` | Hour 0–23 with two digits / without a leading zero | `08` / `8` |
| `h` / `g` | Hour 1–12 with two digits / without a leading zero | `08` / `8` |
| `A` / `a` | Uppercase / lowercase AM/PM (required with `h`/`g`) | `PM` / `pm` |
| `i` | Minutes with two digits | `05` |
| `s` | Seconds with two digits | `09` |
| `W` | ISO week with two digits | `45` |
| `o` | ISO week-numbering year | `2026` |
| `q` | Quarter 1–4 (extension, not available in PHP) | `4` |

The format also decides what is being picked:

- in a date picker, time tokens enable time selection. The OK/Cancel footer becomes
  mandatory and `minDate`/`maxDate` include the time;
- in time pickers, the format decides which columns are shown (hours, minutes, seconds,
  AM/PM) and the 12- or 24-hour cycle. `minutes` and `seconds` only filter the offered values;
- a period uses a format of its own type, with `selectionType`: week `o` and `W`,
  month `m`/`n`/`M`/`F` and `Y`, quarter `q` and `Y`, year `Y`.

### Example formats

| Value | Formats | Text |
| --- | --- | --- |
| Date | `Y-m-d`, `d/m/Y`, `m/d/Y`, `M d Y` (en-US), `d M Y` (it-IT) | `2026-12-31`, `31/12/2026`, `12/31/2026`, `Dec 31 2026`, `31 dic 2026` |
| Time | `H:i:s`, `H.i.s`, `H:i`, `H.i`, `h:i A`, `g:i a` | `08:24:59`, `08.24.59`, `08:24`, `08.24`, `08:24 AM`, `8:24 am` |
| Date and time | A date and a time, for example `d/m/Y H:i`, `Y-m-d H:i:s`, `M d Y h:i A` | `31/12/2026 08:24`, `2026-12-31 08:24:59`, `Dec 31 2026 08:24 AM` |
| Month | `m/Y`, `Y-m`, `M Y` | `12/2026`, `2026-12`, `dic 2026` / `Dec 2026` |
| Year | `Y` | `2026` |
| Week | `o-\WW`, `\WW o` | `2026-W45`, `W45 2026` |
| Quarter | `Y-\Qq`, `\Qq Y` | `2026-Q4`, `Q4 2026` |

### Defaults by language

Without `format`:

| `locale` | Date | Time | `format: 'datetime'` |
| --- | --- | --- | --- |
| Italian (`it`, `it-IT`, …) | `d/m/Y` | `H:i` | `d/m/Y H:i` |
| `en-US` | `m/d/Y` | `h:i A` | `m/d/Y h:i A` |
| Any other language | `Y-m-d` | `H:i:s` | `Y-m-d H:i:s` |

Without `format`, a date picker picks only the date. `format: 'datetime'` asks for date
and time in the language's format. Periods use the technical format by default
(`2026-W45`, `2026-12`, `2026-Q4`, `2026`). `locale: 'default'` uses the browser language.

### Configuration values

Options holding a value (`date`, `startDate`, `endDate`, `minDate`, `maxDate`,
`calendarDate`, `time`, `startTime`, `endTime`, `defaultTime`, the presets) accept only
the **technical format**, independent of `format` and of the language, or a `Date` or a
`PlainDate`/`PlainTime`/`PlainDateTime`:

| Value | Technical format |
| --- | --- |
| Day | `Y-m-d` (`2026-10-23`) |
| Day and time | `Y-m-d H:i:s` (`2026-10-23 09:30:00`) |
| Time | `H:i:s` (`09:30:00`) |
| Week, month, quarter, year | `2026-W45`, `2026-10`, `2026-Q4`, `2026` |

A `Date` is read through its local fields. Numeric timestamps, ISO forms with `T`, `Z` or
an offset, localized texts and nonexistent dates (`2026-02-31`) are rejected with an
error. `disabledDates` always uses `Y-m-d` days.

### Strict input

Typed text is accepted **only in the configured format**, with all the required digits:
with `d/m/Y`, `1/2/2026`, `2026-02-01` and `31/02/2026` are rejected. While the typed text
is invalid, the field is marked invalid with a message that shows an example in the right
format, and the picker keeps the last valid value. Month names are case-insensitive.

### `format` and `parse`

The same engine is also available outside the pickers, including in Node:

<!-- smoke -->
```js
import { format, parse, PlainDate } from '@shellrent/tick-tock-picker'

format(new PlainDate(2026, 10, 23), 'd F Y', 'it-IT') // "23 ottobre 2026"
format('2026-10-23 17:45:00', 'd/m/Y H:i')           // "23/10/2026 17:45"
parse('23/10/2026', 'd/m/Y')                         // PlainDate 2026-10-23
parse('Q4 2026', '\\Qq Y')                           // PlainDate 2026-10-01, first day of the quarter
parse('31/02/2026', 'd/m/Y')                         // null
```

`PlainDate`, `PlainTime` and `PlainDateTime` are immutable values without a time zone:
`toString()` returns the technical format, `toDate()` a new local `Date`, and
`PlainDate` provides `add`, `startOf`, `endOf`, `compare` and the ISO properties
(`dayOfWeek`, `weekOfYear`, `quarter`).

## Options

Options are passed to the constructor or as HTML attributes. An attribute uses the
kebab-case name with the `data-tick-tock-` prefix (`startDate` →
`data-tick-tock-start-date`). `true`/`false`, numbers, `null` and JSON (arrays and
objects) are converted. An attribute without a value turns a boolean option on, like
HTML boolean attributes: `data-tick-tock-required` is the same as
`data-tick-tock-required="true"`; for options that accept `null` it means `null`.
All options together can be written as a JSON object in `data-tick-tock-config`, with
double quotes: a text that is not a valid JSON object throws a `TypeError` naming the
attribute. Precedence, from lowest to highest: defaults, attributes of adopted inputs,
`data-tick-tock-config`, individual attributes, JavaScript options. Functions can only
be passed from JavaScript.

### DatePicker and DateRangePicker

DatePicker shares DateRangePicker's options with single selection (`range: false`).
Where the defaults differ, the table shows both.

| Option | Type | Default | HTML attribute | Description |
| --- | --- | --- | --- | --- |
| `allowDisabledInRange` | `boolean` | `false` | `data-tick-tock-allow-disabled-in-range` | With `true` a range may contain disabled days; only the endpoints must be selectable |
| `allowList` | object | safe tags and attributes | — | HTML tags and attributes allowed in custom cells when `sanitize` is on |
| `ariaDescribedBy` | `string \| null` | `null` | `data-tick-tock-aria-described-by` | Space-separated IDs of descriptions added to those of the field |
| `ariaDialogLabel` | `string \| null` | `null` | `data-tick-tock-aria-dialog-label` | Accessible name of the popup |
| `ariaEndLabel` | `string \| null` | `null` | `data-tick-tock-aria-end-label` | Accessible name of the "to" field, if there is no HTML label |
| `ariaLabel` | `string \| null` | `null` | `data-tick-tock-aria-label` | Accessible name of the single field, if there is no HTML label |
| `ariaNavNextMonthLabel` | `string \| null` | `null` | `data-tick-tock-aria-nav-next-month-label` | Name of the "next month" button (default from `labels`) |
| `ariaNavNextYearLabel` | `string \| null` | `null` | `data-tick-tock-aria-nav-next-year-label` | Name of the "next year" button |
| `ariaNavPrevMonthLabel` | `string \| null` | `null` | `data-tick-tock-aria-nav-prev-month-label` | Name of the "previous month" button |
| `ariaNavPrevYearLabel` | `string \| null` | `null` | `data-tick-tock-aria-nav-prev-year-label` | Name of the "previous year" button |
| `ariaStartLabel` | `string \| null` | `null` | `data-tick-tock-aria-start-label` | Accessible name of the "from" field, if there is no HTML label |
| `calendarDate` | value | `null` | `data-tick-tock-calendar-date` | Month shown on opening when there is no selection; also accepts a `Y-m-d` day |
| `calendars` | `number` | `1` (DatePicker), `2` (DateRangePicker) | `data-tick-tock-calendars` | Side-by-side panels; below 768 px only one is shown |
| `cancelButton` | `boolean \| string` | `true` | `data-tick-tock-cancel-button` | Footer Cancel button: `true` automatic text, `false` none, or the text |
| `cancelButtonClasses` | `string \| string[]` | `tick-tock-button` classes | `data-tick-tock-cancel-button-classes` | Classes of the Cancel button |
| `cleaner` | `boolean` | `true` | `data-tick-tock-cleaner` | Button that clears the field |
| `confirmButton` | `boolean \| string` | `true` | `data-tick-tock-confirm-button` | Footer OK button, like `cancelButton` |
| `confirmButtonClasses` | `string \| string[]` | `tick-tock-button` classes | `data-tick-tock-confirm-button-classes` | Classes of the OK button |
| `container` | `boolean \| string \| HTMLElement` | `false` | `data-tick-tock-container` | Where to insert the popup: `false` in the host, `true` in the `body`, or an element or a selector |
| `date` | value | `null` | `data-tick-tock-date` | Initial selection of DatePicker (in DateRangePicker it acts as `startDate`) |
| `dayFormat` | `'numeric' \| '2-digit'` | `'numeric'` | `data-tick-tock-day-format` | Day numbers in the calendar |
| `defaultTime` | `string \| PlainTime` | `'00:00:00'` | `data-tick-tock-default-time` | Time given to a day picked without a time, when the format has a time |
| `disabled` | `boolean` | `false` | `data-tick-tock-disabled` | Disabled picker: the field does not open and is not submitted |
| `disabledDates` | day, range, function or array | `null` | `data-tick-tock-disabled-dates` | Days that cannot be selected: `'2026-12-25'`, `['2026-08-10', '2026-08-20']`, or a function that receives the `PlainDate` and returns `true` to disable it |
| `endDate` | value | `null` | `data-tick-tock-end-date` | Initial end of the range |
| `endInputId` | `string \| null` | `null` | `data-tick-tock-end-input-id` | ID of the "to" field, for an HTML label |
| `endName` | `string \| null` | `null` | `data-tick-tock-end-name` | `name` of the "to" field in the form |
| `firstDayOfWeek` | `number` | `1` | `data-tick-tock-first-day-of-week` | First day of the rows: 0 Sunday … 6 Saturday. ISO weeks always start on Monday |
| `footer` | `boolean` | `false` | `data-tick-tock-footer` | Footer with OK/Cancel (and Today); always present when the format has a time |
| `format` | `string \| 'datetime' \| null` | `null` | `data-tick-tock-format` | Field format, see [Formats](#formats) |
| `hours` | `number[] \| function \| null` | `null` | `data-tick-tock-hours` | Hours offered when the format has a time (array, or function that returns `true`) |
| `indicator` | `boolean` | `true` | `data-tick-tock-indicator` | Button with the icon that opens the popup |
| `inputId` | `string \| null` | `null` | `data-tick-tock-input-id` | ID of the DatePicker field, for an HTML label |
| `inputOnChangeDelay` | `number` | `750` | `data-tick-tock-input-on-change-delay` | Milliseconds to wait before reading the typed text; submit does not wait |
| `inputReadOnly` | `boolean` | `false` | `data-tick-tock-input-read-only` | Field cannot be typed into: values are picked only from the popup |
| `invalid` | `boolean` | `false` | `data-tick-tock-invalid` | Adds the `tick-tock-is-invalid` visual state |
| `labels` | object | `{}` | `data-tick-tock-labels` | Interface and message texts, see [Texts](#texts-and-languages) |
| `locale` | `string` | `'default'` | `data-tick-tock-locale` | BCP 47 language of texts, names and default formats; `'default'` uses the browser's |
| `maxDate` | value | `null` | `data-tick-tock-max-date` | Last allowed value, with the time if the format has one |
| `maxRange` | `number \| null` | `null` | `data-tick-tock-max-range` | Maximum length of a range in the `selectionType` unit, endpoints included |
| `minDate` | value | `null` | `data-tick-tock-min-date` | First allowed value, with the time if the format has one |
| `minutes` | `number[] \| function \| null` | `null` | `data-tick-tock-minutes` | Minutes offered; the format decides whether the column is shown |
| `monthFormat` | `'numeric' \| '2-digit' \| 'long' \| 'short' \| 'narrow'` | `'short'` | `data-tick-tock-month-format` | Month names in the month view |
| `name` | `string \| null` | `null` | `data-tick-tock-name` | `name` of the DatePicker field in the form |
| `placeholder` | `string \| string[] \| null` | `null` | `data-tick-tock-placeholder` | Placeholder; for a range a pair `["From", "To"]` |
| `previewDateOnHover` | `boolean` | `true` | `data-tick-tock-preview-date-on-hover` | Preview in the field of the day under the pointer |
| `range` | `boolean` | `false` (DatePicker), `true` (DateRangePicker) | `data-tick-tock-range` | Range selection |
| `ranges` | object | `{}` | `data-tick-tock-ranges` | Presets: name → pair of technical values, or a function that receives today (`PlainDate`) and returns the pair |
| `rangesButtonsClasses` | `string \| string[]` | `tick-tock-button` classes | `data-tick-tock-ranges-buttons-classes` | Classes of the preset buttons |
| `renderDayCell` | function \| `null` | `null` | — | HTML content of a day cell: receives a `Date` and `{ isDisabled, isSelected, isInRange, isInCurrentMonth, isToday }` |
| `renderMonthCell` | function \| `null` | `null` | — | Like `renderDayCell`, for the month view |
| `renderQuarterCell` | function \| `null` | `null` | — | Like `renderDayCell`, for the quarter view |
| `renderYearCell` | function \| `null` | `null` | — | Like `renderDayCell`, for the year view |
| `required` | `boolean` | `false` | `data-tick-tock-required` | Field required in the form; with existing inputs their `required` attribute applies; in a range, both |
| `sanitize` | `boolean` | `true` | — | Sanitizes the HTML of custom cells according to `allowList` |
| `sanitizeFn` | function \| `null` | `null` | — | HTML sanitizing function used instead of the built-in one |
| `seconds` | `number[] \| function \| null` | `null` | `data-tick-tock-seconds` | Seconds offered; the format decides whether the column is shown |
| `selectAdjacementDays` | `boolean` | `false` | `data-tick-tock-select-adjacement-days` | Makes the days of adjacent months shown in the grid selectable |
| `selectEndDate` | `boolean` | `false` | `data-tick-tock-select-end-date` | On opening, the first click picks the end of the range |
| `selectionType` | `'day' \| 'week' \| 'month' \| 'quarter' \| 'year'` | `'day'` | `data-tick-tock-selection-type` | What is picked: a day or a period |
| `separator` | `boolean` | `false` (DatePicker), `true` (DateRangePicker) | `data-tick-tock-separator` | Separator between the "from" and "to" fields |
| `showAdjacementDays` | `boolean` | `true` | `data-tick-tock-show-adjacement-days` | Shows the days of adjacent months in the rows |
| `showWeekNumber` | `boolean` | `false` | `data-tick-tock-show-week-number` | Column with ISO week numbers |
| `size` | `'sm' \| 'lg' \| null` | `null` | `data-tick-tock-size` | Field size |
| `startDate` | value | `null` | `data-tick-tock-start-date` | Initial start of the range |
| `startInputId` | `string \| null` | `null` | `data-tick-tock-start-input-id` | ID of the "from" field, for an HTML label |
| `startName` | `string \| null` | `null` | `data-tick-tock-start-name` | `name` of the "from" field in the form |
| `todayButton` | `boolean \| string` | `true` | `data-tick-tock-today-button` | Footer Today button, like `cancelButton` |
| `todayButtonClasses` | `string \| string[]` | `tick-tock-button` classes | `data-tick-tock-today-button-classes` | Classes of the Today button |
| `valid` | `boolean` | `false` | `data-tick-tock-valid` | Adds the `tick-tock-is-valid` visual state |
| `weekdayFormat` | `number \| 'long' \| 'short' \| 'narrow'` | `2` | `data-tick-tock-weekday-format` | Weekday headers: number of letters of the name, or an Intl style |
| `weekNumbersLabel` | `string \| null` | `null` | `data-tick-tock-week-numbers-label` | Header of the week number column |
| `yearFormat` | `'numeric' \| '2-digit'` | `'numeric'` | `data-tick-tock-year-format` | Years in the year view |

"Value" means the technical format, a `Date` or a `Plain*` value
([Configuration values](#configuration-values)).

### TimePicker

| Option | Type | Default | HTML attribute | Description |
| --- | --- | --- | --- | --- |
| `ariaDescribedBy` | `string \| null` | `null` | `data-tick-tock-aria-described-by` | IDs of descriptions added to those of the field |
| `ariaDialogLabel` | `string \| null` | `null` | `data-tick-tock-aria-dialog-label` | Accessible name of the popup |
| `ariaLabel` | `string \| null` | `null` | `data-tick-tock-aria-label` | Accessible name of the field and of the control group |
| `ariaSelectHoursLabel` | `string \| null` | `null` | `data-tick-tock-aria-select-hours-label` | Name of the hours column |
| `ariaSelectMeridiemLabel` | `string \| null` | `null` | `data-tick-tock-aria-select-meridiem-label` | Name of the AM/PM column |
| `ariaSelectMinutesLabel` | `string \| null` | `null` | `data-tick-tock-aria-select-minutes-label` | Name of the minutes column |
| `ariaSelectSecondsLabel` | `string \| null` | `null` | `data-tick-tock-aria-select-seconds-label` | Name of the seconds column |
| `cancelButton` | `boolean \| string` | `true` | `data-tick-tock-cancel-button` | Footer Cancel button |
| `cancelButtonClasses` | `string \| string[]` | `tick-tock-button` classes | `data-tick-tock-cancel-button-classes` | Classes of the Cancel button |
| `cleaner` | `boolean` | `true` | `data-tick-tock-cleaner` | Button that clears the field |
| `confirmButton` | `boolean \| string` | `true` | `data-tick-tock-confirm-button` | Footer OK button |
| `confirmButtonClasses` | `string \| string[]` | `tick-tock-button` classes | `data-tick-tock-confirm-button-classes` | Classes of the OK button |
| `container` | `boolean \| string \| HTMLElement` | `false` | `data-tick-tock-container` | Where to insert the popup, as in the date pickers |
| `disabled` | `boolean` | `false` | `data-tick-tock-disabled` | Disabled picker |
| `footer` | `boolean` | `true` | `data-tick-tock-footer` | Footer with OK/Cancel; without a footer the choice applies immediately |
| `format` | `string \| null` | `null` | `data-tick-tock-format` | Time format: decides the columns and the 12/24-hour cycle |
| `hours` | `number[] \| function \| null` | `null` | `data-tick-tock-hours` | Hours offered (0–23) |
| `indicator` | `boolean` | `true` | `data-tick-tock-indicator` | Button with the icon that opens the popup |
| `inputId` | `string \| null` | `null` | `data-tick-tock-input-id` | ID of the field, for an HTML label |
| `inputOnChangeDelay` | `number` | `750` | `data-tick-tock-input-on-change-delay` | Milliseconds to wait before reading the typed text |
| `inputReadOnly` | `boolean` | `false` | `data-tick-tock-input-read-only` | Field cannot be typed into |
| `invalid` | `boolean` | `false` | `data-tick-tock-invalid` | `tick-tock-is-invalid` visual state |
| `labels` | object | `{}` | `data-tick-tock-labels` | Interface and message texts |
| `locale` | `string` | `'default'` | `data-tick-tock-locale` | Language of the texts and of the default format |
| `minutes` | `number[] \| function \| null` | `null` | `data-tick-tock-minutes` | Minutes offered, for example `[0, 15, 30, 45]` |
| `name` | `string \| null` | `null` | `data-tick-tock-name` | `name` of the field in the form |
| `placeholder` | `string \| null` | `null` | `data-tick-tock-placeholder` | Placeholder of the field |
| `required` | `boolean` | `false` | `data-tick-tock-required` | Required field; with an existing input its attribute applies |
| `seconds` | `number[] \| function \| null` | `null` | `data-tick-tock-seconds` | Seconds offered |
| `size` | `'sm' \| 'lg' \| null` | `null` | `data-tick-tock-size` | Field size |
| `time` | `string \| Date \| PlainTime \| null` | `null` | `data-tick-tock-time` | Initial time `H:i:s` |
| `type` | `'dropdown' \| 'inline'` | `'dropdown'` | `data-tick-tock-type` | Field with a popup, or always-visible controls without a field |
| `valid` | `boolean` | `false` | `data-tick-tock-valid` | `tick-tock-is-valid` visual state |
| `variant` | `'roll' \| 'select'` | `'roll'` | `data-tick-tock-variant` | Scrolling columns or native selects |

### TimeRangePicker

The TimeRangePicker always has the footer: OK confirms only a complete or empty range.

| Option | Type | Default | HTML attribute | Description |
| --- | --- | --- | --- | --- |
| `allowOvernight` | `boolean` | `false` | `data-tick-tock-allow-overnight` | With `true` an end earlier than the start falls on the next day (`22:00`–`06:00`) |
| `ariaDescribedBy` | `string \| null` | `null` | `data-tick-tock-aria-described-by` | IDs of descriptions added to those of the fields |
| `ariaDialogLabel` | `string \| null` | `null` | `data-tick-tock-aria-dialog-label` | Accessible name of the popup |
| `ariaEndLabel` | `string \| null` | `null` | `data-tick-tock-aria-end-label` | Name of the "to" field, if there is no HTML label |
| `ariaSelectHoursLabel` | `string \| null` | `null` | `data-tick-tock-aria-select-hours-label` | Name of the hours columns |
| `ariaSelectMeridiemLabel` | `string \| null` | `null` | `data-tick-tock-aria-select-meridiem-label` | Name of the AM/PM columns |
| `ariaSelectMinutesLabel` | `string \| null` | `null` | `data-tick-tock-aria-select-minutes-label` | Name of the minutes columns |
| `ariaSelectSecondsLabel` | `string \| null` | `null` | `data-tick-tock-aria-select-seconds-label` | Name of the seconds columns |
| `ariaStartLabel` | `string \| null` | `null` | `data-tick-tock-aria-start-label` | Name of the "from" field, if there is no HTML label |
| `cancelButton` | `boolean \| string` | `true` | `data-tick-tock-cancel-button` | Cancel button |
| `cancelButtonClasses` | `string \| string[]` | `tick-tock-button` classes | `data-tick-tock-cancel-button-classes` | Classes of the Cancel button |
| `cleaner` | `boolean` | `true` | `data-tick-tock-cleaner` | Button that clears the fields |
| `confirmButton` | `boolean \| string` | `true` | `data-tick-tock-confirm-button` | OK button |
| `confirmButtonClasses` | `string \| string[]` | `tick-tock-button` classes | `data-tick-tock-confirm-button-classes` | Classes of the OK button |
| `container` | `boolean \| string \| HTMLElement` | `false` | `data-tick-tock-container` | Where to insert the popup |
| `disabled` | `boolean` | `false` | `data-tick-tock-disabled` | Disabled picker |
| `endInputId` | `string \| null` | `null` | `data-tick-tock-end-input-id` | ID of the "to" field |
| `endName` | `string \| null` | `null` | `data-tick-tock-end-name` | `name` of the "to" field in the form |
| `endTime` | `string \| Date \| PlainTime \| null` | `null` | `data-tick-tock-end-time` | Initial end `H:i:s` |
| `format` | `string \| null` | `null` | `data-tick-tock-format` | Time format, as in the TimePicker |
| `hours` | `number[] \| function \| null` | `null` | `data-tick-tock-hours` | Hours offered |
| `indicator` | `boolean` | `true` | `data-tick-tock-indicator` | Button with the icon that opens the popup |
| `inputOnChangeDelay` | `number` | `750` | `data-tick-tock-input-on-change-delay` | Milliseconds to wait before reading the typed text |
| `inputReadOnly` | `boolean` | `false` | `data-tick-tock-input-read-only` | Fields cannot be typed into |
| `invalid` | `boolean` | `false` | `data-tick-tock-invalid` | `tick-tock-is-invalid` visual state |
| `labels` | object | `{}` | `data-tick-tock-labels` | Interface and message texts |
| `locale` | `string` | `'default'` | `data-tick-tock-locale` | Language of the texts and of the default format |
| `maxRange` | `string \| PlainTime \| null` | `null` | `data-tick-tock-max-range` | Maximum duration `H:i:s` from start to end |
| `minutes` | `number[] \| function \| null` | `null` | `data-tick-tock-minutes` | Minutes offered |
| `placeholder` | `string \| string[] \| null` | `null` | `data-tick-tock-placeholder` | Placeholder, also as a pair `["From", "To"]` |
| `required` | `boolean` | `false` | `data-tick-tock-required` | Both fields required; with existing inputs their attribute applies |
| `seconds` | `number[] \| function \| null` | `null` | `data-tick-tock-seconds` | Seconds offered |
| `size` | `'sm' \| 'lg' \| null` | `null` | `data-tick-tock-size` | Field size |
| `startInputId` | `string \| null` | `null` | `data-tick-tock-start-input-id` | ID of the "from" field |
| `startName` | `string \| null` | `null` | `data-tick-tock-start-name` | `name` of the "from" field in the form |
| `startTime` | `string \| Date \| PlainTime \| null` | `null` | `data-tick-tock-start-time` | Initial start `H:i:s` |
| `valid` | `boolean` | `false` | `data-tick-tock-valid` | `tick-tock-is-valid` visual state |
| `variant` | `'roll' \| 'select'` | `'roll'` | `data-tick-tock-variant` | Scrolling columns or native selects |

### Calendar

The options have the same meaning as in the date pickers.

| Option | Type | Default | HTML attribute | Description |
| --- | --- | --- | --- | --- |
| `allowDisabledInRange` | `boolean` | `false` | `data-tick-tock-allow-disabled-in-range` | Ranges with disabled days inside |
| `allowList` | object | safe tags and attributes | — | HTML allowed in custom cells |
| `ariaNavNextMonthLabel` | `string \| null` | `null` | `data-tick-tock-aria-nav-next-month-label` | Name of the "next month" button |
| `ariaNavNextYearLabel` | `string \| null` | `null` | `data-tick-tock-aria-nav-next-year-label` | Name of the "next year" button |
| `ariaNavPrevMonthLabel` | `string \| null` | `null` | `data-tick-tock-aria-nav-prev-month-label` | Name of the "previous month" button |
| `ariaNavPrevYearLabel` | `string \| null` | `null` | `data-tick-tock-aria-nav-prev-year-label` | Name of the "previous year" button |
| `calendarDate` | value | `null` | `data-tick-tock-calendar-date` | Month shown |
| `calendars` | `number` | `1` | `data-tick-tock-calendars` | Side-by-side panels |
| `dayFormat` | `'numeric' \| '2-digit'` | `'numeric'` | `data-tick-tock-day-format` | Day numbers |
| `disabledDates` | day, range, function or array | `null` | `data-tick-tock-disabled-dates` | Days that cannot be selected |
| `endDate` | value | `null` | `data-tick-tock-end-date` | End of the selected range |
| `firstDayOfWeek` | `number` | `1` | `data-tick-tock-first-day-of-week` | First day of the rows |
| `labels` | object | `{}` | `data-tick-tock-labels` | Interface texts |
| `locale` | `string` | `'default'` | `data-tick-tock-locale` | Language of names and texts |
| `maxDate` | value | `null` | `data-tick-tock-max-date` | Last selectable day |
| `maxRange` | `number \| null` | `null` | `data-tick-tock-max-range` | Maximum length of a range |
| `minDate` | value | `null` | `data-tick-tock-min-date` | First selectable day |
| `monthFormat` | `'numeric' \| '2-digit' \| 'long' \| 'short' \| 'narrow'` | `'short'` | `data-tick-tock-month-format` | Month names |
| `range` | `boolean` | `false` | `data-tick-tock-range` | Range selection |
| `renderDayCell` | function \| `null` | `null` | — | HTML content of day cells |
| `renderMonthCell` | function \| `null` | `null` | — | HTML content of month cells |
| `renderQuarterCell` | function \| `null` | `null` | — | HTML content of quarter cells |
| `renderYearCell` | function \| `null` | `null` | — | HTML content of year cells |
| `sanitize` | `boolean` | `true` | — | Sanitizes the HTML of custom cells |
| `sanitizeFn` | function \| `null` | `null` | — | Sanitizing function used instead of the built-in one |
| `selectAdjacementDays` | `boolean` | `false` | `data-tick-tock-select-adjacement-days` | Days of adjacent months selectable |
| `selectEndDate` | `boolean` | `false` | `data-tick-tock-select-end-date` | The next click picks the end of the range |
| `selectionType` | `'day' \| 'week' \| 'month' \| 'quarter' \| 'year'` | `'day'` | `data-tick-tock-selection-type` | Day or period |
| `showAdjacementDays` | `boolean` | `true` | `data-tick-tock-show-adjacement-days` | Days of adjacent months visible |
| `showWeekNumber` | `boolean` | `false` | `data-tick-tock-show-week-number` | ISO week column |
| `startDate` | value | `null` | `data-tick-tock-start-date` | Selected day or start |
| `weekdayFormat` | `number \| 'long' \| 'short' \| 'narrow'` | `2` | `data-tick-tock-weekday-format` | Weekday headers |
| `weekNumbersLabel` | `string \| null` | `null` | `data-tick-tock-week-numbers-label` | Header of the week number column |
| `yearFormat` | `'numeric' \| '2-digit'` | `'numeric'` | `data-tick-tock-year-format` | Years in the year view |

### Texts and languages

Texts are in Italian for `it` languages and in English for all the others; month and day
names follow `locale` through Intl. `labels` replaces individual texts, and is also passed
to the embedded calendars and time controls:

| Keys | Text |
| --- | --- |
| `date`, `startDate`, `endDate`, `time`, `startTime`, `endTime`, `from`, `to` | Names of fields and groups |
| `openDate`, `openRange`, `openTime`, `openTimeRange`, `clearDate`, `clearRange`, `clearTime`, `clearTimeRange` | Open and clear buttons |
| `calendar`, `week`, `chooseMonth`, `chooseYear` | Calendar and view selectors |
| `previousMonth`, `nextMonth`, `previousYear`, `nextYear`, `previousDecade`, `nextDecade` | Navigation |
| `hours`, `minutes`, `seconds`, `meridiem` | Time columns |
| `cancel`, `confirm`, `today` | Footer buttons |
| `invalidDate`, `invalidTime` | Unreadable text; `{format}` becomes an example in the format |
| `unavailableDate`, `unavailableTime` | Readable value outside the constraints |
| `requiredDate`, `requiredTime`, `incompleteRange`, `incompleteTimeRange` | Empty required field, or range with only one endpoint |
| `rangeTooLong` | Range longer than `maxRange`; `{max}` becomes the maximum length |
| `rangeReversed`, `timeRangeReversed` | End before the start: dates or periods, and times (also two times of the same day) |
| `resetBlocked`, `format`, `keyboardHelp` | Form reset prevented, format description (`{format}`), keyboard instructions |

<!-- smoke -->
```js
import { DatePicker } from '@shellrent/tick-tock-picker'

const host = document.createElement('div')
document.body.append(host)
new DatePicker(host, {
  locale: 'it-IT',
  labels: { invalidDate: 'Scrivi la data come {format}.', today: 'Adesso' }
})
```

## Methods and events

### Methods

| Method | Effect |
| --- | --- |
| `Component.getInstance(element)` | Instance already created on an element or selector, or `null` |
| `Component.getOrCreateInstance(element, options)` | Existing instance, or a new one with the options |
| `show()` / `hide(reason)` / `toggle()` | Opens or closes the popup |
| `confirm(reason)` | Like OK: reads the fields immediately and closes if the selection can be confirmed |
| `cancel(reason)` | Like Cancel: restores the values from when the popup opened and closes |
| `clear()` | Clears the selection (`null`) |
| `reset()` | Returns to the configured value, or to the `value` rendered by the server in adopted inputs |
| `update(options)` | Changes some options while keeping the others and the valid selection; an invalid update is rejected without touching the picker |
| `getValidity()` | Validity of the visible text: see [Validity of the typed text](#validity-of-the-typed-text) |
| `dispose()` | Destroys the picker and returns adopted inputs to how they were |
| `Component.eventName(name)` | Full name of an event, for example `dateChange.tick-tock.date-picker` |

The other methods return `true` when they perform the action and `false` when it does not
apply (for example `show()` on a popup that is already open). The inline TimePicker has no
popup: `show`, `hide`, `toggle`, `confirm` and `cancel` return `false`. Calendar only has
`update(options)`, `refresh()` and `dispose()`. Call `dispose()` when the application
removes the picker (React cleanup, Alpine `destroy`).

### Events

Events are dispatched from the picker element (from the input, if adopted) and bubble up
the DOM. The data is in properties of the event, not in `event.detail`:

| Component | Event | Properties |
| --- | --- | --- |
| All pickers | `show`, `shown`, `hide`, `hidden` | `reason`; `show` and `hide` can be canceled with `preventDefault()` |
| All pickers | `validityChange` | `valid`, `reason`, `message`; in the range pickers also `start` and `end` |
| DatePicker | `dateChange`, `confirm`, `cancel` | `date`, `value`, `technicalValue`, `plain` (and `reason` in `confirm`/`cancel`) |
| DateRangePicker | `startDateChange`, `endDateChange` | `date`, `value`, `technicalValue`, `plain` of the changed endpoint |
| DateRangePicker | `confirm`, `cancel` | `startDate`, `endDate`, `start`, `end` (with `value`, `technicalValue`, `plain`), `reason` |
| TimePicker | `timeChange`, `confirm`, `cancel` | `date`, `value`, `technicalValue`, `plain` (and `reason`) |
| TimeRangePicker | `startTimeChange`, `endTimeChange` | Like `timeChange`, plus `overnight` |
| TimeRangePicker | `confirm`, `cancel` | `start`, `end`, `overnight`, `reason` |
| Calendar | `startDateChange`, `endDateChange`, `cellHover` | `date` (`PlainDate`, the first day of the period, or `null`) |
| Calendar | `calendarDateChange`, `calendarViewChange`, `selectEndChange`, `calendarMouseleave` | `date` and `view`; `view` and `source`; `value`; none |

- `value` is the field text, that is exactly what the form submits;
- `technicalValue` is the technical format (`2026-10-23`, `2026-10-23 09:30:00`, `09:30:00`,
  `2026-W43`, `2026-10`, `2026-Q4`, `2026`), or `null`;
- `plain` is the `PlainDate`, `PlainDateTime` or `PlainTime`, or `null`;
- `date` is a convenience local `Date` (a period is its canonical string; a time falls on
  January 1, 1970); `reason` is `api`, `confirm`, `cancel`, `escape`, `outside`, `tab`,
  `submit`, `reset`, `toggle` or `selection`, or the reason passed to the method.

<!-- smoke -->
```html
<div id="event-picker"></div>
```

```js
import { DateRangePicker } from '@shellrent/tick-tock-picker'

const element = document.getElementById('event-picker')
const picker = new DateRangePicker(element, { locale: 'it-IT', format: 'd/m/Y' })
element.addEventListener(DateRangePicker.eventName('confirm'), event => {
  console.log(event.start.value, event.end.value)       // "01/12/2026" "07/12/2026"
  console.log(event.start.technicalValue)               // "2026-12-01"
})
element.addEventListener(DateRangePicker.eventName('show'), event => {
  if (element.closest('[aria-busy="true"]')) event.preventDefault() // do not open while loading
})
picker.update({ startDate: '2026-12-01', endDate: '2026-12-07' })
```

### Validity of the typed text

A text that is not accepted stays in the field, but the value does not change and no value
event is sent. A form is protected by the native validation; an application that applies
the values with JavaScript (filters, dashboards, live search) uses `getValidity()` and the
`validityChange` event:

| Property | Content |
| --- | --- |
| `valid` | `true` when there is no error |
| `reason` | `null`, or a key that does not depend on the language |
| `message` | The localized message shown by the field, or `''` |
| `start`, `end` | Only in DateRangePicker and TimeRangePicker: `valid`, `reason` and `message` of each endpoint. The main properties are those of the first endpoint with an error |
| `pending` | Only in `getValidity()`: `true` while an accepted text is not the value yet (`inputOnChangeDelay`) |

| `reason` | When |
| --- | --- |
| `unreadable` | The text does not match the format |
| `unavailable` | Limits, disabled dates or times not offered |
| `tooLong` | Range longer than `maxRange` |
| `reversed` | Range that ends before it starts |
| `required` | Required field left empty |
| `incomplete` | Range with only one endpoint; the endpoint present is already the value |

<!-- smoke -->
```html
<div id="filter-range"></div>
<button type="button" id="filter-apply">Apply</button>
```

```js
import { DateRangePicker } from '@shellrent/tick-tock-picker'

const host = document.getElementById('filter-range')
const applyButton = document.getElementById('filter-apply')
const filter = new DateRangePicker(host, { locale: 'en-GB', format: 'd/m/Y' })
host.addEventListener(DateRangePicker.eventName('validityChange'), event => {
  applyButton.disabled = !event.valid
})
applyButton.disabled = !filter.getValidity().valid // the initial state sends no event
```

- The event is sent when one of its properties changes, whatever the cause (typing,
  selection, `clear()`, `reset()`, `update()`, form reset, Cancel), once per operation and
  after its value events; it is asynchronous (a microtask), not on every key press.
- While typing, an error is notified at once. When a wrong text becomes valid, the event
  arrives when the text becomes the value, after `inputOnChangeDelay`. A valid text that
  replaces another valid one sends only the value event: check `pending`, or use
  `inputOnChangeDelay: 0`, if the application can read the value in the meantime.
- `clear()` also removes a wrong text when the value was already empty.
- A disabled picker is always valid, and so is an inline TimePicker without `name`, which
  has no field. The `invalid` and `valid` options are only visual and do not count.
- After `dispose()`, `getValidity()` returns `null`. With jQuery read it from the instance:
  `DatePicker.getInstance(element).getValidity()`.

### With jQuery

The optional adapter registers the `tickTockDatePicker`, `tickTockDateRangePicker`,
`tickTockTimePicker` and `tickTockTimeRangePicker` plugins. When `window.jQuery` is
present it registers itself; with jQuery imported as a module, call
`registerJQueryPlugins($)`. Events also reach jQuery handlers, with the same properties.

<!-- smoke -->
```html
<div id="departure"></div>
```

```js
import $ from 'jquery'
import { registerJQueryPlugins } from '@shellrent/tick-tock-picker/jquery'

registerJQueryPlugins($)
$('#departure')
  .tickTockDatePicker({ locale: 'it-IT', date: '2026-10-23' })
  .on('dateChange.tick-tock.date-picker', event => console.log(event.value))
$('#departure').tickTockDatePicker('update', { footer: true })
$('#departure').tickTockDatePicker('show')
```

With script tags only, use `dist/js/tick-tock-picker.jquery.bundle.min.js`: it exposes
`window.tickTockPickerJQuery` and registers the plugins even if jQuery is loaded later on
the same page. `data-tick-tock-no-jquery` on the `body` disables the adapter.

## Behavior rules

### Range selection

These rules apply to dates, dates with a time, weeks, months, quarters and years:

- on opening, the clicked field is active; from the icon, "from" is active, or "to" if
  "from" already has a value and "to" does not;
- with "from" active, a click sets the start and moves to "to"; if the new start is after
  the end, the end is cleared;
- with "to" active, a click on an equal or later period sets the end; a click on an
  earlier period becomes the new start;
- an equal start and end form a range of one day or period;
- the preview on mouse hover or focus shows the resulting range;
- no selection is ever discarded silently.

With `allowDisabledInRange: false` (default), while picking the end, the days beyond the
first disabled day after the start cannot be selected. With `true` the range may contain
disabled days, as long as the endpoints are selectable.

`maxRange` limits the length in the `selectionType` unit, endpoints included (with a time,
days are counted): `maxRange: 7` allows Monday to Sunday. Periods beyond the limit are
disabled while picking the end; a range that is too long and typed by hand is invalid,
with the `rangeTooLong` message. Presets outside the constraints or too long appear
disabled, and the one equal to the selection is highlighted.

### Times across midnight

In the TimeRangePicker, with `allowOvernight: true`, an end earlier than the start falls
on the next day (`22:00`–`06:00`), and events report `overnight: true`. Without the
option, that range is invalid. `maxRange` is an `H:i:s` duration from start to end, even
across midnight.

### Constraints

`minDate`, `maxDate`, `disabledDates`, `hours`, `minutes` and `seconds` apply in the same
way to the calendar, to the time controls and to typed text: a value that cannot be
picked with the mouse cannot be typed either. With a time in the format, `minDate` and
`maxDate` include the time (`'2026-10-01 08:00:00'`).

### Validation and forms

- The fields are native inputs: they take part in submit, `FormData` and form reset with
  the displayed text and the configured `name`.
- Submit reads the typed text immediately, without waiting for `inputOnChangeDelay`, and
  confirms the open popup.
- An invalid field blocks submit with a localized message (`setCustomValidity`):
  unreadable text (with an example of the format), value outside the constraints, empty
  required field, incomplete or too long range.
- `required` is `false` by default; with existing inputs their `required` attribute applies.
- The native reset restores the configured value, or the one rendered by the server.
- `novalidate`/`formnovalidate` keep the native behavior.

### Popup, keyboard and focus

The popup is **not modal**: Tab leaves the picker and focus is not trapped. With the
footer, Escape, an outside click and leaving with Tab discard the changes; without the
footer they close the popup and keep them. Without the footer, a complete selection
closes the popup.

| Key | Effect |
| --- | --- |
| ArrowDown on the field | Opens the popup and moves focus to the selection, to today or to the first available value |
| Arrow keys | Previous/next day or period, one week or one row; reversed in RTL |
| Home / End | Start/end of the week or of the row |
| PageUp / PageDown | Previous/next month (or year); with Shift one year (or ten) |
| Enter / Space | Selects; in the time rolls, adopts the value and moves to the next column |
| Escape | Closes and returns focus to the control that opened the popup |

Disabled days remain reachable with the arrow keys and announce that they are
unavailable. If an external button opens the popup in a `click` handler, stop the click's
propagation before `show()`, otherwise the click is treated as an outside click.

The picker can live inside a menu, dropdown or popover that closes on an outside click: the
element clicked in the popup stays in the document, inside the popup, until the click has
finished, also when the calendar is redrawn. With `container` the popup is outside the menu:
in that case the menu must also accept the clicks inside the container.

## Customization

### CSS tokens

The theme is adjusted with `--tick-tock-*` custom properties, set on an ancestor of the
pickers:

```css
.bookings {
  --tick-tock-primary: #12654a;
  --tick-tock-body-bg: #fffdf5;
  --tick-tock-border-radius: .5rem;
}
```

| Token | Use |
| --- | --- |
| `--tick-tock-primary` | Selection and primary buttons |
| `--tick-tock-accent-color` | Secondary buttons and focus outline |
| `--tick-tock-body-bg`, `--tick-tock-body-color` | Surface and text |
| `--tick-tock-secondary-color`, `--tick-tock-tertiary-color`, `--tick-tock-tertiary-bg` | Labels, icons, disabled and hover states |
| `--tick-tock-border-color`, `--tick-tock-border-width`, `--tick-tock-border-radius` | Borders |
| `--tick-tock-font-family`, `--tick-tock-font-size` | Typography |
| `--tick-tock-focus-ring-color`, `--tick-tock-focus-ring-width` | Focus |

The detail tokens (cell size, spacing) are listed in the
[theme contract](style-contract.md#css-customization). With `container` the popup is
outside the host: apply the tokens to a common ancestor or to the container as well.

### Dark theme

`data-tick-tock-theme="light"`, `"dark"` or `"auto"` (follows the system), on the host or
on an ancestor, selects the color scheme. The default is light.

### Bootstrap, RTL and forced colors

- The Bootstrap theme (`/css/bootstrap`) is a visual variant inspired by Bootstrap that
  does not require Bootstrap.
- For right-to-left languages, load the `rtl` variant and set `dir="rtl"` on the page or
  on an ancestor: arrows and keyboard are reversed.
- With Windows high contrast (`forced-colors`), selection, range, today, focus and icons
  stay visible with the system colors.

### Sass

```scss
@use "pkg:@shellrent/tick-tock-picker" with (
  $primary: #12654a,
  $calendar-table-cell-size: 3rem
);
```

`pkg:` requires Sass's `NodePackageImporter`; alternatively, use the path
`node_modules/@shellrent/tick-tock-picker/scss/tick-tock-picker`. The variants are
in `scss/` (`tick-tock-picker.rtl.scss`, `themes/bootstrap/bootstrap.scss`). Compile
only one entry point. The configurable variables are in `scss/_variables.scss`.

## Known limitations

- No time zones: values are calendar dates and times; conversions and instants are up to
  the application or the server.
- Gregorian calendar only, years 1 to 9999.
- Interface texts in Italian and English only; other languages get local formats and
  names with English texts, which can be replaced with `labels`.
- Formats with month names depend on Intl: the text may differ between languages
  (`dic`, `Dec`) and must be chosen consistently with `locale`.
- There is no DOM observer: markup added after page load requires `init(container)` or
  the constructor. In apps that create pickers from JavaScript (React, Alpine), hosts
  must not have `data-tick-tock-toggle`.
- One picker per element; ESM, CommonJS and UMD have separate registries: do not mix
  formats on the same page.
- Modern browsers with `light-dark()`, `color-mix()`, `:has()` and SVG masks.
- Automated accessibility checks (axe, WCAG 2.2 AA) do not replace testing with screen
  readers and real devices; color customizations must be rechecked for contrast.

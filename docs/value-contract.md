# Value contract

> **Decisions in force:** this contract describes the current behavior. Where it contradicts the [decisions in force after task 7](ai-project-context.md#decisions-in-force-after-task-7), those decisions prevail.

This document defines values, parsing and validation. Identity, attributes and event
names are described in the [component contract](component-contract.md);
task status and current checks are in the [project context](ai-project-context.md).
The contract covers the Gregorian calendar in the browser's local time zone.

## Choices agreed with the maintainer

- Events pass copies of `Date` (and, for periods, the canonical string
  representations), alongside `value`, `technicalValue` and `plain` (#9, see below).
- Changes are notified during selection. The presence of the footer does not defer
  events until OK. Sessions and restoring follow the [lifecycle contract](lifecycle-contract.md).
- Invalid typing keeps the last valid value and the wrong text visible,
  flagging it as an error. It does not implicitly convert the model to `null`.
- With a format that contains the time, `minDate` and `maxDate` constrain the full date and time;
  without the time the comparison is by calendar day.

The grammars, the normalization and the period rules described below are
the implementation decisions of task 3 that make these choices explicit.

## Model and exchanged values

### Configuration: fixed technical format (#9)

Options with date or time values (`date`, `startDate`, `endDate`, `calendarDate`,
`minDate`, `maxDate`, `disabledDates`, `ranges`, `time`) accept **only** the technical
format of the selection type, a `Date`, or a value without a time zone
([`PlainDate`, `PlainTime`, `PlainDateTime`](../js/src/util/plain-date.js)):

| Mode | Technical string | `date` value in events |
| --- | --- | --- |
| Day, without time | `Y-m-d` (`2026-10-23`) | New `Date` at the start of the local day, or `null` |
| Day with time | `Y-m-d H:i:s` (`2026-10-23 09:30:00`) | New `Date` with local date and time (a time skipped by daylight saving time moves to the next valid instant: `plain` and `technicalValue` keep the chosen one), or `null` |
| Week | `o-\WW` (`2026-W43`) | `2026-W43` or `null` |
| Month | `Y-m` (`2026-10`) | `2026-10` or `null` |
| Quarter | `Y-\Qq` (`2026-Q4`) | `2026-Q4` or `null` |
| Year | `Y` (`2026`) | `YYYY` or `null` |
| TimePicker, TimeRangePicker | `H:i:s` (`09:30:00`) | New `Date` on the local day `1970-01-01` in the payload, or `null` |

Not accepted: numeric timestamps (`TypeError` from the type check), ISO forms
with `T`, `Z` or an offset, localized text, non-existent calendar dates (`2026-02-31`)
and, with the time, the date alone (`maxDate: '2026-12-31'` with `format: 'd/m/Y H:i'`): they raise
a `RangeError` before replacing the instance. `disabledDates` always uses `Y-m-d` days.
`calendarDate` only positions the view: it also accepts a `Y-m-d` day with
any selection type. With the time, the state is a `PlainDateTime`: seconds yes,
milliseconds no; those of a `Date` are discarded. Typing in the fields instead uses
the display format (#10).

### Events: displayed, technical and time-zone-free value (#9)

Every value event (`dateChange`, `startDateChange`, `endDateChange`, `timeChange`)
and the `confirm`/`cancel` events contain, in addition to `date`:

- `value`: the field text, that is exactly what the form submits;
- `technicalValue`: the technical format (`2026-10-23`, `2026-10-23 09:30:00`,
  `09:30:00`; for periods `2026-W43`, `2026-10`, `2026-Q4`, `2026`);
- `plain`: the `PlainDate`, `PlainDateTime` or `PlainTime` value, or `null`.

For DateRangePicker, `confirm` and `cancel` also have `start` and `end` with these three
fields for each endpoint. Tests in [values.spec.js](../tests/browser/values.spec.js)
("value events expose…") and in the [type tests](../tests/types/core.mts).

Accepted years range from 1 to 9999, without reinterpreting 1–99 as 1901–1999.
Year strings use four digits; short years are displayed with the necessary
leading zeros in the fields. Invalid `Date`s and values outside this range are rejected.

**The state contains no `Date` (#29).** Pickers and calendar work on values without a time
zone: `PlainDate` for days and periods (the first day of the period, the Monday
for the ISO week), `PlainDateTime` for day and time (#15), `PlainTime` for times
(#14). Configuration, minimums, maximums, disabled dates, presets, calendar, focus and
hover use the same immutable values. `Date`s exist only at the boundaries: those passed
in the configuration (read with their local fields), the convenience `date` of events (a new
object for every event) and the `render*Cell` callbacks (a copy of the start of the local
day). `disabledDates` predicates receive the day's `PlainDate` (#12). Calendar cells expose the day in
`data-tick-tock-date` in the technical format (`2026-10-23`); the calendar's internal events
carry a `PlainDate`. Arrays of time
options, disabled dates and preset pairs are copied where they are normalized.
Functions remain caller callbacks and must be deterministic.

## Calendar dates, instants and time zones

A technical string is a calendar value, never an instant: `2026-10-23` is
**October 23** and `2026-10-23 01:30:00` is 01:30 on October 23 in any browser
time zone. There are no forms with `Z` or an offset to convert. A `Date` passed in
the configuration is read with its local fields; without the time its day is kept
and the time is reset to zero. The plugin does not handle time zones: the server decides the value.

Construction checks every field: `31/02/2026`, `2026-02-31`, hour 24,
minutes/seconds 60 and unrecognized suffixes are not normalized into other values.
Values typed into the fields follow the same validation rules.

Rules for clock changes:

- With the time, the state is a `PlainDateTime` (#15), without a time zone: a skipped time
  (`2026-03-29 02:30:00` in Europe/Rome) or a repeated one (`2026-10-25 02:30:00`) is
  kept as chosen in the field, `FormData`, `technicalValue`, `plain` and state.
  Only the convenience `date` of events, being an instant, moves the skipped time
  to the next valid instant. Tests in the requirements of #15.
- The calendar does not depend on the browser time zone: a day whose midnight is skipped
  (`2026-09-06` in America/Santiago) and even an entirely skipped day (`2011-12-30`
  in Pacific/Apia) are shown, selectable and stay so in the field, `FormData`,
  `technicalValue` and state. Only the convenience `date` of events uses the first
  available instant of the day (01:00 in the first case; in the second the browser moves it to the
  next day). Tests in [values.spec.js](../tests/browser/values.spec.js) and in the Node processes with
  different `TZ` values of [date-values.test.js](../tests/unit/date-values.test.js).

These behaviors are verified in the [value tests](../tests/unit/date-values.test.js)
with separate Node processes for the time zones, without changing the suite's global time zone.

## Grammars and formatting

### Display format with PHP tokens (#10)

For DatePicker and DateRangePicker (day selection, with or without time) and for the
TimePicker, the field text follows the `format` option, written with PHP-style tokens and handled by a single engine
([format.js](../js/src/util/format.js)) that works on time-zone-free values:

| Token | Meaning | Token | Meaning |
| --- | --- | --- | --- |
| `d` / `j` | Day with / without leading zero | `H` / `G` | Hour 0–23 with / without leading zero |
| `m` / `n` | Month with / without leading zero | `h` / `g` | Hour 1–12 with / without leading zero (with `A` or `a`) |
| `M` / `F` | Short / full month name, without a period (`dic`, `Dec`, `dicembre`) | `A` / `a` | `AM`/`PM` or `am`/`pm` |
| `Y` | 4-digit year | `i` / `s` | 2-digit minutes / seconds |
| `W` / `o` | ISO week and its year | `q` | Quarter 1–4 (extension, does not exist in PHP) |

A character preceded by `\` is literal; any other letter is an unknown token and
raises a `RangeError`, as does an incomplete format or one with repeated components. In date
pickers the format describes a date or a date with time: **time tokens enable
time selection** (#15), with columns and cycle according to the time rules. The
`timepicker` option has been removed and raises a `TypeError`. In the TimePicker the format describes
only a time. For periods (#13) the format describes exactly the period: `kind`
`month` (`m/Y`, `Y-m`, `M Y`), `year` (`Y`), `week` (`o-\WW`, `\WW o`) or `quarter`
(`Y-\Qq`, `\Qq Y`); a finer token, such as `d` with `month`, raises a `RangeError`.
Without `format` a period uses its own technical format.

**Without `format`** the default comes from a fixed table, the same in every engine:
`d/m/Y` and `H:i` for Italian, `m/d/Y` and `h:i A` for `en-US`, `Y-m-d` and `H:i:s` for any
other language. Without `format` a date picker is date-only; **`format: 'datetime'`** requests
the language's date and time, joined by a space (`d/m/Y H:i`). The TimePicker uses only the time
part. The `minutes` and `seconds` options do not change the format.

**Typing is accepted only in the configured format:** full match,
exact digits and separators (leading and trailing spaces ignored), values validated as
`PlainDate`/`PlainDateTime` (`31/02/2026` rejected). The only tolerance is the letter case
of month names. No fallback to other formats, to ISO forms or to `Date.parse`. Month
names come from `Intl`, for the language only. Tests in [format.test.js](../tests/unit/format.test.js)
and in the requirements of #10 in [requirements.spec.js](../tests/browser/requirements/requirements.spec.js).

Weeks follow the ISO year and start on Monday: with `selectionType: "week"` the
calendar rows always start on Monday, whatever `firstDayOfWeek` is (0–6,
default 1), so a row matches the chosen week. 29/12/2025 belongs to
`2026-W01` and 01/01/2027 to `2026-W53`; a week 53 is valid only in years that
have one (`2025-W53` is rejected). In configuration and events, weeks and
quarters use only the hyphenated forms (`2026-W45`, `2026-Q4`, uppercase markers);
the compact forms `2026W45` and `2026Q4` were removed with #13. Months and quarters
out of range (`2026-13`, `2026-Q0`, `2026-Q5`) are rejected; a typed period
must respect the `format`, and the first day of the period is derived from it.

The `inputDateFormat` and `inputDateParse` options were removed with #10: the
`format` option replaces them.

## Time rules and hidden precision

**The format decides the columns (#14).** Minutes appear only with the `i` token,
seconds only with `s`. The 12-hour cycle and the AM/PM column appear only with `h`/`g`
together with `A`/`a`; with `H`/`G` the 24-hour cycle applies in any language. Hour
labels have two digits with `H`/`h` and no leading zero with `G`/`g`; AM/PM follows the token
(`AM`/`PM` or `am`/`pm`). In date pickers with time, the embedded TimePickers and the
calendar use the time part of the picker's format. Labels do not depend on
`Intl` or on the time zone.

`hours`, `minutes` and `seconds` are only **filters**: an array of allowed values or a
predicate; `null` (default) or an empty array offer all values. They neither show nor
hide columns: `minutes: false` or `seconds: false` raise a `TypeError`.
They also restrict typed values, not just the displayed options. Arrays
contain integers within the component's range: hours 0–23 in the 24-hour cycle, 1–12 in
the 12-hour cycle (valid in both AM/PM periods), minutes/seconds 0–59; invalid values
raise a `RangeError`. A filter on a unit hidden by the format does not
apply.

The TimePicker state is a `PlainTime` without a day or time zone. The `time` configuration
accepts `H:i:s`, `PlainTime`, `PlainDateTime` (its time) or a `Date`, whose local
time is read: the day and milliseconds of the `Date` are not kept. With an empty
state, choosing a column starts from the first offered time (`00:00:00` without filters):
choosing the minutes 30 first gives `00:30` in any time zone.

Typing is accepted only in the configured format, as for dates: with `H:i`,
`08.24` and `08:24:59` are rejected, with `H.i`, `08:24` is rejected; an hour 24 or a 12-hour
value outside 1–12 is not valid. Invalid text marks the field and keeps
the last valid time.

**Hidden precision.** Units hidden by the format keep their previous value
when typing or choosing another column (with `H:i`, `09:30:45` becomes
`10:15:45` by typing `10:15`); without a previous value they are zero. In date pickers with
time, the embedded TimePicker returns only the time, which the picker combines with the
day of its own `PlainDateTime` (#15). Typing a date with time also
keeps the hidden units. Text and form contain only the visible units.

The payload of the TimePicker's `timeChange`, `confirm` and `cancel` contains `value` (the
visible text, equal to the submitted value), `technicalValue` (`H:i:s`), `plain` (the
`PlainTime`) and, for convenience, `date`: a new `Date` with the time on the local day
`1970-01-01`. `timeString` and `localeTimeString` were removed with #14.

**Time ranges (#16).** TimeRangePicker uses the same rules for `format`, columns,
filters, typing and hidden precision; `startTime` and `endTime` accept `H:i:s` or
`PlainTime`. With `allowOvernight: false` (default) the end cannot precede the start:
in the "To" column the earlier times are disabled, typed text is rejected and
a new start after the end clears the end. With `allowOvernight: true` an earlier end
applies to the next day and events report `overnight: true`; equal start and end are
an empty range (`overnight: false`). Field and form contain the two times as displayed.

## Limits, disabled dates and ranges

`minDate` and `maxDate` are inclusive. With date/time the seconds count too and they must be written
with the time (`Y-m-d H:i:s`): a limit with the date alone (`maxDate: '2026-12-31'` with
`format: 'd/m/Y H:i'`) raises a `RangeError` that asks for that form, instead of counting
as midnight of that day. To include a whole day, specify the desired final
time. Without the time the comparison ignores the time. Every rejected option states its
own technical format in the message (#12).

Periods are selection units: the minimum includes its period and the maximum
includes the whole corresponding period. A week, a month, a quarter or
a year is available if it contains at least one allowed day. With
`allowDisabledInRange: false` (default) a range of periods cannot span
an entirely unavailable period, and in a range of days every day
between the endpoints must be available, with both endpoints included. With
`allowDisabledInRange: true` (#21) only the endpoints must be available.

**Maximum duration (#21).** `maxRange` (default `null`, no limit) is a positive
integer number of `selectionType` periods, with both endpoints included: with
`maxRange: 7` by day, `01/12`–`07/12` is allowed and `01/12`–`08/12` is not; with
`maxRange: 3` by month, `2026-01`–`2026-03` is and `2026-01`–`2026-04` is not. With the time
only the days count (`maxRange: 1` allows `01/12 08:00`–`01/12 23:00`, not
`02/12 07:00`). In TimeRangePicker `maxRange` is an `H:i:s` duration (or `PlainTime`)
from start to end, which with `allowOvernight` reaches into the next day: with `08:00:00`,
`22:00`–`06:00` is allowed and `22:00`–`07:00` is not. An invalid value (zero, negative,
non-integer, non-technical time) raises a `TypeError`; a longer configured selection
raises a `RangeError`. A too-long range typed or prefilled by the server
is invalid with the `rangeTooLong` message, which states the duration in words
("L’intervallo può durare al massimo 7 giorni"; quarters in months).

**Predefined ranges (#21).** Each `ranges` entry is a pair in the technical
format (with the time if the format has it) or, from JavaScript only, a function
`today => [start, end]` that receives today as a `PlainDate` (`add`, `startOf`, `endOf`)
and is evaluated at every opening. With the time, a `PlainDate` counts as the whole day:
from the first to the last offered time. A malformed or inverted pair raises a
`RangeError`; an entry outside the constraints, longer than `maxRange` or with a `null`
endpoint stays visible but disabled. The entry equal to the current selection has
`aria-pressed="true"`. Tests in [range-selection.test.js](../tests/unit/range-selection.test.js)
and [range-selection.spec.js](../tests/browser/range-selection.spec.js).

`disabledDates` can be a `Date`, a predicate or a list of dates, predicates
and nested `[start, end]` pairs. A plain list of two dates means two
single dates; to disable a range use `[[start, end]]`. Pairs
are inclusive and ordered. Dates in the list accept the same forms as the
day and are normalized to `PlainDate`, also from an HTML attribute
(`data-tick-tock-disabled-dates='["2026-12-25", ["2026-08-10", "2026-08-20"]]'`).
Predicates receive the day's immutable `PlainDate` (`date => date.dayOfWeek === 7`
excludes Sundays); time constraints are expressed through the time options and
minDate/maxDate. The Today button is disabled if and only if today is disabled in the calendar.
Tests in [value-validation.test.js](../tests/unit/value-validation.test.js) and
[values.spec.js](../tests/browser/values.spec.js).

A range can be partial (one endpoint and `null`); when both
endpoints exist, the end cannot precede the start. With the time this also applies
within the same day. The validity required by `required` stays separate
from the model's ability to represent an empty endpoint.

The calendar reasons about available days/periods; with the time it works only on days
and disables those without an allowed time. The time of a chosen day (#15) is the one
already selected for that endpoint (for an empty end, the start's), otherwise
**`defaultTime`** (`H:i:s` or `PlainTime`, default `00:00:00`); if it is not allowed, the
`minDate`/`maxDate` of that day, then the first offered time that also respects the
range order. The Today button follows the same rule: it keeps the chosen
time or uses `defaultTime`.
Embedded times are also validated against the other endpoint and the parent's
limits, before changing its model or emitting a new value.

## Configuration and typing

After merging and type checking, `BaseComponent._validateConfig` applies
semantic validation before registering the instance or replacing an existing one.
Disallowed values, inverted limits, incompatible selections, malformed presets, a
non-technical `defaultTime` and a `format` with the time for periods raise `RangeError`;
an invalid `maxRange` raises `TypeError` (#21).

While typing:

1. Parsing and constraints immediately update `setCustomValidity` and the validity classes.
2. Wrong text stays in the field, without changing the last valid model and without
   emitting a valid-value or `null` event.
3. Acceptable text is adopted after `inputOnChangeDelay`. DateRangePicker endpoints
   are adopted together after validating the current pair;
   event callbacks already see both new values.
4. The text is reformatted and change events are emitted for the typed values
   that actually changed. An explicitly cleared field becomes `null`;
   if it is required it stays invalid for `valueMissing`, without being a parsing error.

These events indicate selection changes, not a final confirmation.
Selection from the calendar and the times emits during interaction;
typing uses the debounce. OK reads and validates pending fields immediately;
Cancel restores the opening snapshot and notifies only the values that changed.
An optional range can be partial in the model, but OK accepts only
both endpoints or both empty. Reset and update keep the same rules
of parsing, precision and copies, according to the lifecycle contract.

### Validity of the visible text

`getValidity()` and the `validityChange` event (GH-15) expose the errors that the picker
already computes for its fields, in `_fieldErrors`, the only source also for native
validity and messages:

- `getValidity()` reads the text at that moment: `{ valid, reason, message, pending }`,
  plus `start` and `end` (`{ valid, reason, message }`) in DateRangePicker and
  TimeRangePicker, also with `range: false`. The main properties are those of the first
  endpoint with an error. It returns `null` after `dispose()`.
- `reason` is a stable key: `unreadable` (`invalidDate`/`invalidTime`), `unavailable`
  (`unavailableDate`/`unavailableTime`), `tooLong` (`rangeTooLong`), `reversed`
  (`rangeReversed`/`timeRangeReversed`), `required` (`requiredDate`/`requiredTime`),
  `incomplete` (`incompleteRange`/`incompleteTimeRange`), or `null`. With `required` and
  `incomplete` the text matches the model, but it cannot be confirmed.
- `pending` is `true` when the text is acceptable but is not the model yet. It is only in
  the method, because it changes at every accepted key press.
- The event has the same properties without `pending` and is sent only when one of them
  changes, compared with the last known state; the state at creation is only readable. It
  is queued in a microtask, so an operation that changes the fields several times sends one
  event, after its value events. Causes: typing, selection, `clear`, `reset`, `update`,
  native reset, Cancel.
- While typing, an error is notified at once; a text that becomes valid is notified when it
  is adopted, not before the debounce ends.
- A disabled picker is valid. An inline TimePicker without a field is always valid.
- The `invalid`/`valid` options are a visual state decided by the application and the
  `resetBlocked` warning does not concern the text: neither changes the validity.

Form validation reuses the shared parser and not `Date.parse`.
Submit and FormData immediately adopt valid pending text, keeping compatible
localized values in the fields. Forms, messages and feedback are defined in the
[interaction contract](interaction-contract.md).

## Map for agents and regressions

| File | Responsibility |
| --- | --- |
| [value-parser.js](../js/src/util/value-parser.js) | Construction of `Date`s at the boundaries, from validated numeric fields |
| [value-validation.js](../js/src/util/value-validation.js) | Normalization of configuration, limits, periods, ranges and date payloads |
| [util/calendar.js](../js/src/util/calendar.js) | Grids, periods and technical values, availability and selection on `PlainDate` |
| [util/time.js](../js/src/util/time.js) | Columns from the format, filters, labels and search for a valid time (`PlainTime` or the time of a `PlainDateTime`) |
| [date-values.test.js](../tests/unit/date-values.test.js) | Technical values, calendar and boundary `Date`s across different time zones and DST |
| [value-validation.test.js](../tests/unit/value-validation.test.js) | Configuration invariants, copies and period availability |
| [values.spec.js](../tests/browser/values.spec.js) | Contract in the pickers: typing, errors, constraints, events, presets and forms |
| [forms.spec.js](../tests/browser/forms.spec.js) | Submit before the debounce, native validation, FormData and reset |
| [lifecycle.spec.js](../tests/browser/lifecycle.spec.js) | Preservation of values, precision, copies and periods in cancel/reset/update |

`_isTimeAllowed` is the internal link through which the parent picker validates the
embedded TimePicker; it is not a public integration option.
Parsing of configuration, input and forms must keep using these modules.
Do not restore permissive fallbacks to fix a single local example.
The earlier identity, interaction and distribution regressions remain required.

## Limits and integrations

Non-Gregorian calendars are not a supported selection mode. The
tested locales do not exhaust all the combinations offered by Intl; preserve
the round-trip regressions and the documented limits of the grammars.

Types, adapters and examples keep the `Date | periodString | null` payload,
as verified by the type and integration tests described in the
[distribution contract](distribution-contract.md). Serialization for
persistence remains the application's responsibility: the forms' local strings
are not an implicit exchange format.

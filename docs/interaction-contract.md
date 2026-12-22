# Interaction contract

> **Decisions in force:** this contract describes the current behavior. Where it contradicts the [decisions in force after task 7](ai-project-context.md#decisions-in-force-after-task-7), those decisions prevail.

This document defines interaction, accessibility and forms. Identity and events are
in the [component contract](component-contract.md), parsing and constraints in the
[value contract](value-contract.md), sessions and resources in the
[lifecycle contract](lifecycle-contract.md), CSS in the
[style contract](style-contract.md). Status and results of the checks are in the
[project context](ai-project-context.md).

## Agreed decisions

- Default texts follow `locale`: Italian and English, with English as the fallback
  for other languages. All labels and messages can be customized.
- Form fields submit their names and the localized values shown in them.
  No parallel ISO fields are introduced; events keep exposing copies of Date.
- The popup is **non-modal**. Tab can leave the picker; focus is not trapped.
  With a footer, leaving cancels, like Escape and an outside click; without a footer it keeps the changes.
- Form submission immediately adopts the pending text and confirms a valid selection,
  even with a footer. A normal outside click still cancels with a footer.

## Accessible names and structure

The indicator and the cleaner are native `type="button"` buttons, with localized names.
Enter and Space use the buttons' native activation. Hover previews
are non-interactive elements with `aria-hidden`, without input copies
reachable by keyboard or included in the form.

| Options | Use |
| --- | --- |
| `inputId` | ID of the DatePicker or TimePicker field |
| `startInputId`, `endInputId` | IDs of the two DateRangePicker endpoints |
| `ariaLabel` | Explicit name of the single field and of the time controls group |
| `ariaStartLabel`, `ariaEndLabel` | Explicit names of the range fields |
| `ariaDialogLabel` | Name of the popup |
| `ariaDescribedBy` | Space-separated IDs of additional application descriptions |

Omitted IDs derive from the host ID or from an instance identifier and
stay stable across updates. Explicit IDs must be unique in the document.
Use these options instead of modifying the generated DOM after construction:

```html
<label for="arrival">Arrivo</label>
<div id="arrival-picker"></div>
```

```js
const picker = new DatePicker('#arrival-picker', {
  locale: 'it-IT', inputId: 'arrival', required: true
})
```

If an associated HTML label exists, the picker keeps its accessible name;
otherwise it uses the localized text. Explicit `aria*Label` options take precedence.
For a range, associate a label with each ID. The placeholder does not replace
the label. The fields describe an example of the current format and the error
feedback; `ariaDescribedBy` is added to these descriptions.

Popup fields have the `combobox` role, `aria-haspopup="dialog"`, `aria-controls`
and `aria-expanded`. The popup has `role="dialog"` and `aria-modal="false"`.
The indicator exposes controls and expansion; the host div does not expose an
ARIA expansion attribute without a role. The host's original attribute is restored
on destruction, like the other attributes owned by the picker.

Each calendar panel contains a named grid. The headers
expose the full weekday names, even when abbreviated on screen;
week numbers have row headers. Cells expose the full date,
selection, unavailability and `aria-current="date"` for today. The name also includes
the visible text when the full form represents it differently
(for example `1, 01/10/2026`). Custom renderers must keep understandable
text and must not introduce nested interactive controls in the cells.

## Keyboard and focus

Opening by clicking the field keeps typing in the field. ArrowDown from
a field opens the popup and moves focus to the selection, to today or to the first available
value. Activating the indicator from the keyboard moves focus into the controls.
An end field reached by keyboard sets selection of the end endpoint.

Each grid has a single element with `tabindex="0"`; the others use `-1`.
The ISO week makes the whole row reachable. Disabled days of the current month
remain explorable with the arrow keys and announce their unavailability; Enter/Space do not
select them. Adjacent non-selectable cells do not become focus stops.
Navigation follows local days, avoiding sums of fixed durations during clock changes.

| Key | Days | Months / quarters / years |
| --- | --- | --- |
| ArrowLeft/ArrowRight | Previous/next day, reversed in RTL | Previous/next period, reversed in RTL |
| ArrowUp/ArrowDown | One week | One row of the view (three months/years, four quarters) |
| Home/End | Start/end of week according to `firstDayOfWeek` | First/last cell of the row |
| PageUp/PageDown | Previous/next month | Previous/next year; ten years in the years view |
| Shift + PageUp/PageDown | Previous/next year | Ten years; one hundred years in the years view |
| Enter/Space | Selects the available value | Selects the period or enters the lower view, depending on the mode |

Month/year moves clamp the day to the last existing day, without
jumping to the following month. Navigation stays within years 1–9999. In
week selection all arrow keys move by one week; Home/End reach the
first/last row of the grid. Weeks stay ISO and start on Monday: in
week selection the rows always start on Monday, whatever
`firstDayOfWeek` is (0–6, default 1), so a row is exactly the chosen week (#13).
Other selections follow `firstDayOfWeek`.

Time rolls have one listbox per component and a single Tab stop per column.
ArrowUp/ArrowDown and Home/End move focus between available options; Enter/Space adopts
the value and moves to the next column. ArrowLeft/ArrowRight change column,
respecting RTL. Navigation alone does not change the value. The select variant
uses native controls. Both disable options that would produce a time
forbidden by the filters, by the day or by the other constraints of the parent picker.

Tab goes through the picker's controls and then continues into the form. An external menu
is inserted into the logical sequence after the host's controls, even if the DOM
places it at the end of the document. Shift+Tab applies the reverse sequence.
Escape closes according to the footer and returns focus to the opening control; OK and
Cancel do the same if focus still belongs to the picker. Tab, outside focus or click
do not pull focus back to the field. After a rebuild the return
point can become the recreated field. A `hide` prevented by the application
can keep the popup open and prevent leaving at the boundary via Tab.

A successful update restores the equivalent control when it still exists:
field by ID, cell by date, navigation action, time component/value
or position of the generic button. If the control cannot be recovered, it uses the field
or the first available control. Previous DOM
references are still not part of the public API.

## Clicks and containers

**The clicked element stays in the document (GH-16).** A menu, dropdown or popover that
contains the picker often closes when it does not contain `event.target`. For every click
inside the popup or a standalone Calendar, `event.target` stays in the document, inside the
same popup, until the click has finished its propagation, and the click reaches `document`:
days and periods, navigation, month and year views, presets, footer buttons, time controls,
also when the application calls `update()` in a value event.

The view is redrawn at once, as before; only the fragment that held the clicked element is
put back after the new view, with `display: none` and `data-tick-tock-leaving`, and removed
in the following task. A microtask is not enough: with a real click it runs between one
listener and the next. The fields of the fragment are disabled, so they are neither
submitted nor validated; the picker does not read it as its own view. Another redraw during
the same click keeps it after the newest view. `dispose()` removes it at once: after a
`dispose()` during the click the host is clean and the target is no longer in the document.

The clear button is not removed by its own click and, as before, stops its propagation so
that it does not open the popup. Tests in
[clicked-node.spec.js](../tests/browser/clicked-node.spec.js).

## Forms and validation

Field names keep the existing precedence: `name`/`startName`,
`endName` or names derived from the host; an adopted input (#11) uses its own `name` and
does not receive a name derived from the host. Submitted values are exactly the visible ones,
formatted according to the `format` option (or the language default). Periods keep their own
canonical grammar. A TimePicker `type: 'inline'` with an explicit `name` uses a
hidden native select, with a single localized option, to take part in the form
and in validation. Its visible controls remain the point of interaction.
An inline without `name`, including the children of date pickers, adds no submitted fields.

**Existing inputs (#11).** A picker created on an `<input type="text">`, or on a
container with one or two text inputs (the first is "from" and the second "to", or
`data-tick-tock-role="start|end"`), uses those inputs instead of creating new ones. The
original attributes provide the configuration defaults: `name`, `id`,
`placeholder`, `required`, `disabled`, `readonly`, `aria-label` and `aria-describedby`;
`data-tick-tock-*` attributes and JavaScript options take precedence. Classes,
`form`, other attributes and `<label for>` stay unchanged, so the existing label remains
the accessible name. The initial `value` is read with `format`, takes precedence over
`date`, `startDate`, `endDate` and `time` (an empty field lets the configuration apply)
and becomes the base for the native reset. An unreadable `value` stays in the field with an
empty selection, the field invalid and a console warning; reset restores it as such.
An `inline` TimePicker cannot adopt an input (`TypeError`). Tests in
[forms.spec.js](../tests/browser/forms.spec.js) and in the requirements of #11.

Valid typing is adopted after the debounce; validity is updated
immediately through the same parser and the same constraints as the model. Visible,
localized errors are linked to the fields through `aria-invalid`, `aria-errormessage`
and descriptions; the feedback uses a status region. The last valid model stays
intact during wrong typing. A partial range is usable during
selection but blocks OK and submit, even with `required: false`. A range longer
than `maxRange` is invalid with the `rangeTooLong` message (#21), one whose end is before
its start with `rangeReversed` or `timeRangeReversed` (GH-14).

**Messages and `required` (#19).** `required` is `false` for fields created by the picker;
with existing inputs the default is their `required` attribute. A required, empty field
has `valueMissing` and the `requiredDate`/`requiredTime` message; in a range both fields are
required. Text that cannot be read in the format makes only its own
field invalid, with `invalidDate`/`invalidTime`: the `{format}` placeholder becomes an example
in the display format ("Inserisci una data valida, per esempio 23/11/2006.",
"… per esempio 2006-W47." for weeks). A readable but disallowed value (limits,
disabled dates, times not offered) marks all fields with
`unavailableDate`/`unavailableTime`, or `rangeTooLong`.

**Endpoint order (GH-14).** When both endpoints are allowed on their own and the end is
before the start, all fields get `rangeReversed` ("La data di fine non può precedere quella
di inizio."), for every selection type. Two times of the same day in a DateRangePicker
with a time, and the TimeRangePicker without `allowOvernight`, get `timeRangeReversed`
("L’orario di fine non può precedere quello di inizio."); with `allowOvernight` an
earlier end is on the next day and is not an error. If an endpoint is also outside the
limits, disabled or not offered, `unavailableDate`/`unavailableTime` prevails.

**Outside a form (GH-15).** The same errors can be read with `getValidity()` and followed
with `validityChange`, with a `reason` that does not depend on the language: see the
[value contract](value-contract.md#validity-of-the-visible-text). Tests in
[forms.spec.js](../tests/browser/forms.spec.js) and [values.spec.js](../tests/browser/values.spec.js).

**Range selection (#21).** The same rules apply to days, days with
time, weeks, months, quarters and years:

- on opening, the clicked segment is active; from the icon "from" is active, or "to" if
  "from" has a value and "to" does not;
- with "from" active, a click sets the start and moves to "to"; a "to" that would no
  longer form an allowed range (earlier, too long or beyond a disabled day)
  is cleared;
- with "to" active, a period equal to or later than "from" sets the end; an earlier one
  becomes the new "from" and "to" remains to be chosen. With the time, a new "from" on the
  day of "to" without a time earlier than its own clears "to";
- while choosing "to", periods beyond `maxRange` and, without `allowDisabledInRange`,
  those after the first unavailable period are disabled (`aria-disabled`), and a
  click on them changes nothing. No selection is cleared silently;
- the preview (mouse or keyboard focus) highlights the resulting range and shows the
  value in the segment that would be set.

The picker integrates automatically with the native form, without marker classes:

- **Submit** with a button, Enter or `requestSubmit()`: adopts the pending text before
  the normal bubble-phase submit listeners, even if registered before the picker.
  It confirms the valid popup with `reason: 'submit'`. Native validation can block
  the submit event before the listeners run: immediate feedback makes it possible
  to block this path too. An error keeps the popup open.
- **`novalidate` / `formnovalidate`**: keeps the native behavior and allows
  submitting the wrong text without adopting it into the model. An invalid popup is
  closed without confirmation if the submission reaches the listener.
- **`new FormData(form)`**: keeps the native fields, order, names and localized text;
  adopts the valid pending text through `formdata`, without introducing validation
  or confirmation. Collection precedes `formdata`: any reformatting of the field
  during adoption does not rewrite the snapshot already collected. Wrong text also
  stays in the FormData, as with native inputs.
- **Native reset**: first checks the compatibility of the configured value and, after
  the native controls are reset, restores the model in the next task with a
  zero-delay timer owned by the view. A microtask is not enough: in resets
  triggered by real buttons it can precede other listeners and the native reset. It cancels the debounce and closes the popup with `reason: 'reset'`, without
  undoing the reset through the previous snapshot. If `reset` is prevented
  by the application, it does not change text, model or timers.
- **Incompatible reset**: prevents the entire native reset before it also changes
  the other fields, and shows a localized warning; the valid selection does not become
  invalid. The `picker.reset()` method instead still raises `RangeError`.
- **Disabling**: disabled inputs, including through a fieldset, are excluded
  from the FormData and do not open the popup. A disabled named inline does not adopt
  selections from the rolls.

Listeners follow the current native association even when a connected host is moved
into another form. The picker's submit listeners use the capture phase on the form;
they cannot precede application capture listeners on ancestors that have already
done their work. `form.submit()` bypasses validation and the submit event
by definition: use `requestSubmit()` when the full behavior is needed.
An application listener that prevents the submit after the picker does not undo the
change/confirmation events already emitted.

Synthetic native `change` events bubble from the field to the form. No
`input` events are added for programmatic selections. Reset/update/dispose
keep the listener ownership boundaries and cancel the pending work
of the old view, including reset timers.

## Localization

`labels` accepts a partial object of non-empty strings. Unknown keys
or wrong values are rejected by configuration validation.
The update merge stays shallow: a new `labels` object replaces
the previous one entirely. The normalized dictionary is a copy.

| Keys | Content |
| --- | --- |
| `date`, `startDate`, `endDate`, `time`, `startTime`, `endTime` | Field names |
| `from`, `to` | "From" and "To" groups of the TimeRangePicker |
| `openDate`, `openRange`, `openTime`, `openTimeRange`, `clearDate`, `clearRange`, `clearTime`, `clearTimeRange` | Indicators and cleaners |
| `calendar`, `week`, `chooseMonth`, `chooseYear` | Calendar and view selectors |
| `previousMonth`, `nextMonth`, `previousYear`, `nextYear`, `previousDecade`, `nextDecade` | Navigation |
| `hours`, `minutes`, `seconds`, `meridiem` | Time components |
| `cancel`, `confirm`, `today` | Buttons |
| `invalidDate`, `invalidTime` | Unreadable text, with the `{format}` placeholder for the example |
| `unavailableDate`, `unavailableTime`, `requiredDate`, `requiredTime`, `incompleteRange`, `incompleteTimeRange`, `rangeTooLong`, `rangeReversed`, `timeRangeReversed`, `resetBlocked` | Errors and warnings (`rangeTooLong` with the `{max}` placeholder) |
| `format` | Format description, with the `{format}` placeholder |
| `keyboardHelp` | Grid navigation instructions |

The earlier explicit options remain compatible: `ariaNav*Label`,
`ariaSelect*Label`, `placeholder` and the `cancelButton`, `confirmButton`,
`todayButton` strings override the automatic text. These buttons accept `true`
(automatic text), `false` (absent) or a custom string. Labels
are also passed to the embedded calendars and times.

Dates, months, days, numbers and AM/PM periods are produced by Intl; other languages
keep these local formats while using the fallback English UI dictionary.
The library does not promise complete UI translations for locales other than Italian/English,
nor calendars other than the Gregorian one. Exception messages for wrong programmatic
configurations stay in English.

## Viewport, touch and direction

Below 768 px a single calendar panel remains. Resizing rebuilds only
the Calendar view when the threshold changes: it keeps the inputs, the pending text,
the validity, the debounce, the values and the picker's cancel snapshot.
The month of the focused date stays visible. Embedded times are always
one per effective endpoint, regardless of the number of panels.

The popup limits width and height to the viewport, with internal scrolling and a reachable
footer. `visualViewport.resize` updates the height limit for the virtual
keyboard too; listeners are released on destruction. Presets, navigation
and ranges adapt to narrow viewports. The main touch buttons have a
minimum size of 44 px; cells can shrink to fit a grid at 320 px.

Arrows, icons and positioning follow the host's computed direction, even in
RTL sections of an LTR page. An external popup copies this direction on opening
and on resize. Color tokens instead keep following normal CSS inheritance.

## Checks and limits

- [accessibility.spec.js](../tests/browser/accessibility.spec.js): roles, names, grids,
  keyboard, focus, Tab, localization and axe analysis. axe uses the explicit WCAG 2.2 AA
  rules (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, plus `best-practice`)
  through [support/axe.js](../tests/browser/support/axe.js), and therefore `target-size` too.
  The scenarios are:
  - popups of the three pickers, with and without a container;
  - months, quarters and years views and range by week;
  - invalid fields with the message;
  - TimePicker roll and select, inline and popup;
  - the four components in RTL;
  - default light/dark themes and Bootstrap;
  - TimeRangePicker in [time-range.spec.js](../tests/browser/time-range.spec.js).
- [forms.spec.js](../tests/browser/forms.spec.js): submit, pending text, confirmation,
  localized values, reset, FormData, labels, fieldset and resource release.
- [responsive.spec.js](../tests/browser/responsive.spec.js): resize, focus and snapshot,
  wrong/pending text, simulated touch, narrow viewport and local RTL.
- [calendar-navigation.test.js](../tests/unit/calendar-navigation.test.js),
  [labels.test.js](../tests/unit/labels.test.js): local arithmetic and dictionaries.

**Forced colors (#23).** In `forced-colors: active` (Windows high contrast)
selection, range, today, focus, disabled states and icons stay distinguishable through
borders, outlines and system colors; the rules are described in the
[style contract](style-contract.md#adaptation-and-focus). The
[styles.spec.js](../tests/browser/styles.spec.js) test compares the computed styles with
Playwright's emulation: Chromium and Firefox apply forced colors, WebKit only emulates
the media query and does not support `forced-color-adjust`.

The suites are set up for Chromium, Firefox and WebKit. `test:browser` uses
Chromium; `test:browser:all` runs the three projects. The automatic axe checks
include contrast in the tested cases, but do not certify WCAG conformance,
reading with every screen reader, touch hardware or the behavior of the virtual
keyboard on every device. These manual checks remain recommended
in the host application, especially after CSS or renderer customizations.

Project references: WAI-ARIA patterns for
[grids](https://www.w3.org/WAI/ARIA/apg/patterns/grid/) and
[combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/),
[date picker example](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)
(adapted here to the non-modal choice),
[HTML form algorithm](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#form-submission-algorithm)
and [limits of Playwright automated tests](https://playwright.dev/docs/accessibility-testing).

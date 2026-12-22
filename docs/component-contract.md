# Component identity and wiring contract

> **Decisions in force:** this contract describes the current behavior. Where it contradicts the [decisions in force after task 7](ai-project-context.md#decisions-in-force-after-task-7), those decisions prevail.

This document describes the runtime contract of the components. Parsing, values and
validation are defined in the [value contract](value-contract.md); sessions,
confirmation, updates and resources in the [lifecycle contract](lifecycle-contract.md).
Classes and CSS customization are in the [theme contract](style-contract.md);
ARIA, keyboard, localization and forms in the [interaction contract](interaction-contract.md).
Exports, types and adapters are in the [distribution contract](distribution-contract.md). For status and open issues see the
[project context](ai-project-context.md).

## Identity, instances and exports

| Class | `NAME` | `DATA_KEY` | Optional jQuery plugin |
| --- | --- | --- | --- |
| `DatePicker` | `date-picker` | `tick-tock.date-picker` | `tickTockDatePicker` |
| `DateRangePicker` | `date-range-picker` | `tick-tock.date-range-picker` | `tickTockDateRangePicker` |
| `TimePicker` | `time-picker` | `tick-tock.time-picker` | `tickTockTimePicker` |
| `TimeRangePicker` | `time-range-picker` | `tick-tock.time-range-picker` | `tickTockTimeRangePicker` |
| `Calendar` | `calendar` | `tick-tock.calendar` | None |

`BaseComponent` derives `DATA_KEY` from `NAME`, `EVENT_KEY` from `DATA_KEY` and
`eventName(name)` by appending `EVENT_KEY` to the event name. The components' local
constants follow the same derivation. `VERSION` derives from `package.json` through `js/src/version.js`; build and sources
use the same metadata, with no second constant to update.

`getInstance(elementOrSelector)` returns the registered instance or `null`;
`getOrCreateInstance(elementOrSelector, config)` returns the existing one or
creates one. The configuration passed for an already existing instance is not applied
implicitly. `dispose()` removes the registration; a later creation uses
a new instance. Calling the constructor directly replaces the instance of the
same class only after the new view has been prepared successfully, destroying
the previous one. Configuration or rendering errors preserve the existing instance;
a failed preparation also releases any child components.

Only one component per element is allowed. If another class has already registered
the host, construction throws `TypeError` before modifying the DOM; no unregistered
instances are created. To change class, explicitly destroy
the previous one. DatePicker extends DateRangePicker and registers only its own
identity, while embedded calendars and time pickers have separate elements.

The ESM, CommonJS and UMD entry points export (#24) the components `Calendar`, `DatePicker`,
`DateRangePicker`, `TimePicker` and `TimeRangePicker`, the `init` function, the
`format`/`parse` utilities and the `PlainDate`, `PlainTime` and `PlainDateTime` classes of the
[value contract](value-contract.md). The only global container of the UMD build is
`window.tickTockPicker`: components and utilities do not become globals of the same name.
Calendar is a supported component: a calendar with no field and no popup, with the
calendar options of the date pickers, `update(options)`, `refresh()`, `dispose()` and the events
listed below. It has no jQuery plugin.

## HTML attributes and configuration

The JS prefix is exclusively `data-tick-tock-*`. No other attribute prefixes,
event namespaces or legacy jQuery plugin names are provided as aliases.

```html
<div id="booking-date"
  data-tick-tock-toggle="date-picker"
  data-tick-tock-config='{"locale":"it-IT","required":false}'
  data-tick-tock-placeholder="Scegli una data"></div>
```

**Data API and `init(root)` (#24).** The import registers the components without touching the DOM. On `DOMContentLoaded`, or
immediately if the document has already been parsed (`module` or `defer` scripts, or scripts loaded
later), the entry point initializes the elements with `data-tick-tock-toggle="date-picker"`,
`"date-range-picker"`, `"time-picker"`, `"time-range-picker"` or `"calendar"`, without
waiting for images and the other resources of the `load` event. The
`data-tick-tock-no-auto-init` attribute on `<html>` or `<body>` disables this initialization.

`init(root = document)` creates the missing instances for the elements with the attribute
inside `root` (a document, an element or a fragment) and for `root` itself if it
has it. Existing instances, including embedded time pickers, are left unchanged, so
calling it again creates no duplicates and does not modify the DOM. It is meant for content
added later, for example by the server, because there is no DOM observer;
the constructor and `getOrCreateInstance` remain the alternatives. Disabled
elements are initialized and shown as disabled. An element with an
invalid configuration does not stop the others: at the end `init` throws its error,
or an `AggregateError` with all the errors. Without a DOM it throws an explicit error.

There is only one global listener per type: the first picker created adds to the document
a `click` listener and a `keyup` listener that close the open popups of all classes on an
outside click or on Tab. Before the first instance, and with Calendar instances only, the library
has no `click` listeners on the document.

JavaScript initialization of the pickers sets `data-tick-tock-toggle` to the `NAME`
of the concrete class, which is also used to find the open popups to close on an outside
click. The `range` option changes the selection mode, not the registered identity
or the namespace. Destruction restores the original value of the attribute,
including the empty string, or removes it if it was absent before. The original value
is captured in the constructor; internal rebuilds must not overwrite it.
Standalone Calendar is initialized from markup, from `init` or from the constructor;
it does not add `toggle` automatically.

If an external button opens the popup from a `click` handler, stop the propagation
of that click before calling `show()`, otherwise the document listener
treats it as an outside click and closes the popup again. The `examples/main.js` page shows
this handling; later clicks outside the picker keep closing it.

Precedence, from lowest to highest, is:

1. Component defaults.
2. JSON object in `data-tick-tock-config`.
3. Individual `data-tick-tock-*` attributes.
4. Configuration object passed from JavaScript.

With existing inputs (#11), the values read from the original attributes of the adopted
inputs (`name`, `id`, `placeholder`, `required`,
`disabled`, `readonly`, `aria-label`, `aria-describedby`) are inserted between the defaults and the JSON. A picker created on an
`<input>` reads the `data-tick-tock-*` attributes from the input, builds its own
structure in a new `<div>` that takes the place of the input, registers the instance both
on the input and on the container (`getInstance(input)` works) and dispatches its events
from the input, from which they bubble up to the container and the ancestors.

The constructors of Calendar, DateRangePicker and TimePicker pass the JavaScript object
to `BaseComponent` and use the resulting configuration without repeating the merge.
Type checking and the subsequent semantic validation (`_validateConfig`)
run on the final object: an HTML value of the wrong type
can be replaced by a valid JavaScript option. If the final value is still
wrong, construction fails without registering a new instance.

`Manipulator` reads and writes the same prefix, translating for example
`calendarDate` into `data-tick-tock-calendar-date` and `calendarIndex` into
`data-tick-tock-calendar-index`. The values `true`/`false`, numbers, the string `null` and
JSON are normalized; JSON is first read as is and only as a fallback
in the Bootstrap-style encoded form, so a value containing `%` stays JSON (#30).
An empty attribute marks the option as present, like HTML boolean attributes
(#30): it is `true` if the option accepts a boolean or is not declared in `DefaultType`,
otherwise `null` if the type accepts it, or `''` if it accepts only strings; in the
other cases it becomes `null` and type checking rejects it. No option accepts
both a boolean and `null` (`tests/unit/config.test.js`).
`data-tick-tock-config` is read separately and does not become a regular option:
absent or empty it is `{}`, otherwise it must contain a JSON object. Text that is not
JSON, or JSON that is not an object, throws a `TypeError` with the attribute name
(for invalid JSON, `cause` is the `JSON.parse` error); with `init()` the error is
collected with those of the other elements (`tests/browser/data-api.spec.js`). An empty string
inside the JSON stays an empty string.
The `sanitize`, `allowList` and `sanitizeFn` options are excluded from both HTML
forms and can be set only via JavaScript.

The calendar produces `data-tick-tock-date` on the cells and
`data-tick-tock-calendar-index` on the panels. TimePicker produces
`data-tick-tock-hours`, `-minutes`, `-seconds` and `-meridiem` on the relevant options.
These attributes are used by internal interactions: change producers
and consumers together. The `data-tick-tock-target` and `data-tick-tock-dismiss` attributes
no longer exist: the Bootstrap utilities that used them were removed in #7.

## Events

Custom events are dispatched on the respective element and normally
propagate through the DOM. Listen to the full name, for example:

```js
const picker = DatePicker.getOrCreateInstance('#booking-date')
const element = document.querySelector('#booking-date')
element.addEventListener(DatePicker.eventName('dateChange'), event => {
  console.log(event.date)
})
picker.show()
```

The payload is exposed as properties of the event (`event.date`, `event.view`, etc.),
not in `event.detail`. Dates are copies; types, precision, null and constraints are
specified in the [value contract](value-contract.md).

| Component | Events | Specific payload |
| --- | --- | --- |
| All three pickers | `show`, `shown`, `hide`, `hidden` in their own namespace | `reason`; `show` and `hide` are cancelable |
| All three pickers | `confirm`, `cancel` in their own namespace | Selection values and `reason`, according to the lifecycle contract |
| All pickers | `validityChange` in their own namespace (GH-15) | `valid`, `reason`, `message`; `start` and `end` (same properties) in DateRangePicker and TimeRangePicker, according to the [value contract](value-contract.md#validity-of-the-visible-text) |
| DatePicker | `dateChange.tick-tock.date-picker` | `date` |
| DateRangePicker | `startDateChange.tick-tock.date-range-picker`, `endDateChange.tick-tock.date-range-picker` | `date` |
| TimePicker | `timeChange.tick-tock.time-picker` | `date` (time on the local day 1970-01-01), `value`, `technicalValue`, `plain` |
| TimeRangePicker | `startTimeChange.tick-tock.time-range-picker`, `endTimeChange.tick-tock.time-range-picker` | Like `timeChange` for the changed endpoint, plus `overnight` |
| Calendar | `startDateChange.tick-tock.calendar`, `endDateChange.tick-tock.calendar`, `cellHover.tick-tock.calendar`, `calendarDateChange.tick-tock.calendar` | `date` (`PlainDate`, the first day of the period; #29); `calendarDateChange` also includes `view` |
| Calendar | `selectEndChange.tick-tock.calendar` | `value` |
| Calendar | `calendarViewChange.tick-tock.calendar` | `view`, `source` |
| Calendar | `calendarMouseleave.tick-tock.calendar` | None |

DatePicker translates the events inherited from DateRangePicker into its own namespace:
because of this implementation, the parent's events are also observed on the host.
`validityChange` is sent directly in the namespace of the concrete class, without the parent's.
TimeRangePicker (#16) contains two `inline` TimePickers in the "From" and "To" groups
(`role="group"` with a label); their `timeChange` events stay internal and do not bubble beyond
their own group. The options are `format`, `startTime`, `endTime` (`H:i:s` or `PlainTime`),
`startName`, `endName`, `startInputId`, `endInputId`, the `hours`, `minutes` and `seconds` filters,
`allowOvernight`, `maxRange` (#21), `variant` (`roll` or `select`), `placeholder`, `labels`, `container` and the
`aria*` labels; it attaches to existing inputs like the other pickers (#11).

The pickers listen to the Calendar namespace and to any embedded TimePickers;
the focus and interaction utilities also use `tick-tock.*` namespaces.

When listeners are removed internally, namespaces are compared token by token,
split on dots. Removing `.tick-tock.date-picker` preserves `.tick-tock.date-picker-extra`
and `.application`. The same callback can have independent registrations in several
namespaces; a `one()` listener removes only its own registration. For
delegated listeners and mapped mouse events, also keep the distinction between the
requested type and the actual DOM type. The registry uses a WeakMap; each view keeps
ownership of its own registrations, including `resize` on window, `submit`
on forms and the controls' listeners. Update/dispose remove only these resources.


Events notify changes; an input explicitly cleared is `null`
and an invalid input preserves the last valid model. Confirmation and cancellation do not
defer change events: restoring notifies the changed values before
`cancel`. Order, payload, cancelability and update merging are defined in the
[lifecycle contract](lifecycle-contract.md). Native
`change` events also propagate from the fields to the forms, as described in the interaction
contract.

## Optional jQuery and theme

The components are native and contain no jQuery code. The plugins in the table
exist only when the `@shellrent/tick-tock-picker/jquery` adapter is loaded; it
registers itself on `window.jQuery` (or through `registerJQueryPlugins($)`). Without
the adapter, the presence of `window.jQuery` changes nothing: no plugins and no jQuery events.
`Constructor` exposes the class; `noConflict()` restores the previous plugin and
returns the interface. Setting `data-tick-tock-no-jquery` on body disables
registration and the event bridge. Methods, reasons and chaining are described in the
[distribution contract](distribution-contract.md); the regressions use real jQuery.

CSS classes and custom properties use `tick-tock-*` and `--tick-tock-*` respectively,
including states such as `tick-tock-show` and `tick-tock-selected`. The `NAME` values,
the toggle attributes and the event namespaces remain those of the first table.
No alias classes or variables are provided. The theme is standalone,
including the Bootstrap variant; entry points and customization rules are in the
[theme contract](style-contract.md). Attributions stay separate from runtime names.

## Contract verification and task boundaries

| Area | Reference regressions | Limits of the verification |
| --- | --- | --- |
| HTML initialization, instances and picker events | [identity.spec.js](../tests/browser/identity.spec.js) | Covers the declared paths, not every combination of options |
| Configuration precedence and rejection, class conflicts, attribute restoration | [component-contract.spec.js](../tests/browser/component-contract.spec.js) | Update/reset and resources are verified separately in the lifecycle suite |
| Month/quarter/year attributes and second panel | [component-contract.spec.js](../tests/browser/component-contract.spec.js) | Parsing and constraints are verified separately in the value suite |
| Embedded time pickers with one/two calendars and narrow viewport; seconds and AM/PM | [component-contract.spec.js](../tests/browser/component-contract.spec.js) | Does not certify all mobile interaction; external containers in the lifecycle suite |
| Confirmation, cancellation, reset, update and resource release | [lifecycle.spec.js](../tests/browser/lifecycle.spec.js) | Native forms and accessibility are verified by the dedicated suites |
| Keyboard, accessible names, localization and axe | [accessibility.spec.js](../tests/browser/accessibility.spec.js) | Does not replace manual testing with assistive technologies |
| Submit, reset, FormData and disabled fields | [forms.spec.js](../tests/browser/forms.spec.js) | Follows the boundaries of native events, described in the interaction contract |
| `getValidity()` and `validityChange` | [validity.spec.js](../tests/browser/validity.spec.js), [validity.test.js](../tests/unit/validity.test.js) | Follows the text of the fields: the `invalid` option and `resetBlocked` are not validity |
| Resize, simulated touch and local RTL | [responsive.spec.js](../tests/browser/responsive.spec.js) | Does not replace physical devices and virtual keyboards |
| Namespace isolation and shared/one-off callbacks | [event-handler.test.js](../tests/unit/event-handler.test.js) | Does not replace the DOM tests of the pickers |
| ESM, UMD and UMD with Popper, all also minified | [distribution.spec.js](../tests/browser/distribution.spec.js) | Verifies Data API, complete exports, events, instances and registry removal |
| `init(root)`, `DOMContentLoaded` before a slow image (ESM and UMD), opt-out on `<html>`/`<body>`, collected errors, document listeners only from the first instance | [data-api.spec.js](../tests/browser/data-api.spec.js) | Does not observe the DOM: content added later requires `init` |
| Real jQuery adapter and package consumption | [jquery.spec.js](../tests/browser/jquery.spec.js), [package tests](../tests/package/check.mjs), [integrations](../tests/integrations/browser.spec.js) | Frameworks, types and server imports follow the distribution contract |
| Demo: one form per requirements scenario with `FormData` equal to the fields, language/theme/colors, opening and closing | [smoke.spec.js](../tests/browser/smoke.spec.js) | Theme invariants are verified in the dedicated suite |
| Usage guide examples run in the browser; option tables compared with `DefaultType` and `Default` | [usage-docs.spec.js](../tests/browser/usage-docs.spec.js), [usage-docs.test.js](../tests/unit/usage-docs.test.js) | They verify that the examples work, not that the text is complete |
| Standalone theme, CSS namespace, tokens and coexistence with the host | [styles.spec.js](../tests/browser/styles.spec.js) | Does not certify every customization or full accessibility |

Before changing a name, follow the whole path: the produced constant or attribute,
the selector or listener that consumes it, the key used by `getInstance`, the removal in
`dispose` and the distributed artifact. For DatePicker also verify the path
inherited from DateRangePicker; for embedded time pickers verify both the child
picker and the date field updated by the parent. Test outcomes and the current number
of tests belong to the project context; avoid duplicating counts here.

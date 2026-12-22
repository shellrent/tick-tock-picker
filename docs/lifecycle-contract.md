# Sessions, updates and resources contract

> **Decisions in force:** this contract describes the current behavior. Where it contradicts the [decisions in force after task 7](ai-project-context.md#decisions-in-force-after-task-7), those decisions prevail. Existing inputs (#11) follow the section on host restoration.

This document defines sessions, updates and resources. It applies
to the three pickers; Calendar is an internal component with `update`, `refresh` and `dispose`.
Identity and names are in the [component contract](component-contract.md), parsing
and constraints in the [value contract](value-contract.md). Work status and limits
of the verification are in the [project context](ai-project-context.md).

## Agreed decisions

- Change events stay immediate during selection; typing
  keeps the debounce. OK is not the only moment the value is adopted.
- With a footer, Escape, an outside click and leaving with Tab cancel and restore the values
  from the opening. The popup is non-modal. Submitting the form instead confirms a valid selection.
- An update incompatible with the current selection is rejected, keeping the previous
  configuration, values, DOM and instance.
- `reset()` restores the configured values, as updated by an update that explicitly contains
  dates/times; it does not restore the user's last confirmation.
- An optional range is confirmed only when complete or completely empty.
  A single endpoint is allowed during interaction, not when OK is pressed.

## Selection, session and reset value

These are three distinct states:

1. The **current selection** is the last valid model adopted. Invalid text and
   valid text still in debounce do not implicitly replace it.
2. The **session snapshot** is a copy of the selection when the popup opens,
   after adopting any pending valid text. It also includes null
   endpoints and, for dates, the calendar position and the endpoint being selected.
3. The **reset value** comes from the initial options `date`/`startDate`, `endDate`
   or `time`. An update replaces it only for the values provided explicitly.

`clear()` and `reset()` change the selection, without closing the popup or rewriting
the session snapshot. A later cancellation can therefore restore
the value from before these operations. All snapshots and Date payloads
are copies; seconds and hidden precision follow the value contract.

TimeRangePicker always has the footer: Cancel, Escape and an outside click restore the state
from the opening, even when empty; OK adopts the pending text and closes only with a
complete or empty range (`incompleteTimeRange`); `show` and `hide` are cancelable as in the
other pickers. Tests in [time-range.spec.js](../tests/browser/time-range.spec.js), also
for repeated updates and `dispose()` with no leftover listeners, nodes or instances.

An `inline` TimePicker has no popup session: `show`, `hide`, `toggle`, `confirm`
and `cancel` return `false`; `clear`, `reset`, `update` and `dispose` remain active.
For DatePicker/DateRangePicker the footer is always present when the format contains the time (#15).

## Methods and closing

| Method/action | Behavior |
| --- | --- |
| `show()` | Dispatches the cancelable `show`; adopts the pending valid text, saves the snapshot and opens; dispatches `shown` |
| `hide(reason = 'api')` | Closes without confirmation or cancellation; adopts the pending valid text and keeps the changes |
| `confirm(reason = 'confirm')` / OK | Reads the fields immediately, without waiting for the debounce; closes only if the selection can be confirmed |
| `cancel(reason = 'cancel')` / Cancel | Discards the pending or invalid text and restores the snapshot; closes |
| Escape, outside click/focus, leaving with Tab, `toggle()` on an open popup | With a footer they cancel; without a footer they close keeping the changes |
| Complete selection from the calendar without a footer | Closes with `confirm`, reason `selection` |
| Form submit | Immediately adopts the valid text and confirms the popup; the native validation exceptions described in the interaction contract apply |
| Native form reset | Restores the configured value, or the `value` written by the server in the adopted inputs (#11), and closes; if incompatible it prevents the whole reset, if prevented by the application it does not change the selection |
| `clear()` / cleaner | Discards the debounce, clears to `null` and syncs the controls; does not close |
| `reset()` | Discards the debounce and restores the reset value, if still allowed by the current constraints; does not close |
| `dispose()` | Closes and releases the resources without confirmation, cancellation or closing events; can be called repeatedly |

Methods that perform an action return `true`; an action that does not apply
returns `false`. Repeated opening, closing an already closed popup, opening while
disabled and operations after `dispose` do not dispatch events again. `dispose()` does not
return a meaningful result. Invalid configurations still throw
`TypeError` or `RangeError`; a rendering error is propagated.

`show` and `hide` honor `preventDefault()`, also in the DatePicker/parent bridge.
A canceled `hide` leaves the popup open and does not dispatch `confirm`, `cancel` or `hidden`.
Valid typing already adopted stays adopted: value events are not
cancelable transactions. Recursive openings/closings and updates during these callbacks
return `false`. Destroying the instance from an event is allowed; the sequence
stops without continuing on destroyed resources.

OK keeps the popup open if a field is invalid, if a required value is missing
or if a range has only one endpoint. With `required: false`, both empty
can be confirmed. The model can still represent a partial selection;
confirmation and parsing validation are different checks. Opening with invalid
text keeps that text and the last valid model; Cancel also restores the fields.
Closing through `hide()` keeps the invalid text and the previous valid model.

## Events and order

Besides the change events, all pickers dispatch `confirm` and `cancel` in their
own namespace. The properties are exposed directly on the event:

| Component | `confirm` / `cancel` payload |
| --- | --- |
| DatePicker | `date`: copied Date, canonical period string or `null` |
| DateRangePicker | `startDate`, `endDate`: same types as the respective endpoint |
| TimePicker | `date`, `value`, `technicalValue`, `plain`: as in `timeChange` |
| TimeRangePicker | `start`, `end` (each with `date`, `value`, `technicalValue`, `plain`) and `overnight` |

All opening/closing events, `confirm` and `cancel` include `reason`:
`api`, `confirm`, `cancel`, `escape`, `outside`, `tab`, `submit`, `reset`, `toggle` or `selection` according to
the previous table. An explicit reason passed to the methods is preserved.
`shown`, `hidden`, `confirm` and `cancel` are notifications; `preventDefault()` on
them does not cancel the completed operation.

- Opening: `show`, any changes from adopted text, `shown`.
- Confirmation: any changes from adopted text, `hide`, `confirm`, `hidden`.
- Cancellation: `hide`, events for the values actually restored, `cancel`, `hidden`.
- Neutral closing: any adopted changes, `hide`, `hidden`.

Value events are dispatched only for actual changes; repeating
clear/reset on the same value does not duplicate them. When a range is restored
both endpoints are adopted before the first event; listeners already see
the final pair. In single mode a hidden end endpoint is neither kept nor
notified, even when a range preset is used. DatePicker keeps
the DateRangePicker event bridge documented in the component contract.
Native `change` events propagate from the fields to the form. Submit, FormData, native
reset, novalidate and their boundaries are defined in the
[interaction contract](interaction-contract.md).

## Partial update and error rejection

`update(patch)` merges the current options with the patch at the level of the
top-level properties. It does not start over from the defaults: locale, limits and other omitted options stay
unchanged. Arrays and objects such as `ranges` and `labels` are replaced entirely, not merged
recursively. HTML attributes changed after construction do not replace
the options already acquired; pass the changes to `update`.

Omitted dates/times keep the current valid selection. An explicit value,
including `null`, prevails and updates the corresponding reset value. If both
`date` and `startDate` are provided, `date` takes precedence; with `range: false` the end
endpoint is always null. Text still in debounce or invalid is discarded only
when the update succeeds, recreating the fields from the valid selection.

The update validates the complete configuration and prepares the new view before
removing the current one. Type errors, incompatible constraints, rendering callbacks
that throw an exception and a failed positioning setup do not replace
the valid view. The resources and children created for the failed attempt are released.
Parsing/rendering/formatting callbacks and predicates must be deterministic,
without modifying the instance during preparation: external effects of the callback
cannot be undone by the library.

On success, fields, roll/select options, locale, native
validity, attributes, calendars and embedded time pickers are updated together. Focus is restored to the
equivalent control when still present, according to the interaction contract. The popup stays open when
the new configuration allows it, without dispatching opening or closing again. Switching
to inline or disabling the picker closes it and ends the session without confirmation/cancellation
notifications. The rebuild replaces the generated controls: listen to
the public events on the host, without keeping references to the old inputs.

An options-only update keeps the opening snapshot when it is still allowed
by the new constraints, normalizing it according to the mode. If that snapshot becomes
incompatible, or explicit dates/times are provided, the new current value
becomes the snapshot of the open session. Cancel therefore cannot restore a
value forbidden by the new options. This does not rewrite the reset value for
omitted options: if `reset()` later becomes incompatible with the constraints, it throws
`RangeError` without modifying the selection, the view or pending timers.

Calendar follows the partial merge and keeps the current selection, position and view;
`refresh()` redraws this state. Changing `selectionType` chooses the view
of the new mode. Events listened to on the host stay registered.

## Ownership and release of resources

| Module | Responsibility |
| --- | --- |
| [base-component.js](../js/src/base-component.js) | Separate view preparation, replacement, registry and destruction |
| [picker-component.js](../js/src/picker-component.js) | Popup sessions, cancelable events, confirmation and cancellation |
| [resource-scope.js](../js/src/util/resource-scope.js) | Exact listeners and timers owned by a single view |
| [form-controller.js](../js/src/util/form-controller.js) | Native association, submit, FormData and reset |
| [focus-state.js](../js/src/util/focus-state.js) | Capturing and restoring focus during rebuilds |
| [clicked-node.js](../js/src/util/clicked-node.js) | The clicked element kept in the document until its click has finished (GH-16) |
| [host.js](../js/src/util/host.js) | Host classes and attributes modified by the component |
| [event-handler.js](../js/src/dom/event-handler.js) | WeakMap registry of listeners, with namespace isolation |

Construction registers the instance only after the view has been prepared. A new
instance of the same class destroys the previous one only when the preparation
succeeded. A conflict between classes remains an error before the host is modified.

Each view owns its own listeners, including the native ones on fields, forms and window,
the debounces, reset timers, Popper, the focus return handler, the generated nodes and the child components. Update and
dispose release the previous resources; old controls kept by the caller
do not keep modifying the instance. An application listener is not removed
because it shares the type, namespace or callback with an internal listener. The global
Data API listeners stay registered to handle later instances.

The application nodes already present in the host are preserved, with their listeners.
Adopted inputs (#11) stay the same nodes for the whole life of the instance: each
render builds the view with a placeholder input and only after success replaces it
with the adopted one, which receives the attributes managed by the picker. A failed update does not
touch it. `dispose()` puts it back in place with the original attributes and the current
text (`value` property); a picker created on an `<input>` also removes its own
container.
Classes and attributes modified by the library return to their original values on
destruction, including validity classes, `tick-tock-show`, `aria-expanded` and `data-tick-tock-toggle`.
Unrelated application classes added after construction stay in place;
the classes/attributes owned by the picker stay under its control until dispose.
Menus in an external container are removed and leave no active focus listeners.
Whoever removes a host from the application must call `dispose()`; the library does not
observe removal from the DOM automatically.

## Regressions and follow-up work

The DOM tests are in [lifecycle.spec.js](../tests/browser/lifecycle.spec.js), with
checks on event sequence/payload, null values, precision, periods, reset,
failed updates, partially built children, global resources, external containers and
destruction inside callbacks. [resource-scope.test.js](../tests/unit/resource-scope.test.js)
verifies ownership of native and namespaced listeners, callback isolation and
timer cancellation, including immediate ones.
The earlier identity, value and distribution suites are still required.

The [interaction contract](interaction-contract.md) and its suites verify
native forms, keyboard, focus and adaptation on resize. Resize modifies only
Calendar without replacing the picker's fields and without rewriting the snapshot;
a regular successful `update` instead still rebuilds all the controls.
Types and adapters follow these methods, results and payloads; real jQuery and the
client/server boundary are verified according to the
[distribution contract](distribution-contract.md).

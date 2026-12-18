---
title: Demos
outline: [2, 2]
---

<script setup>
import { nextTick, onBeforeUnmount, onMounted } from 'vue'
import { Calendar, DatePicker, DateRangePicker, TimePicker, TimeRangePicker, init } from '../js/index.esm.js'

// The fields are rendered on the client only (<ClientOnly>). The ones written in HTML
// are initialized from their data-tick-tock attributes with init(), as content added
// after the page load; the others are created from JavaScript. Every demo is a form:
// its output shows what the form submits. Leaving the page disposes every instance.
const COMPONENTS = [Calendar, DatePicker, DateRangePicker, TimePicker, TimeRangePicker]
const root = () => document.querySelector('.demos')
const cleanups = []

const listen = (target, type, handler) => {
  target.addEventListener(type, handler)
  cleanups.push(() => target.removeEventListener(type, handler))
}

const showSubmitted = form => {
  const output = form.querySelector('output')
  const entries = [...new FormData(form)]
  output.value = entries.length ? entries.map(([name, value]) => `${name}=${value}`).join('\n') : '(nothing)'
}

onMounted(async () => {
  await nextTick()
  init(root())

  new DatePicker('#demo-appointment', {
    locale: 'en-US', format: 'm/d/Y h:i A', date: '2026-12-18 09:30:00', minutes: [0, 15, 30, 45],
    inputId: 'demo-appointment-input', name: 'appointment', minDate: '2026-12-01 08:00:00'
  })

  new DateRangePicker('#demo-stay', {
    locale: 'en-US', startName: 'check_in', endName: 'check_out', maxRange: 14,
    ranges: {
      Today: today => [today, today],
      'Next 7 days': today => [today, today.add({ days: 6 })],
      'This month': today => [today.startOf('month'), today.endOf('month')]
    }
  })

  new DatePicker('#demo-week', { locale: 'en-US', selectionType: 'week', showWeekNumber: true, name: 'week', date: '2026-W51' })

  new DateRangePicker('#demo-quarters', {
    locale: 'en-US', selectionType: 'quarter', startDate: '2026-Q1', endDate: '2026-Q2',
    startName: 'from_quarter', endName: 'to_quarter'
  })

  new TimePicker('#demo-alarm', { locale: 'en-US', format: 'h:i A', time: '07:15:00', type: 'inline', variant: 'select', name: 'alarm' })

  new TimeRangePicker('#demo-hours', {
    locale: 'en-US', format: 'H:i', startTime: '09:00:00', endTime: '13:00:00', minutes: [0, 30],
    maxRange: '08:00:00', startName: 'opens', endName: 'closes'
  })

  const calendar = document.getElementById('demo-calendar')
  new Calendar(calendar, { locale: 'en-US', calendarDate: '2026-12-01', showWeekNumber: true })
  listen(calendar, Calendar.eventName('startDateChange'), event => {
    document.querySelector('output[for="demo-calendar"]').value = event.date ? `startDateChange: ${event.date}` : ''
  })

  for (const form of root().querySelectorAll('form.demo')) {
    if (!form.querySelector('[name]')) continue
    listen(form, 'submit', event => {
      event.preventDefault()
      showSubmitted(form)
    })
    listen(form, 'change', () => showSubmitted(form))
    listen(form, 'reset', () => setTimeout(() => showSubmitted(form)))
    showSubmitted(form)
  }
})

onBeforeUnmount(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  for (const element of root()?.querySelectorAll('*') ?? []) {
    for (const Component of COMPONENTS) Component.getInstance(element)?.dispose()
  }
})
</script>

# Demos

Every field below is a real Tick Tock Picker instance, with the default theme in light
or dark mode as the site, and the `en-US` locale. Each demo is a form: the box under the
fields shows what the form submits, updated when a value changes or when you press
**Submit**. Try typing a value, the keyboard (arrow keys, Page Up/Down, Home/End, Enter,
Escape) and the form reset.

<ClientOnly>
<div class="demos">

## Date from HTML

An `<input>` written by the server, initialized from its attributes: its value is the
initial selection and the value restored by **Reset**, and typed text is accepted only
in the `m/d/Y` format.

<form class="demo vp-raw" aria-label="Date from HTML">
  <label for="demo-arrival">Arrival</label>
  <input type="text" id="demo-arrival" name="arrival" value="12/24/2026" required
    data-tick-tock-toggle="date-picker" data-tick-tock-locale="en-US" data-tick-tock-format="m/d/Y">
  <div class="demo-actions"><button type="submit">Submit</button><button type="reset">Reset</button></div>
  <output for="demo-arrival"></output>
</form>

```html
<label for="arrival">Arrival</label>
<input type="text" id="arrival" name="arrival" value="12/24/2026" required
  data-tick-tock-toggle="date-picker" data-tick-tock-locale="en-US" data-tick-tock-format="m/d/Y">
```

## Date and time

The time tokens of the format add the time columns and the 12-hour cycle; `minutes`
filters the minutes offered and `minDate` sets the first allowed moment.

<form class="demo vp-raw" aria-label="Date and time">
  <label for="demo-appointment-input">Appointment</label>
  <div id="demo-appointment"></div>
  <div class="demo-actions"><button type="submit">Submit</button><button type="reset">Reset</button></div>
  <output for="demo-appointment"></output>
</form>

```js
import { DatePicker } from '@shellrent/tick-tock-picker'

new DatePicker('#appointment', {
  locale: 'en-US', format: 'm/d/Y h:i A', date: '2026-12-18 09:30:00', minutes: [0, 15, 30, 45],
  inputId: 'appointment-input', name: 'appointment', minDate: '2026-12-01 08:00:00'
})
```

## Date range with presets

Two fields, two calendars side by side and presets computed from today. A range can last
at most 14 days.

<form class="demo vp-raw" aria-label="Date range with presets">
  <span class="demo-label">Stay</span>
  <div id="demo-stay"></div>
  <div class="demo-actions"><button type="submit">Submit</button><button type="reset">Reset</button></div>
  <output for="demo-stay"></output>
</form>

```js
import { DateRangePicker } from '@shellrent/tick-tock-picker'

new DateRangePicker('#stay', {
  locale: 'en-US', startName: 'check_in', endName: 'check_out', maxRange: 14,
  ranges: {
    Today: today => [today, today],
    'Next 7 days': today => [today, today.add({ days: 6 })],
    'This month': today => [today.startOf('month'), today.endOf('month')]
  }
})
```

## Periods

The same pickers select weeks, months, quarters or years with `selectionType`. Weeks are
ISO weeks, here with their numbers in the calendar.

<form class="demo vp-raw" aria-label="Periods">
  <span class="demo-label">Week</span>
  <div id="demo-week"></div>
  <span class="demo-label">Quarters</span>
  <div id="demo-quarters"></div>
  <div class="demo-actions"><button type="submit">Submit</button><button type="reset">Reset</button></div>
  <output for="demo-week"></output>
</form>

```js
import { DatePicker, DateRangePicker } from '@shellrent/tick-tock-picker'

new DatePicker('#week', { locale: 'en-US', selectionType: 'week', showWeekNumber: true, name: 'week', date: '2026-W51' })
new DateRangePicker('#quarters', {
  locale: 'en-US', selectionType: 'quarter', startDate: '2026-Q1', endDate: '2026-Q2',
  startName: 'from_quarter', endName: 'to_quarter'
})
```

## Times

A time picker from HTML with quarter hours, and an inline one with native selects.

<form class="demo vp-raw" aria-label="Times">
  <label for="demo-time">Meeting</label>
  <input type="text" id="demo-time" name="meeting" value="09:30"
    data-tick-tock-toggle="time-picker" data-tick-tock-format="H:i" data-tick-tock-minutes="[0, 15, 30, 45]">
  <span class="demo-label">Alarm</span>
  <div id="demo-alarm"></div>
  <div class="demo-actions"><button type="submit">Submit</button><button type="reset">Reset</button></div>
  <output for="demo-time"></output>
</form>

```html
<input type="text" id="meeting" name="meeting" value="09:30"
  data-tick-tock-toggle="time-picker" data-tick-tock-format="H:i" data-tick-tock-minutes="[0, 15, 30, 45]">
```

```js
import { TimePicker } from '@shellrent/tick-tock-picker'

new TimePicker('#alarm', { locale: 'en-US', format: 'h:i A', time: '07:15:00', type: 'inline', variant: 'select', name: 'alarm' })
```

## Time ranges

"From/to" times in one field. The first range is written in HTML and crosses midnight
with `allowOvernight`; the second lasts at most eight hours.

<form class="demo vp-raw" aria-label="Time ranges">
  <div data-tick-tock-toggle="time-range-picker" data-tick-tock-format="H:i" data-tick-tock-allow-overnight="true">
    <label for="demo-shift-from">Night shift</label>
    <input type="text" id="demo-shift-from" name="shift_from" value="22:00">
    <label for="demo-shift-to" class="visually-hidden">Night shift end</label>
    <input type="text" id="demo-shift-to" name="shift_to" value="06:00">
  </div>
  <span class="demo-label">Opening hours</span>
  <div id="demo-hours"></div>
  <div class="demo-actions"><button type="submit">Submit</button><button type="reset">Reset</button></div>
  <output for="demo-hours"></output>
</form>

```html
<div data-tick-tock-toggle="time-range-picker" data-tick-tock-format="H:i" data-tick-tock-allow-overnight="true">
  <label for="shift-from">Night shift</label>
  <input type="text" id="shift-from" name="shift_from" value="22:00">
  <label for="shift-to" class="visually-hidden">Night shift end</label>
  <input type="text" id="shift-to" name="shift_to" value="06:00">
</div>
```

```js
import { TimeRangePicker } from '@shellrent/tick-tock-picker'

new TimeRangePicker('#hours', {
  locale: 'en-US', format: 'H:i', startTime: '09:00:00', endTime: '13:00:00', minutes: [0, 30],
  maxRange: '08:00:00', startName: 'opens', endName: 'closes'
})
```

## Calendar

A calendar without field or popup: the application listens to its events.

<div class="demo vp-raw">
  <div id="demo-calendar"></div>
  <output for="demo-calendar"></output>
</div>

```js
import { Calendar } from '@shellrent/tick-tock-picker'

const element = document.getElementById('calendar')
new Calendar(element, { locale: 'en-US', calendarDate: '2026-12-01', showWeekNumber: true })
element.addEventListener(Calendar.eventName('startDateChange'), event => {
  console.log(event.date) // a PlainDate, or null
})
```

</div>
</ClientOnly>

The [usage guide](/docs/usage) describes every option, method and event.

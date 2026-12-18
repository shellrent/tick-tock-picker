import $ from 'jquery'
import { registerJQueryPlugins } from '@shellrent/tick-tock-picker/jquery'
import { DatePicker } from '@shellrent/tick-tock-picker'
registerJQueryPlugins($)
$('#date').tickTockDatePicker({ date: '2026-10-01' }).tickTockDatePicker('confirm', 'submit')
$('#time').tickTockTimePicker('update', { time: null, format: 'H:i' })
$('#range').tickTockTimeRangePicker({ format: 'H:i', allowOvernight: true }).tickTockTimeRangePicker('confirm', 'api')
const constructor: typeof DatePicker = $.fn.tickTockDatePicker.Constructor
const plugin = $.fn.tickTockDatePicker.noConflict()
plugin.call($('#date'), 'hide', 'custom')
$('#date').on(DatePicker.eventName('confirm'), event => {
  const date: Date | string | null = event.date
  const reason: string = event.reason
  // @ts-expect-error The TimePicker display string is `value` since #14.
  event.localeTimeString
  void [date, reason]
})
// @ts-expect-error Only public instance methods are allowed.
$('#date').tickTockDatePicker('_finishSession')
// @ts-expect-error A DOM element is not a close reason.
$('#date').tickTockDatePicker('hide', document.body)
// @ts-expect-error Unknown update options.
$('#time').tickTockTimePicker('update', { date: null })
void constructor

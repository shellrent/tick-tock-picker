import $ from 'jquery'
import { DatePicker } from '@shellrent/tick-tock-picker'
import { registerJQueryPlugins } from '@shellrent/tick-tock-picker/jquery'
import '@shellrent/tick-tock-picker/css'

registerJQueryPlugins($)
const host = $('#date').tickTockDatePicker({ locale: 'it-IT', inputId: 'arrival', name: 'arrival', footer: true, date: '2026-10-01' })
host.on(DatePicker.eventName('confirm'), event => {
  $('#value').text(event.date instanceof Date ? event.date.toLocaleDateString('it-IT') : event.date ?? '')
})
$('#booking').on('submit', event => event.preventDefault())
// A statement that starts with `import.meta` is a syntax error for CodeQL.
const hot = import.meta.hot
if (hot) hot.dispose(() => {
  host.off(DatePicker.EVENT_KEY)
  host.tickTockDatePicker('dispose')
})

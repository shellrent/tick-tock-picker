import { DatePicker } from '@shellrent/tick-tock-picker'
import '@shellrent/tick-tock-picker/css'

const host = document.querySelector('#date')
const picker = new DatePicker(host, { locale: 'it-IT', inputId: 'arrival', name: 'arrival', footer: true, date: '2026-10-01' })
host.addEventListener(DatePicker.eventName('confirm'), event => {
  document.querySelector('#value').textContent = event.date instanceof Date ? event.date.toLocaleDateString('it-IT') : event.date ?? ''
})
document.querySelector('#booking').addEventListener('submit', event => event.preventDefault())
if (import.meta.hot) import.meta.hot.dispose(() => picker.dispose())

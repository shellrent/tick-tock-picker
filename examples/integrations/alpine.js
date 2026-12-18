import Alpine from 'alpinejs'
import { DatePicker } from '@shellrent/tick-tock-picker'
import '@shellrent/tick-tock-picker/css'

Alpine.data('bookingDate', () => {
  // Keep the imperative instance outside Alpine's reactive proxy.
  let picker
  let host
  let onConfirm
  return {
    value: '',
    init() {
      host = this.$el.querySelector('#date')
      picker = new DatePicker(host, { locale: 'it-IT', inputId: 'arrival', name: 'arrival', footer: true, date: '2026-10-01' })
      onConfirm = event => { this.value = event.date instanceof Date ? event.date.toLocaleDateString('it-IT') : event.date ?? '' }
      host.addEventListener(DatePicker.eventName('confirm'), onConfirm)
    },
    destroy() {
      host.removeEventListener(DatePicker.eventName('confirm'), onConfirm)
      picker.dispose()
    }
  }
})
Alpine.start()

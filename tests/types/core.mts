import {
  Calendar, DatePicker, DateRangePicker, TimePicker, TimeRangePicker, PlainDate, PlainDateTime, PlainTime, format, init, parse,
  type DateValue, type DatePickerOptions, type RangeValidity, type ValidityReason
} from '@shellrent/tick-tock-picker'
import '@shellrent/tick-tock-picker/css'
import '@shellrent/tick-tock-picker/css/rtl'
import '@shellrent/tick-tock-picker/css/bootstrap'
import '@shellrent/tick-tock-picker/css/bootstrap/rtl'
import '@shellrent/tick-tock-picker/dist/css/themes/bootstrap/tick-tock-picker.min.css'

const host = document.createElement('div')
const options: DatePickerOptions = {
  locale: 'it-IT', date: '2026-10', selectionType: 'month', labels: { confirm: 'Scegli' },
  renderDayCell: (date, meta) => meta.isSelected ? `<b>${date.getDate()}</b>` : String(date.getDate()),
  disabledDates: [new Date(2026, 1, 1), ['2026-10-01', '2026-10-02'], date => date.dayOfWeek === 7]
}
const picker = new DatePicker(host, options)
new DatePicker(host, { format: 'd M Y', locale: 'it-IT' })
// @ts-expect-error Custom format callbacks were replaced by the format option (#10).
new DatePicker(host, { inputDateFormat: (date: Date) => date.toISOString() })
const changed: boolean = picker.update({ date: null })
const instance: DatePicker | null = DatePicker.getInstance(host)
const opened: boolean = picker.show()
picker.hide('custom-reason')
picker.confirm('integration')
picker.cancel()
picker.dispose()
host.addEventListener(DatePicker.eventName('dateChange'), event => {
  const date: DateValue = event.date
  if (date instanceof Date) date.getTime()
  const shown: string = event.value
  const technical: string | null = event.technicalValue
  const year: number | undefined = event.plain?.year
  void [shown, technical, year]
  // @ts-expect-error Payload is exposed as properties, not CustomEvent.detail.
  event.detail.date
})
host.addEventListener(DateRangePicker.eventName('confirm'), event => {
  const start: DateValue = event.startDate
  const reason: string = event.reason
  const endTechnical: string | null = event.end.technicalValue
  void [start, reason, endTechnical]
})
host.addEventListener(TimePicker.eventName('timeChange'), event => {
  const date: Date | null = event.date
  const text: string = event.value
  const technical: string | null = event.technicalValue
  const minute: number | undefined = event.plain?.minute
  void [date, text, technical, minute]
})
new DateRangePicker('#range', { ranges: { Week: ['2026-10-01 09:00:00', '2026-10-07 18:00:00'] }, format: 'datetime', defaultTime: '09:00:00' })
new DateRangePicker('#range', { format: 'd/m/Y H.i' })
// Presets computed from today, maxRange and disabled days inside the range (#21).
new DateRangePicker('#range', {
  maxRange: 7, allowDisabledInRange: true, labels: { rangeTooLong: 'Al massimo {max}.', rangeReversed: 'Date invertite.', timeRangeReversed: 'Orari invertiti.', invalidDate: 'Formato atteso: {format}.', unavailableDate: 'Non disponibile.' },
  ranges: {
    'Ultimi 7 giorni': today => [today.add({ days: -6 }), today],
    'Mese scorso': today => [today.add({ months: -1 })?.startOf('month') ?? null, today.add({ months: -1 })?.endOf('month') ?? null],
    Ottobre: ['2026-10-01', '2026-10-31']
  }
})
// @ts-expect-error maxRange of the date pickers counts periods, it is not a duration.
new DateRangePicker('#range', { maxRange: '08:00:00' })
new TimeRangePicker(host, { maxRange: '08:00:00', allowOvernight: true })
// @ts-expect-error The timepicker option was removed: time tokens in the format turn the time on (#15).
new DateRangePicker('#range', { timepicker: true })
new TimePicker(host, { time: '09:30:00', type: 'inline', variant: 'select', minutes: [0, 30], format: 'H:i' })
// @ts-expect-error Numeric timestamps are not configuration values (#9).
new DatePicker(host, { date: 0 })
const range = new TimeRangePicker(host, { format: 'H:i', startTime: '22:00:00', endTime: '06:00:00', allowOvernight: true, placeholder: ['Dalle', null] })
host.addEventListener(TimeRangePicker.eventName('endTimeChange'), event => {
  const overnight: boolean = event.overnight
  const technical: string | null = event.technicalValue
  void [overnight, technical]
})
host.addEventListener(TimeRangePicker.eventName('confirm'), event => {
  const start: string | null = event.start.technicalValue
  void [start, event.end.plain?.hour, event.overnight, event.reason]
})
range.update({ endTime: null })
// Validity of the typed text (GH-15).
const validity: RangeValidity | null = range.getValidity()
const endReason: ValidityReason | null | undefined = validity?.end.reason
const pendingText: boolean | undefined = picker.getValidity()?.pending
// @ts-expect-error A single picker has no endpoints.
picker.getValidity()?.start
host.addEventListener(DateRangePicker.eventName('validityChange'), event => {
  const reversed: boolean = !event.valid && event.reason === 'reversed'
  const message: string = event.end.message || event.message
  void [reversed, message]
})
host.addEventListener(TimePicker.eventName('validityChange'), event => {
  const reason: ValidityReason | null = event.reason
  // @ts-expect-error The event is sent when the text is adopted: only the method has pending.
  void [reason, event.pending]
})
void [endReason, pendingText]
// @ts-expect-error A time range has no date options.
new TimeRangePicker(host, { startDate: '2026-10-23' })
// @ts-expect-error Numeric timestamps are not TimePicker values.
new TimePicker(host, { time: 0 })
// @ts-expect-error minutes and seconds are filters; the format decides the columns (#14).
new TimePicker(host, { seconds: false })
// @ts-expect-error Unknown dictionary keys are rejected.
picker.update({ labels: { unknownLabel: 'No' } })
// @ts-expect-error Unsupported selection mode.
picker.update({ selectionType: 'decade' })
// @ts-expect-error Private state is not public API.
picker._startDate
void [changed, instance, opened]

// Public API (#24): init, Calendar, format/parse and the plain values.
init()
init(host)
init(document.createDocumentFragment())
// @ts-expect-error init() accepts a document, an element or a fragment, not a selector.
init('#form')
const calendar = new Calendar(host, { selectionType: 'week', locale: 'it-IT', startDate: new PlainDate(2026, 10, 23) })
const refreshed: boolean = calendar.update({ calendars: 2 }) && calendar.refresh()
host.addEventListener(Calendar.eventName('startDateChange'), event => {
  const day: number | undefined = event.date?.day
  void day
})
host.addEventListener(Calendar.eventName('calendarViewChange'), event => {
  const view: 'days' | 'months' | 'quarters' | 'years' = event.view
  void [view, event.source]
})
// @ts-expect-error A standalone Calendar has no field options.
new Calendar(host, { placeholder: 'Data' })
const text: string = format(new PlainDate(2026, 10, 23), 'd/m/Y')
const withTime: string = format(new Date(), 'd M Y H:i', 'it-IT') + format(PlainTime.from('09:30:00'), 'h:i A')
const parsed: PlainDate | PlainDateTime | PlainTime | null = parse('23/10/2026', 'd/m/Y', 'it-IT')
const day: PlainDate | null = PlainDate.tryFrom('2026-10-23')
const moment: PlainDateTime = PlainDateTime.combine(PlainDate.from({ year: 2026, month: 10, day: 23 }), new PlainTime(9, 30))
const ordered: number = PlainDate.compare('2026-10-23', new Date()) + PlainTime.compare('09:00:00', { hour: 10 })
// @ts-expect-error format() needs a pattern.
format(new PlainDate(2026, 10, 23))
// @ts-expect-error Plain values are immutable.
day!.year = 2027
void [calendar, refreshed, text, withTime, parsed, moment.toJSON(), ordered]

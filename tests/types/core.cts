import picker = require('@shellrent/tick-tock-picker')
const instance = new picker.DatePicker('#date', { date: '2026-10-01' })
const result: boolean = instance.clear()
// @ts-expect-error DatePicker options do not include TimePicker-only settings.
instance.update({ variant: 'roll' })
const parsed = picker.parse('2026-10-23', 'Y-m-d')
picker.init()
new picker.Calendar('#calendar')
void [result, parsed instanceof picker.PlainDate, picker.format(new picker.PlainTime(9), 'H:i')]

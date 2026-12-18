import { startAutoInit } from './src/data-api.js'

export { default as Calendar } from './src/calendar.js'
export { default as DatePicker } from './src/date-picker.js'
export { default as DateRangePicker } from './src/date-range-picker.js'
export { default as TimePicker } from './src/time-picker.js'
export { default as TimeRangePicker } from './src/time-range-picker.js'
export { init } from './src/data-api.js'
export { format, parse } from './src/util/format.js'
export { PlainDate, PlainDateTime, PlainTime } from './src/util/plain-date.js'

// After every component has been registered by the imports above (#24).
startAutoInit()

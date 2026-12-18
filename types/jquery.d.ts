/// <reference types="jquery" />
import type {
  DatePicker, DateRangePicker, TimePicker, TimeRangePicker, DatePickerOptions, DateRangePickerOptions, TimePickerOptions,
  TimeRangePickerOptions, PickerEventMap
} from './index.js'

export type JQueryPickerEvent<Name extends keyof PickerEventMap, Element = HTMLElement> =
  JQuery.TriggeredEvent<Element> & Omit<PickerEventMap[Name], keyof Event>

export interface JQueryPickerPlugin<Options, Constructor> {
  (this: JQuery, ...args:
    [options?: Options] |
    [method: 'hide' | 'confirm' | 'cancel', reason?: string] |
    [method: 'show' | 'toggle' | 'clear' | 'reset' | 'dispose'] |
    [method: 'update', options?: Options]
  ): JQuery
  Constructor: Constructor
  noConflict(): JQueryPickerPlugin<Options, Constructor>
}
export function registerJQueryPlugins(jQuery: JQueryStatic): void

declare global {
  interface JQuery<TElement = HTMLElement> {
    on<Name extends keyof PickerEventMap>(events: Name, handler: (this: TElement, event: JQueryPickerEvent<Name, TElement>) => unknown): this
    one<Name extends keyof PickerEventMap>(events: Name, handler: (this: TElement, event: JQueryPickerEvent<Name, TElement>) => unknown): this
    tickTockDatePicker: JQueryPickerPlugin<DatePickerOptions, typeof DatePicker>
    tickTockDateRangePicker: JQueryPickerPlugin<DateRangePickerOptions, typeof DateRangePicker>
    tickTockTimePicker: JQueryPickerPlugin<TimePickerOptions, typeof TimePicker>
    tickTockTimeRangePicker: JQueryPickerPlugin<TimeRangePickerOptions, typeof TimeRangePicker>
  }
}

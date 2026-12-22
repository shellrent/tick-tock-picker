interface PlainDateFields {
  readonly year: number
  readonly month: number
  readonly day: number
}
interface PlainTimeFields {
  readonly hour: number
  readonly minute?: number
  readonly second?: number
}
/** Accepted by PlainDate.from(): a plain value, its fields, "Y-m-d" or a Date (local getters). */
export type PlainDateLike = PlainDate | PlainDateTime | PlainDateFields | Date | string
/** Accepted by PlainTime.from(): a plain value, its fields, "H:i:s" or a Date (local getters). */
export type PlainTimeLike = PlainTime | PlainDateTime | PlainTimeFields | Date | string
/** Accepted by PlainDateTime.from(): a plain value, its fields, "Y-m-d H:i:s" or a Date. */
export type PlainDateTimeLike = PlainDateTime | PlainDate | (PlainDateFields & Partial<PlainTimeFields>) | Date | string
/**
 * Calendar day without a time zone (years 1–9999), immutable; toString() and toJSON()
 * give the technical format Y-m-d. Invalid values throw RangeError.
 */
export class PlainDate {
  constructor(year: number, month: number, day: number)
  static from(value: PlainDateLike): PlainDate
  /** Like from(), but null instead of RangeError. */
  static tryFrom(value: unknown): PlainDate | null
  /** Monday of an ISO week; null when the week does not exist in that ISO year. */
  static fromISOWeek(yearOfWeek: number, week: number): PlainDate | null
  /** -1, 0 or 1. */
  static compare(one: PlainDateLike, two: PlainDateLike): number
  readonly year: number
  readonly month: number
  readonly day: number
  /** 1–4. */
  readonly quarter: number
  /** ISO day of the week: 1 = Monday … 7 = Sunday. */
  readonly dayOfWeek: number
  readonly daysInMonth: number
  readonly inLeapYear: boolean
  /** ISO week (1–53) and the year it belongs to. */
  readonly weekOfYear: number
  readonly yearOfWeek: number
  equals(other: PlainDateLike): boolean
  /**
   * Calendar arithmetic (#21): years and months keep the day or use the last day of the
   * month; weeks and days move by days. null outside the years 1–9999.
   */
  add(duration: { years?: number; months?: number; weeks?: number; days?: number }): PlainDate | null
  /** First or last day of the period; weeks start on firstDayOfWeek (0 = Sunday … 6, default 1 = Monday). */
  startOf(unit: 'week' | 'month' | 'quarter' | 'year', firstDayOfWeek?: number): PlainDate
  endOf(unit: 'week' | 'month' | 'quarter' | 'year', firstDayOfWeek?: number): PlainDate
  /** A new local Date at the start of the day. */
  toDate(): Date
  toString(): string
  toJSON(): string
}
/** Wall-clock time without a time zone, immutable; toString() and toJSON() give H:i:s. */
export class PlainTime {
  constructor(hour?: number, minute?: number, second?: number)
  static from(value: PlainTimeLike): PlainTime
  static tryFrom(value: unknown): PlainTime | null
  static compare(one: PlainTimeLike, two: PlainTimeLike): number
  readonly hour: number
  readonly minute: number
  readonly second: number
  equals(other: PlainTimeLike): boolean
  with(fields: { hour?: number; minute?: number; second?: number }): PlainTime
  toString(): string
  toJSON(): string
}
/** Day and wall-clock time without a time zone, immutable; toString() and toJSON() give Y-m-d H:i:s. */
export class PlainDateTime {
  constructor(year: number, month: number, day: number, hour?: number, minute?: number, second?: number)
  static from(value: PlainDateTimeLike): PlainDateTime
  static tryFrom(value: unknown): PlainDateTime | null
  static combine(date: PlainDate, time: PlainTime): PlainDateTime
  static compare(one: PlainDateTimeLike, two: PlainDateTimeLike): number
  readonly year: number
  readonly month: number
  readonly day: number
  readonly hour: number
  readonly minute: number
  readonly second: number
  toPlainDate(): PlainDate
  toPlainTime(): PlainTime
  equals(other: PlainDateTimeLike): boolean
  withDate(date: PlainDateLike): PlainDateTime
  withTime(time: PlainTimeLike): PlainDateTime
  /** A new local Date; a time skipped by a DST change moves to the next valid instant. */
  toDate(): Date
  toString(): string
  toJSON(): string
}
/**
 * Configuration values: a Date, a plain value or a string in the technical format of the
 * selection type: Y-m-d, Y-m-d H:i:s (with time), Y-m, Y, 2026-W45 or 2026-Q4.
 */
export type DateInput = Date | PlainDate | PlainDateTime | string | null
/** Canonical period string, copied Date, or explicit empty selection. */
export type DateValue = Date | string | null
export type SelectionType = 'day' | 'week' | 'month' | 'quarter' | 'year'
export type TimeFilter = number[] | ((value: number) => boolean)
/** A disabled day, or a predicate that receives the PlainDate of each day (#12). */
export type DisabledDate = Exclude<DateInput, null> | ((date: PlainDate) => boolean)
export type DisabledDates = DisabledDate | (DisabledDate | [Exclude<DateInput, null>, Exclude<DateInput, null>])[] | null
export type PickerElement = HTMLElement | string | { readonly 0: HTMLElement; readonly jquery: string }
export type ButtonClasses = string | string[]
export interface Labels {
  date: string; startDate: string; endDate: string; time: string
  startTime: string; endTime: string; from: string; to: string
  openDate: string; openRange: string; openTime: string; openTimeRange: string
  clearDate: string; clearRange: string; clearTime: string; clearTimeRange: string
  calendar: string; week: string; chooseMonth: string; chooseYear: string
  previousMonth: string; nextMonth: string; previousYear: string; nextYear: string
  previousDecade: string; nextDecade: string
  hours: string; minutes: string; seconds: string; meridiem: string
  cancel: string; confirm: string; today: string
  /** Shown for a text that cannot be read: {format} is replaced by an example in the display format. */
  invalidDate: string; invalidTime: string
  /** Shown for a readable value outside the constraints (bounds, disabled dates, offered times). */
  unavailableDate: string; unavailableTime: string
  requiredDate: string; requiredTime: string
  incompleteRange: string; incompleteTimeRange: string
  /** Shown for a range longer than maxRange: {max} is replaced by the maximum length in words. */
  rangeTooLong: string
  /** Shown when only the order of the endpoints is wrong; the time label also for two times of the same day. */
  rangeReversed: string; timeRangeReversed: string
  resetBlocked: string; format: string; keyboardHelp: string
}
export interface CommonOptions {
  labels?: Partial<Labels>
  ariaLabel?: string | null
  ariaDialogLabel?: string | null
  ariaDescribedBy?: string | null
  inputId?: string | null
  cancelButton?: boolean | string
  cancelButtonClasses?: ButtonClasses
  confirmButton?: boolean | string
  confirmButtonClasses?: ButtonClasses
  cleaner?: boolean
  container?: boolean | string | HTMLElement
  disabled?: boolean
  footer?: boolean
  hours?: TimeFilter | null
  indicator?: boolean
  inputOnChangeDelay?: number
  inputReadOnly?: boolean
  invalid?: boolean
  locale?: string
  /** Offered minutes (a filter): the format decides whether the column is shown. */
  minutes?: TimeFilter | null
  name?: string | null
  /**
   * An empty field makes the form invalid. Default `false`; with inputs written in the page
   * the default is their `required` attribute. In a range both fields are required.
   */
  required?: boolean
  /** Offered seconds (a filter): the format decides whether the column is shown. */
  seconds?: TimeFilter | null
  size?: string | null
  valid?: boolean
}
export interface CellMeta {
  isDisabled: boolean
  isSelected: boolean
  isInRange: boolean
  isInCurrentMonth?: boolean
  isToday?: boolean
}
export type CellRenderer = (date: Date, meta: CellMeta) => string
/**
 * A preset range (#21): a pair in the technical format (with the time when the format has
 * one), or a function that receives today and returns the pair. With a time, a PlainDate
 * spans the whole day. A preset outside the constraints or longer than maxRange, or a
 * function that returns null for an endpoint, is disabled.
 */
export type PresetRange = [Exclude<DateInput, null>, Exclude<DateInput, null>] |
  ((today: PlainDate) => [DateInput, DateInput])
export interface DateRangePickerOptions extends CommonOptions {
  /**
   * false (default): the end cannot go beyond the first disabled day after the start.
   * true: only the endpoints must be selectable (#21).
   */
  allowDisabledInRange?: boolean
  allowList?: Record<string, (string | RegExp)[]>
  ariaStartLabel?: string | null
  ariaEndLabel?: string | null
  startInputId?: string | null
  endInputId?: string | null
  ariaNavNextMonthLabel?: string | null
  ariaNavNextYearLabel?: string | null
  ariaNavPrevMonthLabel?: string | null
  ariaNavPrevYearLabel?: string | null
  calendarDate?: DateInput
  calendars?: number
  date?: DateInput
  dayFormat?: 'numeric' | '2-digit'
  disabledDates?: DisabledDates
  endDate?: DateInput
  endName?: string | null
  /** 0 (Sunday) to 6 (Saturday), default 1. The week selection always shows Monday rows (ISO weeks). */
  firstDayOfWeek?: number
  /**
   * Display format of the field with PHP-style tokens (d j m n M F Y H G h g A a i s, a
   * backslash escapes a letter). Typed text is accepted only in this format. Time tokens
   * turn on the time selection and decide its columns and clock (#15). Without a format:
   * d/m/Y (it), m/d/Y (en-US), Y-m-d (other locales); "datetime" asks for the same date
   * with the time of the locale: H:i (it), h:i A (en-US), H:i:s (other locales). Periods
   * use a format of their own kind (m/Y, M Y, Y, o-\WW, \Qq Y…), by default the technical one.
   */
  format?: 'datetime' | (string & {}) | null
  /** Time given to a day chosen without a time, in the technical format H:i:s. */
  defaultTime?: string | PlainTime
  maxDate?: DateInput
  /**
   * Maximum length of a range in periods of selectionType (days, weeks, months, quarters
   * or years), both endpoints included; with a time only the days count (#21).
   */
  maxRange?: number | null
  minDate?: DateInput
  monthFormat?: 'numeric' | '2-digit' | 'long' | 'short' | 'narrow'
  placeholder?: string | string[] | null
  previewDateOnHover?: boolean
  range?: boolean
  ranges?: Record<string, PresetRange>
  rangesButtonsClasses?: ButtonClasses
  renderDayCell?: CellRenderer | null
  renderMonthCell?: CellRenderer | null
  renderQuarterCell?: CellRenderer | null
  renderYearCell?: CellRenderer | null
  sanitize?: boolean
  sanitizeFn?: ((html: string) => string) | null
  separator?: boolean
  startDate?: DateInput
  startName?: string | null
  /** Spelling retained for compatibility. */
  selectAdjacementDays?: boolean
  selectEndDate?: boolean
  selectionType?: SelectionType
  showAdjacementDays?: boolean
  showWeekNumber?: boolean
  todayButton?: boolean | string
  todayButtonClasses?: ButtonClasses
  weekdayFormat?: number | 'long' | 'short' | 'narrow'
  weekNumbersLabel?: string | null
  yearFormat?: 'numeric' | '2-digit'
}
/** DatePicker inherits the range configuration; range defaults to false. */
export type DatePickerOptions = DateRangePickerOptions
export interface TimePickerOptions extends CommonOptions {
  /**
   * Display format with PHP-style tokens (H G h g A a i s, a backslash escapes a letter):
   * it decides the visible columns and the 12- or 24-hour clock, and typed text is
   * accepted only in this format. Default from the locale: H:i (it), h:i A (en-US),
   * H:i:s (other locales).
   */
  format?: string | null
  ariaSelectHoursLabel?: string | null
  ariaSelectMeridiemLabel?: string | null
  ariaSelectMinutesLabel?: string | null
  ariaSelectSecondsLabel?: string | null
  placeholder?: string | null
  /** A Date, a PlainTime or the technical format H:i:s. */
  time?: Date | PlainTime | string | null
  type?: 'dropdown' | 'inline'
  variant?: 'roll' | 'select'
}

/** "From" and "to" times in one field (#16). */
export interface TimeRangePickerOptions {
  labels?: Partial<Labels>
  /** An end earlier than the start belongs to the next day; equal times are a null range. */
  allowOvernight?: boolean
  ariaDescribedBy?: string | null
  ariaDialogLabel?: string | null
  ariaEndLabel?: string | null
  ariaSelectHoursLabel?: string | null
  ariaSelectMeridiemLabel?: string | null
  ariaSelectMinutesLabel?: string | null
  ariaSelectSecondsLabel?: string | null
  ariaStartLabel?: string | null
  cancelButton?: boolean | string
  cancelButtonClasses?: ButtonClasses
  cleaner?: boolean
  confirmButton?: boolean | string
  confirmButtonClasses?: ButtonClasses
  container?: boolean | string | HTMLElement
  disabled?: boolean
  endInputId?: string | null
  endName?: string | null
  /** A Date, a PlainTime or the technical format H:i:s. */
  endTime?: Date | PlainTime | string | null
  /** Display format with PHP-style tokens, as for TimePicker. */
  format?: string | null
  hours?: TimeFilter | null
  indicator?: boolean
  inputOnChangeDelay?: number
  inputReadOnly?: boolean
  invalid?: boolean
  locale?: string
  /** Maximum duration from the start to the end in the technical format H:i:s (#21). */
  maxRange?: string | PlainTime | null
  minutes?: TimeFilter | null
  placeholder?: string | [string | null, string | null] | null
  /** Both fields are required. Default `false`, or the `required` attribute of the inputs in the page. */
  required?: boolean
  seconds?: TimeFilter | null
  size?: string | null
  startInputId?: string | null
  startName?: string | null
  /** A Date, a PlainTime or the technical format H:i:s. */
  startTime?: Date | PlainTime | string | null
  valid?: boolean
  variant?: 'roll' | 'select'
}

/** Why a text is not accepted (GH-15): a key that does not depend on the language. */
export type ValidityReason = 'unreadable' | 'unavailable' | 'tooLong' | 'reversed' | 'required' | 'incomplete'
export interface FieldValidity {
  readonly valid: boolean
  /** null when valid. */
  readonly reason: ValidityReason | null
  /** The localized message shown by the field, or an empty string. */
  readonly message: string
}
/** The validity of the visible text (GH-15); in a range, the first endpoint with an error. */
export interface Validity extends FieldValidity {
  /** True while an accepted text is not the value yet (inputOnChangeDelay). */
  readonly pending: boolean
}
export interface RangeValidity extends Validity {
  readonly start: FieldValidity
  readonly end: FieldValidity
}

declare class Picker<Options, PickerValidity extends Validity = Validity> {
  /** The validity of the visible text at this moment; null after dispose (GH-15). */
  getValidity(): PickerValidity | null
  show(): boolean
  hide(reason?: string): boolean
  toggle(): boolean
  confirm(reason?: string): boolean
  cancel(reason?: string): boolean
  clear(): boolean
  reset(): boolean
  update(options?: Options): boolean
  dispose(): void
}

export class DatePicker extends Picker<DatePickerOptions> {
  constructor(element: PickerElement, options?: DatePickerOptions)
  static readonly NAME: 'date-picker'
  static readonly DATA_KEY: 'tick-tock.date-picker'
  static readonly EVENT_KEY: '.tick-tock.date-picker'
  static readonly VERSION: string
  static readonly Default: Readonly<DatePickerOptions>
  static readonly DefaultType: Readonly<Record<keyof DatePickerOptions, string>>
  static getInstance(element: PickerElement): DatePicker | null
  static getOrCreateInstance(element: PickerElement, options?: DatePickerOptions): DatePicker
  static eventName<Name extends string>(name: Name): `${Name}.tick-tock.date-picker`
}

export class DateRangePicker extends Picker<DateRangePickerOptions, RangeValidity> {
  constructor(element: PickerElement, options?: DateRangePickerOptions)
  static readonly NAME: 'date-range-picker'
  static readonly DATA_KEY: 'tick-tock.date-range-picker'
  static readonly EVENT_KEY: '.tick-tock.date-range-picker'
  static readonly VERSION: string
  static readonly Default: Readonly<DateRangePickerOptions>
  static readonly DefaultType: Readonly<Record<keyof DateRangePickerOptions, string>>
  static getInstance(element: PickerElement): DateRangePicker | null
  static getOrCreateInstance(element: PickerElement, options?: DateRangePickerOptions): DateRangePicker
  static eventName<Name extends string>(name: Name): `${Name}.tick-tock.date-range-picker`
}

export class TimePicker extends Picker<TimePickerOptions> {
  constructor(element: PickerElement, options?: TimePickerOptions)
  static readonly NAME: 'time-picker'
  static readonly DATA_KEY: 'tick-tock.time-picker'
  static readonly EVENT_KEY: '.tick-tock.time-picker'
  static readonly VERSION: string
  static readonly Default: Readonly<TimePickerOptions>
  static readonly DefaultType: Readonly<Record<keyof TimePickerOptions, string>>
  static getInstance(element: PickerElement): TimePicker | null
  static getOrCreateInstance(element: PickerElement, options?: TimePickerOptions): TimePicker
  static eventName<Name extends string>(name: Name): `${Name}.tick-tock.time-picker`
}

export class TimeRangePicker extends Picker<TimeRangePickerOptions, RangeValidity> {
  constructor(element: PickerElement, options?: TimeRangePickerOptions)
  static readonly NAME: 'time-range-picker'
  static readonly DATA_KEY: 'tick-tock.time-range-picker'
  static readonly EVENT_KEY: '.tick-tock.time-range-picker'
  static readonly VERSION: string
  static readonly Default: Readonly<TimeRangePickerOptions>
  static readonly DefaultType: Readonly<Record<keyof TimeRangePickerOptions, string>>
  static getInstance(element: PickerElement): TimeRangePicker | null
  static getOrCreateInstance(element: PickerElement, options?: TimeRangePickerOptions): TimeRangePicker
  static eventName<Name extends string>(name: Name): `${Name}.tick-tock.time-range-picker`
}

/** Options of a standalone Calendar (#24): the calendar options of the date pickers. */
export interface CalendarOptions extends Pick<DateRangePickerOptions,
  'allowDisabledInRange' | 'allowList' | 'ariaNavNextMonthLabel' | 'ariaNavNextYearLabel' | 'ariaNavPrevMonthLabel' |
  'ariaNavPrevYearLabel' | 'calendarDate' | 'calendars' | 'dayFormat' | 'disabledDates' | 'endDate' | 'firstDayOfWeek' |
  'labels' | 'locale' | 'maxDate' | 'maxRange' | 'minDate' | 'monthFormat' | 'range' | 'renderDayCell' | 'renderMonthCell' |
  'renderQuarterCell' | 'renderYearCell' | 'sanitize' | 'sanitizeFn' | 'selectAdjacementDays' | 'selectEndDate' |
  'selectionType' | 'showAdjacementDays' | 'showWeekNumber' | 'startDate' | 'weekdayFormat' | 'weekNumbersLabel' | 'yearFormat'> {}

/** A calendar without a field or a popup; selections are notified with its events. */
export class Calendar {
  constructor(element: PickerElement, options?: CalendarOptions)
  static readonly NAME: 'calendar'
  static readonly DATA_KEY: 'tick-tock.calendar'
  static readonly EVENT_KEY: '.tick-tock.calendar'
  static readonly VERSION: string
  static readonly Default: Readonly<CalendarOptions>
  static readonly DefaultType: Readonly<Record<keyof CalendarOptions, string>>
  static getInstance(element: PickerElement): Calendar | null
  static getOrCreateInstance(element: PickerElement, options?: CalendarOptions): Calendar
  static eventName<Name extends string>(name: Name): `${Name}.tick-tock.calendar`
  /** Applies the options keeping the shown month and the selection; false after dispose. */
  update(options?: CalendarOptions): boolean
  /** Renders again with the current options. */
  refresh(): boolean
  dispose(): void
}

/**
 * Creates the missing instances for the elements with data-tick-tock-toggle inside root
 * (default: the document), root included. Existing instances are kept (#24).
 */
export function init(root?: Document | Element | DocumentFragment): void
/**
 * Writes a value with a format of PHP-style tokens, as the fields do (#10). The value is
 * read as the kind of the format: a date or period, a date with time, or a time.
 */
export function format(value: PlainDateTimeLike | PlainTimeLike, pattern: string, locale?: string): string
/**
 * Reads text written exactly in the format, as the fields do: a PlainDate (dates and the
 * first day of a period), a PlainDateTime or a PlainTime; null when it does not match.
 */
export function parse(text: string, pattern: string, locale?: string): PlainDate | PlainDateTime | PlainTime | null

export interface LifecycleEvent extends Event { readonly reason: string }
/** The validity of the visible text changed (GH-15). */
export interface ValidityChangeEvent extends Event, FieldValidity {}
export interface RangeValidityChangeEvent extends ValidityChangeEvent {
  readonly start: FieldValidity
  readonly end: FieldValidity
}
/** The visible (and submitted) text, the technical value and the plain value of a selection. */
export interface DateValueFields {
  readonly value: string
  readonly technicalValue: string | null
  readonly plain: PlainDate | PlainDateTime | null
}
export interface DateChangeEvent extends Event, DateValueFields { readonly date: DateValue }
export interface DateSelectionEvent extends LifecycleEvent, DateValueFields { readonly date: DateValue }
export interface RangeSelectionEvent extends LifecycleEvent {
  readonly startDate: DateValue
  readonly endDate: DateValue
  readonly start: DateValueFields
  readonly end: DateValueFields
}
export interface TimeChangeEvent extends Event {
  /** For convenience: a new Date with the clock on the local day 1970-01-01. */
  readonly date: Date | null
  readonly value: string
  readonly technicalValue: string | null
  readonly plain: PlainTime | null
}
export interface TimeSelectionEvent extends TimeChangeEvent, LifecycleEvent {}
/** One endpoint of a time range. */
export interface TimeValueFields {
  /** For convenience: a new Date with the clock on the local day 1970-01-01. */
  readonly date: Date | null
  readonly value: string
  readonly technicalValue: string | null
  readonly plain: PlainTime | null
}
export interface TimeRangeChangeEvent extends Event, TimeValueFields {
  /** True when allowOvernight puts the end on the next day. */
  readonly overnight: boolean
}
export interface TimeRangeSelectionEvent extends LifecycleEvent {
  readonly start: TimeValueFields
  readonly end: TimeValueFields
  readonly overnight: boolean
}
/** The period shown by a calendar. */
export type CalendarView = 'days' | 'months' | 'quarters' | 'years'
/** Calendar selection and hover (#29): the first day of the period, or null when cleared. */
export interface CalendarDateEvent extends Event { readonly date: PlainDate | null }
export interface CalendarNavigationEvent extends Event {
  /** The day that decides the period shown by the first calendar. */
  readonly date: PlainDate
  readonly view: CalendarView
}
export interface CalendarViewEvent extends Event {
  readonly view: CalendarView
  /** What changed the view, for example "cellClick" or "navigation". */
  readonly source: string
}
export interface CalendarSelectEndEvent extends Event {
  /** True when the next click chooses the end of the range. */
  readonly value: boolean
}
type PopupEventName = 'show' | 'shown' | 'hide' | 'hidden'
type SelectionEventName = 'confirm' | 'cancel'
export type PickerEventMap = {
  [Name in `${PopupEventName}.tick-tock.${'date-picker' | 'date-range-picker' | 'time-picker' | 'time-range-picker'}`]: LifecycleEvent
} & { [Name in `validityChange.tick-tock.${'date-picker' | 'time-picker'}`]: ValidityChangeEvent
} & { [Name in `validityChange.tick-tock.${'date-range-picker' | 'time-range-picker'}`]: RangeValidityChangeEvent
} & { [Name in `${SelectionEventName}.tick-tock.date-picker`]: DateSelectionEvent
} & { [Name in `${SelectionEventName}.tick-tock.date-range-picker`]: RangeSelectionEvent
} & { [Name in `${SelectionEventName}.tick-tock.time-picker`]: TimeSelectionEvent
} & { [Name in `${'dateChange.tick-tock.date-picker' | 'startDateChange.tick-tock.date-range-picker' | 'endDateChange.tick-tock.date-range-picker'}`]: DateChangeEvent
} & { [Name in `${SelectionEventName}.tick-tock.time-range-picker`]: TimeRangeSelectionEvent
} & { [Name in `${'startTimeChange' | 'endTimeChange'}.tick-tock.time-range-picker`]: TimeRangeChangeEvent
} & { 'timeChange.tick-tock.time-picker': TimeChangeEvent
} & { [Name in `${'startDateChange' | 'endDateChange' | 'cellHover'}.tick-tock.calendar`]: CalendarDateEvent
} & { 'calendarDateChange.tick-tock.calendar': CalendarNavigationEvent
} & { 'calendarViewChange.tick-tock.calendar': CalendarViewEvent
} & { 'selectEndChange.tick-tock.calendar': CalendarSelectEndEvent
} & { 'calendarMouseleave.tick-tock.calendar': Event }

declare global {
  interface HTMLElementEventMap extends PickerEventMap {}
}

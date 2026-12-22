import { formatDuration, validateLabels } from './util/labels.js'
import { bindInputAccessibility, createFeedback, createIconButton, showValidation } from './util/picker-accessibility.js'
import { compileFormat, formatValue, getTimeFormatOfLayout, parseValue } from './util/format.js'
import { PlainDate, PlainDateTime, PlainTime } from './util/plain-date.js'
import {
  describeDateValue, eventDateValue, isDateValueAllowed, isRangeReversed, isRangeTooLong, isRangeValueAllowed,
  normalizeDateValue, normalizeCalendarConfig, sameValue, toCalendarDate
} from './util/value-validation.js'
import { offeredClocks } from './util/time.js'
import { today } from './util/calendar.js'
import * as Popper from '@popperjs/core'
import PickerComponent from './picker-component.js'
import Calendar from './calendar.js'
import TimePicker from './time-picker.js'
import EventHandler from './dom/event-handler.js'
import { registerComponent } from './data-api.js'
import SelectorEngine from './dom/selector-engine.js'
import { DefaultAllowlist } from './util/sanitizer.js'
import { getElement, isRTL } from './util/index.js'
import FocusTrap from './util/focustrap.js'

/**
 * Constants
 */

const NAME = 'date-range-picker'
const DATA_KEY = `tick-tock.${NAME}`
const EVENT_KEY = `.${DATA_KEY}`

const TAB_KEY = 'Tab'
const RIGHT_MOUSE_BUTTON = 2

const EVENT_CLICK = `click${EVENT_KEY}`
const EVENT_END_DATE_CHANGE = `endDateChange${EVENT_KEY}`
const EVENT_INPUT = `input${EVENT_KEY}`
const EVENT_RESIZE = `resize${EVENT_KEY}`
const EVENT_START_DATE_CHANGE = `startDateChange${EVENT_KEY}`

const CLASS_NAME_BODY = 'tick-tock-date-picker-body'
const CLASS_NAME_CALENDAR = 'tick-tock-date-picker-calendar'
const CLASS_NAME_CALENDARS = 'tick-tock-date-picker-calendars'
const CLASS_NAME_CLEANER = 'tick-tock-date-picker-cleaner'
const CLASS_NAME_DATE_PICKER = 'tick-tock-date-picker'
const CLASS_NAME_DISABLED = 'tick-tock-disabled'
const CLASS_NAME_DROPDOWN = 'tick-tock-date-picker-dropdown'
const CLASS_NAME_INDICATOR = 'tick-tock-date-picker-indicator'
const CLASS_NAME_INPUT = 'tick-tock-date-picker-input'
const CLASS_NAME_INPUT_GROUP = 'tick-tock-date-picker-input-group'
const CLASS_NAME_INPUT_PREVIEW = 'tick-tock-date-picker-input-preview'
const CLASS_NAME_INPUT_WRAPPER = 'tick-tock-date-picker-input-wrapper'
const CLASS_NAME_IS_INVALID = 'tick-tock-is-invalid'
const CLASS_NAME_IS_VALID = 'tick-tock-is-valid'
const CLASS_NAME_FOOTER = 'tick-tock-date-picker-footer'
const CLASS_NAME_RANGES = 'tick-tock-date-picker-ranges'
const CLASS_NAME_SEPARATOR = 'tick-tock-date-picker-separator'
const CLASS_NAME_SHOW = 'tick-tock-show'
const CLASS_NAME_TIME_PICKER = 'tick-tock-time-picker'
const CLASS_NAME_TIME_PICKERS = 'tick-tock-date-picker-timepickers'

const SELECTOR_CALENDAR = '.tick-tock-calendars'
const SELECTOR_DATA_TOGGLE = '[data-tick-tock-toggle="date-range-picker"]:not(.tick-tock-disabled):not(:disabled)'
const SELECTOR_DATA_TOGGLE_SHOWN = `${SELECTOR_DATA_TOGGLE}.${CLASS_NAME_SHOW}`

const Default = {
  labels: {},
  ariaLabel: null,
  ariaDialogLabel: null,
  ariaDescribedBy: null,
  inputId: null,
  ariaStartLabel: null,
  ariaEndLabel: null,
  startInputId: null,
  endInputId: null,

  allowDisabledInRange: false,
  allowList: DefaultAllowlist,
  ariaNavNextMonthLabel: null,
  ariaNavNextYearLabel: null,
  ariaNavPrevMonthLabel: null,
  ariaNavPrevYearLabel: null,
  calendarDate: null,
  calendars: 2,
  cancelButton: true,
  cancelButtonClasses: ['tick-tock-button', 'tick-tock-button-sm', 'tick-tock-button-ghost-primary'],
  confirmButton: true,
  confirmButtonClasses: ['tick-tock-button', 'tick-tock-button-sm', 'tick-tock-button-primary'],
  cleaner: true,
  container: false,
  date: null,
  dayFormat: 'numeric',
  disabled: false,
  disabledDates: null,
  endDate: null,
  endName: null,
  firstDayOfWeek: 1,
  footer: false,
  defaultTime: '00:00:00',
  format: null,
  hours: null,
  inputOnChangeDelay: 750,
  inputReadOnly: false,
  invalid: false,
  indicator: true,
  locale: 'default',
  maxDate: null,
  maxRange: null,
  minDate: null,
  minutes: null,
  monthFormat: 'short',
  name: null,
  placeholder: null,
  previewDateOnHover: true,
  range: true,
  ranges: {},
  rangesButtonsClasses: ['tick-tock-button', 'tick-tock-button-ghost-secondary'],
  renderDayCell: null,
  renderMonthCell: null,
  renderQuarterCell: null,
  renderYearCell: null,
  required: false,
  sanitize: true,
  sanitizeFn: null,
  seconds: null,
  separator: true,
  size: null,
  startDate: null,
  startName: null,
  selectAdjacementDays: false,
  selectEndDate: false,
  selectionType: 'day',
  showAdjacementDays: true,
  showWeekNumber: false,
  todayButton: true,
  todayButtonClasses: ['tick-tock-button', 'tick-tock-button-sm', 'tick-tock-button-primary', 'tick-tock-me-auto'],
  valid: false,
  weekdayFormat: 2,
  weekNumbersLabel: null,
  yearFormat: 'numeric'
}

const DefaultType = {
  labels: 'object',
  ariaLabel: '(string|null)',
  ariaDialogLabel: '(string|null)',
  ariaDescribedBy: '(string|null)',
  inputId: '(string|null)',
  ariaStartLabel: '(string|null)',
  ariaEndLabel: '(string|null)',
  startInputId: '(string|null)',
  endInputId: '(string|null)',

  allowDisabledInRange: 'boolean',
  allowList: 'object',
  ariaNavNextMonthLabel: '(string|null)',
  ariaNavNextYearLabel: '(string|null)',
  ariaNavPrevMonthLabel: '(string|null)',
  ariaNavPrevYearLabel: '(string|null)',
  calendarDate: '(date|object|string|null)',
  calendars: 'number',
  cancelButton: '(boolean|string)',
  cancelButtonClasses: '(array|string)',
  cleaner: 'boolean',
  confirmButton: '(boolean|string)',
  confirmButtonClasses: '(array|string)',
  container: '(string|element|boolean)',
  date: '(date|object|string|null)',
  dayFormat: 'string',
  disabledDates: '(array|date|function|object|null)',
  disabled: 'boolean',
  endDate: '(date|object|string|null)',
  endName: '(string|null)',
  firstDayOfWeek: 'number',
  footer: 'boolean',
  defaultTime: '(string|object)',
  format: '(string|null)',
  hours: '(array|function|null)',
  indicator: 'boolean',
  inputOnChangeDelay: 'number',
  inputReadOnly: 'boolean',
  invalid: 'boolean',
  locale: 'string',
  maxDate: '(date|object|string|null)',
  maxRange: '(number|null)',
  minDate: '(date|object|string|null)',
  minutes: '(array|function|null)',
  monthFormat: 'string',
  name: '(string|null)',
  placeholder: '(array|string|null)',
  previewDateOnHover: 'boolean',
  range: 'boolean',
  ranges: 'object',
  rangesButtonsClasses: '(array|string)',
  renderDayCell: '(function|null)',
  renderMonthCell: '(function|null)',
  renderQuarterCell: '(function|null)',
  renderYearCell: '(function|null)',
  required: 'boolean',
  sanitize: 'boolean',
  sanitizeFn: '(null|function)',
  seconds: '(array|function|null)',
  separator: 'boolean',
  size: '(string|null)',
  startDate: '(date|object|string|null)',
  startName: '(string|null)',
  selectAdjacementDays: 'boolean',
  selectEndDate: 'boolean',
  selectionType: 'string',
  showAdjacementDays: 'boolean',
  showWeekNumber: 'boolean',
  todayButton: '(boolean|string)',
  todayButtonClasses: '(array|string)',
  valid: 'boolean',
  weekdayFormat: '(number|string)',
  weekNumbersLabel: '(string|null)',
  yearFormat: 'string'
}

// maxRange counts periods of the selection type; quarters are told in months (#21).
const RANGE_UNITS = { day: ['day', 1], week: ['week', 1], month: ['month', 1], quarter: ['month', 3], year: ['year', 1] }

// The day of a PlainDateTime with the clock of an embedded TimePicker (#14, #15).
const withClock = (value, time) => value && time ? PlainDateTime.combine(value.toPlainDate(), time) : null

/**
 * Class definition
 */

class DateRangePicker extends PickerComponent {
  constructor(element, config) {
    super(element, config)
    this._session = null
    this._resetValue = { start: this._config.date ?? this._config.startDate, end: this._config.range ? this._config.endDate : null }
    const prefill = this._readPrefill()
    if (prefill) {
      this._resetValue = { start: prefill.start, end: prefill.end }
    }
    this._renderView(this._config, { ...this._resetValue, calendarDate: this._config.calendarDate, selectEndDate: this._config.selectEndDate })
    this._invalidPrefill = prefill?.invalid ? prefill.texts : null
    this._showInvalidPrefill()
    this._initializeValidity()
  }

  // The values written by the server in the adopted inputs (#11), read with the format:
  // they take precedence over date, startDate and endDate and become the reset baseline.
  // A text that cannot be read leaves the selection empty, the text in the field and the
  // field invalid, with a warning in the console.
  _readPrefill() {
    const texts = this._adoptedTexts().slice(0, this._config.range ? 2 : 1)
    if (!texts.some(Boolean)) {
      return null
    }
    const values = texts.map((text, index) => text === null ?
      (index === 0 ? this._resetValue.start : this._resetValue.end) :
      this._parseDate(text))
    const [start, end = null] = values
    const valid = texts.every((text, index) => text === null || values[index] !== null) && isRangeValueAllowed(start, end, this._config)
    if (!valid) {
      this._warnInvalidPrefill(texts)
      return { start: null, end: null, texts, invalid: true }
    }
    return { start, end, texts, invalid: false }
  }

  _showInvalidPrefill() {
    if (!this._invalidPrefill) {
      return
    }
    for (const [index, text] of this._invalidPrefill.entries()) {
      if (text !== null) {
        this._inputs()[index].value = text
      }
    }
    this._validateInputs()
  }

  // Defaults from the original attributes of the adopted inputs (#11).
  _inputDefaults() {
    const [start, end] = this._adoptedAttributes()
    const present = [start, end].filter(Boolean)
    if (!present.length) {
      return {}
    }
    const has = name => present.some(attributes => name in attributes)
    const single = this.constructor.NAME === 'date-picker'
    return {
      ...(start && { startName: start.name ?? null, startInputId: start.id ?? null }),
      ...(start && single && { ariaLabel: start['aria-label'] ?? null }),
      ...(start && !single && { ariaStartLabel: start['aria-label'] ?? null }),
      ...(end && { endName: end.name ?? null, endInputId: end.id ?? null, ariaEndLabel: end['aria-label'] ?? null }),
      ...(present.some(attributes => attributes.placeholder) && { placeholder: [start?.placeholder ?? null, end?.placeholder ?? null] }),
      ariaDescribedBy: start?.['aria-describedby'] ?? null,
      disabled: has('disabled'),
      inputReadOnly: has('readonly'),
      required: has('required')
    }
  }

  _setInput(index, input) {
    if (index === 0) this._startInput = input
    else this._endInput = input
  }

  _prepareView(state) {
    this._calendarDate = state.calendarDate
    this._startDate = state.start
    this._endDate = this._config.range ? state.end : null
    this._mobile = window.innerWidth < 768
    this._selectEndDate = state.selectEndDate ?? false
    this._calendar = null
    this._ownTimePickers = []
    this._calendars = null
    this._endInput = null
    this._endPreviewInput = null
    this._indicatorElement = null
    this._menu = null
    this._startInput = null
    this._startInputTimeout = null
    this._resizeTimeout = null
    this._startPreviewInput = null
    this._timepickers = null
    this._timePickerEnd = null
    this._timePickerStart = null
    this._togglerElement = null
    this._presetButtons = new Map()
    this._presets = new Map()
  }

  _buildView() {
    this._createDateRangePicker()
    this._createDateRangePickerCalendars()
    createFeedback(this)
  }

  _bindView() {
    bindInputAccessibility(this)
    this._bindInteraction()
    this._addEventListeners()
    this._addCalendarEventListeners()
    this._focustrap = this._initializeFocusTrap()
  }

  _disposeChildren() {
    this._calendar?.dispose()
    for (const picker of this._ownTimePickers || []) {
      picker.dispose()
    }
  }

  _applyHostState() {
    this._hostState.className(CLASS_NAME_DATE_PICKER, true)
    this._hostState.className(this._config.size && `tick-tock-date-picker-${this._config.size}`, true)
    this._hostState.className(CLASS_NAME_DISABLED, this._config.disabled)
    this._hostState.className(CLASS_NAME_IS_INVALID, this._config.invalid)
    this._hostState.className(CLASS_NAME_IS_VALID, this._config.valid)
    this._hostState.attribute('data-tick-tock-toggle', this.constructor.NAME)
    this._setShown(false)
  }

  _isPopup() {
    return true
  }

  _hasFooter() {
    return this._config.footer || this._config._withTime
  }

  _focusInput() {
    this._startInput.focus()
  }

  _inputs() {
    return this._config.range ? [this._startInput, this._endInput] : [this._startInput]
  }

  _inputLabelKey(index) { return this._config.range ? (index ? 'endDate' : 'startDate') : 'date' }
  _dialogLabelKey() { return this._config.range ? 'openRange' : 'openDate' }
  _formatExample() { return this._formatDate(new PlainDateTime(2006, 11, 23, 17, 45, 30)) }
  _focusSelection() { this._calendar._focusOnFirstAvailableCell() }
  _validateForForm() { return this._validateInputs() }

  _validateReset() {
    const start = normalizeDateValue(this._resetValue.start, this._config)
    const end = this._config.range ? normalizeDateValue(this._resetValue.end, this._config) : null
    if (!isRangeValueAllowed(start, end, this._config)) {
      throw new RangeError('The configured reset values violate current date constraints.')
    }
    return [start, end]
  }

  // Getters
  static get Default() {
    return Default
  }

  static get DefaultType() {
    return DefaultType
  }

  static get NAME() {
    return NAME
  }

  // Public
  clear() {
    if (!this._element || this._rendering) {
      return false
    }
    this._discardInput()
    this._applyDateValues(null, null)
    if (!this._element) {
      return true
    }
    this._selectEndDate = false
    this._calendar.update(this._getCalendarConfig())
    return true
  }

  reset() {
    if (!this._element || this._rendering) {
      return false
    }
    const [start, end] = this._validateReset()
    this._discardInput()
    this._applyDateValues(start, end)
    if (!this._element) {
      return true
    }
    this._showInvalidPrefill()
    this._calendarDate = toCalendarDate(this._config.calendarDate ?? start ?? end)
    this._selectEndDate = false
    this._calendar.update(this._getCalendarConfig())
    return true
  }

  update(config = {}) {
    if (!this._element || this._rendering || this._action) {
      return false
    }
    const hasDate = Object.hasOwn(config, 'date')
    const hasStart = Object.hasOwn(config, 'startDate')
    const hasEnd = Object.hasOwn(config, 'endDate')
    const range = config.range ?? this._config.range
    const start = hasDate ? config.date : hasStart ? config.startDate : this._startDate
    const end = range ? hasEnd ? config.endDate : this._endDate : null
    const dateAlias = this.constructor.NAME === 'date-picker' || hasDate
    const candidate = this._getUpdatedConfig({ ...config,
      date: dateAlias ? start : null, startDate: dateAlias ? null : start, endDate: end })
    let session = null
    if (this._session && !hasDate && !hasStart && !hasEnd) {
      const savedStart = normalizeDateValue(this._session.start, candidate)
      const savedEnd = candidate.range ? normalizeDateValue(this._session.end, candidate) : null
      if (isRangeValueAllowed(savedStart, savedEnd, candidate)) {
        session = { ...this._session, start: savedStart, end: savedEnd }
      }
    }
    const previous = [this._startDate, this._endDate]
    this._renderView(candidate, { start: candidate.date ?? candidate.startDate, end: candidate.endDate,
      calendarDate: Object.hasOwn(config, 'calendarDate') ? candidate.calendarDate : this._calendarDate,
      selectEndDate: this._selectEndDate })
    if (hasDate || hasStart || hasEnd) {
      this._invalidPrefill = null
    }
    if (hasDate || hasStart) {
      this._resetValue.start = this._startDate
    }
    if (hasEnd || !candidate.range) {
      this._resetValue.end = this._endDate
    }
    this._session = this._isShown() ? session ?? this._captureSelection() : null
    for (const [index, date] of [this._startDate, this._endDate].entries()) {
      if (!this._element) {
        break
      }
      if (!sameValue(previous[index], date) && (index === 0 || candidate.range)) {
        this._emitDateChange(index === 0)
      }
    }
    return true
  }

  // Private
  _captureSelection() {
    return { start: this._startDate, end: this._endDate,
      calendarDate: this._calendarDate, selectEndDate: this._selectEndDate }
  }

  _restoreSelection(snapshot) {
    this._calendarDate = snapshot.calendarDate
    this._selectEndDate = snapshot.selectEndDate
    this._applyDateValues(snapshot.start, snapshot.end)
    if (this._element) {
      this._calendar.update(this._getCalendarConfig())
    }
  }

  _selectionPayload() {
    const start = this._describeDate(true)
    if (this.constructor.NAME === 'date-picker') {
      return { date: eventDateValue(this._startDate, this._config), ...start }
    }
    return {
      startDate: eventDateValue(this._startDate, this._config),
      endDate: eventDateValue(this._endDate, this._config),
      start,
      end: this._describeDate(false)
    }
  }

  // value (the field text, as submitted), technicalValue and plain for one endpoint.
  _describeDate(start) {
    const date = start ? this._startDate : this._endDate
    return describeDateValue(date, this._config, date === null ? '' : this._setInputValue(date))
  }

  _triggerLifecycle(name, payload) {
    return EventHandler.trigger(this._eventTarget(), `${name}${EVENT_KEY}`, payload)
  }

  _discardInput() {
    this._scope.clearTimeout(this._startInputTimeout)
    this._startInputTimeout = null
    this._updatePreviewInputVisibility(this._startPreviewInput, '')
    this._updatePreviewInputVisibility(this._endPreviewInput, '')
  }

  _flushInput(requireValid) {
    this._discardInput()
    const state = this._getInputState()
    if (!this._validateInputs()) {
      return false
    }
    this._applyDateValues(state.start, state.end)
    if (!this._element) {
      return false
    }
    if (requireValid && this._config.range && Boolean(state.start) !== Boolean(state.end)) {
      const missing = state.start ? this._endInput : this._startInput
      missing.setCustomValidity(this._label('incompleteRange'))
      this._setValidationState(false)
      return false
    }
    return !requireValid || state.inputs.every(input => input.validity.valid)
  }

  _syncView() {
    this._resolvePresets()
    const selected = this._selectEndDate ? this._endDate : this._startDate
    this._calendar._focusedDate = toCalendarDate(selected)
    this._calendar.update(this._getCalendarConfig())
  }

  _emitDateChange(start) {
    const input = start ? this._startInput : this._endInput
    input.dispatchEvent(new Event('change', { bubbles: true }))
    if (this._element) {
      EventHandler.trigger(this._eventTarget(), start ? EVENT_START_DATE_CHANGE : EVENT_END_DATE_CHANGE, {
        date: eventDateValue(start ? this._startDate : this._endDate, this._config),
        ...this._describeDate(start)
      })
    }
  }

  _initializeFocusTrap() {
    return new FocusTrap({
      additionalElement: this._config.container ? this._menu : null,
      autofocus: false,
      trapFocus: false,
      returnFocus: true,
      trapElement: this._element
    })
  }

  _addEventListeners() {
    this._listen(this._indicatorElement, EVENT_CLICK, event => {
      if (!this._config.disabled) {
        // Opened from the icon the start is chosen, or the end when only the start is set (#21).
        if (!this._isShown()) {
          this._selectEndDate = Boolean(this._config.range && this._startDate && !this._endDate)
        }
        this.toggle()
        if (this._isShown() && event.detail === 0) this._focusSelection()
      }
    })

    this._listen(this._togglerElement, EVENT_CLICK, event => {
      if (!this._config.disabled && event.target !== this._indicatorElement) {
        this.show()
      }
    })

    for (const event of [EVENT_CLICK, `focusin${EVENT_KEY}`]) {
      this._listen(this._startInput, event, () => {
        this._selectEndDate = false
        this._calendar.update(this._getCalendarConfig())
      })
      this._listen(this._endInput, event, () => {
        this._selectEndDate = true
        this._calendar.update(this._getCalendarConfig())
      })
    }

    this._listen(this._startInput, EVENT_INPUT, () => this._scheduleDateInput())

    this._listen(this._endInput, EVENT_INPUT, () => this._scheduleDateInput())

    const resize = () => {
      this._scope.clearTimeout(this._resizeTimeout)
      this._resizeTimeout = this._scope.timeout(() => {
        this._resizeTimeout = null
        const mobile = window.innerWidth < 768
        if (mobile !== this._mobile) {
          const focused = this._calendar._captureFocus()
          const config = this._getCalendarConfig()
          config.calendars = mobile ? 1 : this._config.calendars
          if (mobile && focused?.kind === 'calendar') config.calendarDate = PlainDate.from(focused.date)
          this._calendar.update(config)
          this._mobile = mobile
          this._calendarDate = config.calendarDate
          if (focused) this._calendar._restoreFocus(focused)
        }
        this._resizePopup()
      }, 50)
    }
    this._listen(window, EVENT_RESIZE, resize)
    this._scope.listenNative(window.visualViewport, 'resize', resize)
  }

  _addCalendarEventListeners() {
    for (const calendar of SelectorEngine.find(SELECTOR_CALENDAR, this._menu)) {
      this._listen(calendar, 'startDateChange.tick-tock.calendar', event => {
        this._changeStartDate(this._fromCalendar(event.date, true))

        if (this._element && !this._config.range && (!this._config.footer && !this._config._withTime)) {
          this.confirm('selection')
        }
      })

      this._listen(calendar, 'endDateChange.tick-tock.calendar', event => {
        this._changeEndDate(this._fromCalendar(event.date, false))

        // An end emptied for a new start does not complete the range.
        if (event.date && this._startDate && (!this._config.footer && !this._config._withTime)) {
          this.confirm('selection')
        }
      })

      if (this._config.previewDateOnHover && !this._config.disabled) {
        this._listen(calendar, 'cellHover.tick-tock.calendar', event => {
          // The preview shows the endpoint that the period would set: while the end is
          // chosen, a period before the start becomes the new start (#21).
          const start = !this._selectEndDate ||
            Boolean(event.date && this._startDate && PlainDate.compare(event.date, toCalendarDate(this._startDate)) < 0)
          const preview = event.date ? this._setInputValue(this._preview(event.date, start)) : ''
          this._updatePreviewInputVisibility(this._startPreviewInput, start ? preview : '')
          this._updatePreviewInputVisibility(this._endPreviewInput, start ? '' : preview)
        })
      }

      this._listen(calendar, 'selectEndChange.tick-tock.calendar', event => {
        this._selectEndDate = event.value
      })
    }
  }

  _scheduleDateInput() {
    this._discardInput()
    this._validateInputs()
    this._startInputTimeout = this._scope.timeout(() => {
      this._startInputTimeout = null
      const state = this._getInputState()
      if (!state.acceptable) {
        return
      }
      this._applyDateValues(state.start, state.end)
      if (!this._element) {
        return
      }
      this._calendarDate = toCalendarDate(state.start ?? state.end ?? this._calendarDate)
      this._calendar.update(this._getCalendarConfig())
    }, this._config.inputOnChangeDelay)
  }

  _setValidationState(valid) {
    this._element.classList.toggle(CLASS_NAME_IS_INVALID, !valid)
    this._element.classList.toggle(CLASS_NAME_IS_VALID, valid)
  }

  _getInputState() {
    const inputs = this._config.range ? [this._startInput, this._endInput] : [this._startInput]
    const dates = inputs.map((input, index) => this._parseDate(input.value, index === 0 ? this._startDate : this._endDate))
    const unreadable = inputs.map((input, index) => Boolean(input.value.trim()) && dates[index] === null)
    return { inputs, start: dates[0], end: dates[1] ?? null, unreadable,
      acceptable: !unreadable.some(Boolean) && isRangeValueAllowed(dates[0], dates[1] ?? null, this._config) }
  }

  // A text that cannot be read gets the format example on its own field; a readable value
  // outside the constraints marks every field (#19).
  _validateInputs() {
    const state = this._getInputState()
    const errors = this._fieldErrors(state)
    showValidation(this, errors)
    this._setValidationState(!errors.some(Boolean))
    return state.acceptable
  }

  // The reason (GH-15) and the message of each field, or null.
  _fieldErrors(state) {
    const incomplete = this._config.range && Boolean(state.start) !== Boolean(state.end)
    const dates = [state.start, state.end]
    const readable = !state.unreadable.some(Boolean)
    return state.inputs.map((input, index) => this._config.disabled ? null :
      state.unreadable[index] ? { reason: 'unreadable', message: this._formatMessage('invalidDate') } :
        readable && !state.acceptable ? this._rejection(state.start, state.end) :
          !dates[index] && this._config.required ? { reason: 'required', message: this._label('requiredDate') } :
            incomplete && !dates[index] ? { reason: 'incomplete', message: this._label('incompleteRange') } : null)
  }

  _isPending(state) {
    return state.acceptable && (!sameValue(state.start, this._startDate) || !sameValue(state.end, this._endDate))
  }

  // Why readable values are not accepted: the length (#21), the order alone (GH-14) or the
  // other constraints. On the same day only the times are in the wrong order.
  _rejection(start, end) {
    if (isRangeTooLong(start, end, this._config)) {
      return { reason: 'tooLong', message: this._rangeTooLongMessage() }
    }
    if (isRangeReversed(start, end, this._config)) {
      const sameDay = sameValue(toCalendarDate(start), toCalendarDate(end))
      return { reason: 'reversed', message: this._label(sameDay ? 'timeRangeReversed' : 'rangeReversed') }
    }
    return { reason: 'unavailable', message: this._label('unavailableDate') }
  }

  // The message of a range longer than maxRange, with the maximum length (#21).
  _rangeTooLongMessage() {
    const [unit, factor] = RANGE_UNITS[this._config.selectionType]
    return this._label('rangeTooLong').replace('{max}', formatDuration(this._config.locale, [[unit, this._config.maxRange * factor]]))
  }

  _applyDateValues(start, end) {
    start = normalizeDateValue(start, this._config)
    end = this._config.range ? normalizeDateValue(end, this._config) : null
    if (!isRangeValueAllowed(start, end, this._config)) {
      return false
    }
    const changed = [!sameValue(this._startDate, start), !sameValue(this._endDate, end)]
    // Publish a pair only after both endpoints have been validated and adopted.
    this._startDate = start
    this._endDate = end
    this._startInput.value = this._setInputValue(start)
    this._endInput.value = this._setInputValue(end)
    this._validateInputs()
    this._updatePresets()
    for (const index of [0, 1]) {
      if (!this._element) {
        return
      }
      const timePicker = index === 0 ? this._timePickerStart : this._timePickerEnd
      if (timePicker) {
        timePicker.update(this._getTimePickerConfig(index === 0))
      }
    }
    for (const index of [0, 1]) {
      if (!this._element) {
        break
      }
      if (changed[index] && (index === 0 || this._config.range)) {
        this._emitDateChange(index === 0)
      }
    }
  }

  _changeStartDate(value, skipTimePickerUpdate = false) {
    return this._changeDate(value, true, skipTimePickerUpdate)
  }

  _changeEndDate(value, skipTimePickerUpdate = false) {
    return this._changeDate(value, false, skipTimePickerUpdate)
  }

  _changeDate(value, start, skipTimePickerUpdate) {
    let date
    try {
      date = normalizeDateValue(value, this._config)
    } catch {
      return false
    }
    if (!isDateValueAllowed(date, this._config)) {
      return false
    }
    if (!start && !this._config.range) {
      return false
    }
    const property = start ? '_startDate' : '_endDate'
    const input = start ? this._startInput : this._endInput
    const changed = !sameValue(this[property], date)
    this[property] = date
    input.value = this._setInputValue(date)
    input.setCustomValidity('')
    this._validateInputs()
    this._updatePresets()
    const timePicker = start ? this._timePickerStart : this._timePickerEnd
    if (timePicker && !skipTimePickerUpdate) {
      timePicker.update(this._getTimePickerConfig(start))
    }
    if (changed) {
      this._emitDateChange(start)
    }
    return true
  }

  _getCalendarConfig() {
    return {
      allowList: this._config.allowList,
      ariaNavNextMonthLabel: this._config.ariaNavNextMonthLabel,
      ariaNavNextYearLabel: this._config.ariaNavNextYearLabel,
      ariaNavPrevMonthLabel: this._config.ariaNavPrevMonthLabel,
      ariaNavPrevYearLabel: this._config.ariaNavPrevYearLabel,
      allowDisabledInRange: this._config.allowDisabledInRange,
      calendarDate: this._calendarDate,
      calendars: this._mobile ? 1 : this._config.calendars,
      dayFormat: this._config.dayFormat,
      disabledDates: this._config.disabledDates,
      endDate: toCalendarDate(this._endDate),
      firstDayOfWeek: this._config._firstDayOfWeek,
      locale: this._config.locale,
      labels: this._config.labels,
      maxDate: toCalendarDate(this._config.maxDate),
      maxRange: this._config.maxRange,
      minDate: toCalendarDate(this._config.minDate),
      monthFormat: this._config.monthFormat,
      range: this._config.range,
      renderDayCell: this._config.renderDayCell,
      renderMonthCell: this._config.renderMonthCell,
      renderQuarterCell: this._config.renderQuarterCell,
      renderYearCell: this._config.renderYearCell,
      sanitize: this._config.sanitize,
      sanitizeFn: this._config.sanitizeFn,
      selectAdjacementDays: this._config.selectAdjacementDays,
      selectEndDate: this._selectEndDate,
      selectionType: this._config.selectionType,
      showAdjacementDays: this._config.showAdjacementDays,
      showWeekNumber: this._config.showWeekNumber,
      startDate: toCalendarDate(this._startDate),
      // With a time the calendar works on days and disables those without an allowed time (#15).
      _isDayAllowed: this._config._withTime ? day => this._dateTimeForDay(day, true, false) !== null : null,
      weekdayFormat: this._config.weekdayFormat,
      weekNumbersLabel: this._config.weekNumbersLabel,
      yearFormat: this._config.yearFormat
    }
  }

  _getTimePickerConfig(start) {
    return {
      disabled: start ? !this._startDate : !this._endDate,
      hours: this._config.hours,
      locale: this._config.locale,
      labels: this._config.labels,
      minutes: this._config.minutes,
      seconds: this._config.seconds,
      // The embedded time pickers show the time columns of this picker's format (#14) and
      // hold the clock of the PlainDateTime of their endpoint.
      format: getTimeFormatOfLayout(this._config._timeLayout),
      time: (start ? this._startDate : this._endDate)?.toPlainTime() ?? null,
      _isTimeAllowed: time => {
        const date = withClock(start ? this._startDate : this._endDate, time)
        return Boolean(date) && isRangeValueAllowed(start ? date : this._startDate, start ? this._endDate : date, this._config)
      },
      type: 'inline',
      variant: 'select'
    }
  }

  _createDateRangePicker() {
    this._element.append(this._createDateRangePickerInputGroup())

    const dropdownEl = document.createElement('div')
    dropdownEl.classList.add(CLASS_NAME_DROPDOWN)
    dropdownEl.id = `${this._uid}-popup`

    dropdownEl.append(this._createDateRangePickerBody())
    if (this._config.footer || this._config._withTime) {
      dropdownEl.append(this._createDateRangeFooter())
    }

    this._element.append(dropdownEl)

    this._menu = dropdownEl
  }

  _updatePreviewInputVisibility(previewInput, value) {
    if (!previewInput) {
      return
    }

    if (value && value.trim() !== '') {
      previewInput.style.display = 'block'
      previewInput.textContent = value
    } else {
      previewInput.style.display = 'none'
      previewInput.textContent = ''
    }
  }

  _createInputWrapper(inputEl, isStart = true) {
    if (!this._config.previewDateOnHover || this._config.disabled) {
      return inputEl
    }

    const wrapperEl = document.createElement('div')
    wrapperEl.classList.add(CLASS_NAME_INPUT_WRAPPER)

    wrapperEl.append(inputEl)

    const previewInputEl = document.createElement('span')
    previewInputEl.classList.add(CLASS_NAME_INPUT, CLASS_NAME_INPUT_PREVIEW)
    previewInputEl.setAttribute('aria-hidden', 'true')
    previewInputEl.style.display = 'none'

    if (isStart) {
      this._startPreviewInput = previewInputEl
    } else {
      this._endPreviewInput = previewInputEl
    }

    wrapperEl.append(previewInputEl)

    return wrapperEl
  }

  _createDateRangePickerInputGroup() {
    const inputGroupEl = document.createElement('div')
    inputGroupEl.classList.add(CLASS_NAME_INPUT_GROUP)
    inputGroupEl.setAttribute('data-tick-tock-range', String(this._config.range))

    let startInputName = null

    // An adopted input keeps its own name (#11): no name is derived from the host id.
    if (this._config.name || this._config.startName || (this._element.id && !this._adopted[0])) {
      startInputName = this._config.name || this._config.startName || (this._config.range ? `date-range-picker-start-date-${this._element.id}` : `date-picker-${this._element.id}`)
    }

    const startInputEl = this._createInput(startInputName, this._getPlaceholder()[0], this._setInputValue(this._startDate))

    let endInputName = null

    if (this._config.endName || (this._element.id && !this._adopted[1])) {
      endInputName = this._config.endName || `date-range-picker-end-date-${this._element.id}`
    }

    const endInputEl = this._createInput(endInputName, this._getPlaceholder()[1], this._setInputValue(this._endDate))

    const inputGroupTextSeparatorEl = document.createElement('div')
    inputGroupTextSeparatorEl.classList.add(CLASS_NAME_SEPARATOR)

    const id = this._element.id || this._uid
    startInputEl.id = this._config.range ? this._config.startInputId ?? `${id}-start-date` : this._config.inputId ?? this._config.startInputId ?? `${id}-input`
    endInputEl.id = this._config.endInputId ?? `${id}-end-date`
    this._startInput = startInputEl
    this._endInput = endInputEl

    const startInputWrapper = this._createInputWrapper(startInputEl, true)
    inputGroupEl.append(startInputWrapper)

    if (this._config.separator) {
      inputGroupEl.append(inputGroupTextSeparatorEl)
    }

    if (this._config.range) {
      const endInputWrapper = this._createInputWrapper(endInputEl, false)
      inputGroupEl.append(endInputWrapper)
    }

    if (this._config.indicator) {
      const inputGroupIndicatorEl = createIconButton(CLASS_NAME_INDICATOR, this._label(this._config.range ? 'openRange' : 'openDate'), this._config.disabled)

      inputGroupEl.append(inputGroupIndicatorEl)

      this._indicatorElement = inputGroupIndicatorEl
    }

    if (this._config.cleaner) {
      const inputGroupCleanerEl = createIconButton(CLASS_NAME_CLEANER, this._label(this._config.range ? 'clearRange' : 'clearDate'), this._config.disabled)
      this._listen(inputGroupCleanerEl, EVENT_CLICK, event => {
        event.stopPropagation()
        this.clear()
      })

      inputGroupEl.append(inputGroupCleanerEl)
    }

    this._togglerElement = inputGroupEl

    return inputGroupEl
  }

  _createDateRangePickerBody() {
    const dateRangePickerBodyEl = document.createElement('div')
    dateRangePickerBodyEl.classList.add(CLASS_NAME_BODY)

    if (Object.keys(this._config.ranges).length) {
      const dateRangePickerRangesEl = document.createElement('div')
      dateRangePickerRangesEl.classList.add(CLASS_NAME_RANGES)

      for (const key of Object.keys(this._config.ranges)) {
        const buttonEl = document.createElement('button')
        buttonEl.classList.add(...this._getButtonClasses(this._config.rangesButtonsClasses))
        buttonEl.type = 'button'
        this._listen(buttonEl, EVENT_CLICK, () => {
          const pair = this._presets.get(key)
          if (!pair) {
            return
          }
          this._calendarDate = toCalendarDate(pair[0])
          this._applyDateValues(...pair)

          if (this._element) {
            this._selectEndDate = false
            this._calendar.update(this._getCalendarConfig())
          }
        })

        buttonEl.textContent = key
        this._presetButtons.set(key, buttonEl)
        dateRangePickerRangesEl.append(buttonEl)
      }

      dateRangePickerBodyEl.append(dateRangePickerRangesEl)
      this._resolvePresets()
    }

    const calendarsEl = document.createElement('div')
    calendarsEl.classList.add(CLASS_NAME_CALENDARS)

    this._calendars = calendarsEl

    dateRangePickerBodyEl.append(calendarsEl)

    if (this._config._withTime) {
      const timepickersEl = document.createElement('div')
      timepickersEl.classList.add(CLASS_NAME_TIME_PICKERS)

      this._timepickers = timepickersEl
      dateRangePickerBodyEl.append(timepickersEl)
    }

    return dateRangePickerBodyEl
  }

  _createDateRangePickerCalendars() {
    const calendarEl = document.createElement('div')
    calendarEl.classList.add(CLASS_NAME_CALENDAR)

    this._calendars.append(calendarEl)

    this._calendar = new Calendar(calendarEl, this._getCalendarConfig())

    this._listen(calendarEl, 'calendarDateChange.tick-tock.calendar', event => {
      this._calendarDate = event.date
    })

    this._listen(calendarEl, 'calendarMouseleave.tick-tock.calendar', () => {
      this._updatePreviewInputVisibility(this._startPreviewInput, '')
      this._updatePreviewInputVisibility(this._endPreviewInput, '')
    })

    if (this._config._withTime) {
      for (const start of this._config.range ? [true, false] : [true]) {
        const host = document.createElement('div')
        host.classList.add(CLASS_NAME_TIME_PICKER)
        const picker = new TimePicker(host, this._getTimePickerConfig(start))
        this._ownTimePickers.push(picker)
        if (start) this._timePickerStart = picker
        else this._timePickerEnd = picker
        this._timepickers.append(host)
        this._listen(host, 'timeChange.tick-tock.time-picker', event => {
          const date = withClock(start ? this._startDate : this._endDate, event.plain)
          if (start) this._changeStartDate(date, true)
          else this._changeEndDate(date, true)
          this._calendar?.update(this._getCalendarConfig())
        })
      }
    }
  }

  _createDateRangeFooter() {
    const footerEl = document.createElement('div')
    footerEl.classList.add(CLASS_NAME_FOOTER)

    if (this._config.todayButton) {
      const todayButtonEl = document.createElement('button')
      todayButtonEl.classList.add(...this._getButtonClasses(this._config.todayButtonClasses))
      todayButtonEl.type = 'button'
      todayButtonEl.textContent = this._buttonText('todayButton', 'today')

      todayButtonEl.disabled = !this._today()
      this._listen(todayButtonEl, EVENT_CLICK, () => {
        const date = this._today()
        if (!date) {
          return
        }
        this._calendarDate = toCalendarDate(date)
        this._applyDateValues(date, this._config.range ? date : null)
        if (this._element) {
          this._calendar.update(this._getCalendarConfig())
        }
      })

      footerEl.append(todayButtonEl)
    }

    if (this._config.cancelButton) {
      const cancelButtonEl = document.createElement('button')
      cancelButtonEl.classList.add(...this._getButtonClasses(this._config.cancelButtonClasses))
      cancelButtonEl.type = 'button'
      cancelButtonEl.textContent = this._buttonText('cancelButton', 'cancel')
      this._listen(cancelButtonEl, EVENT_CLICK, () => {
        this.cancel()
      })

      footerEl.append(cancelButtonEl)
    }

    if (this._config.confirmButton) {
      const confirmButtonEl = document.createElement('button')
      confirmButtonEl.classList.add(...this._getButtonClasses(this._config.confirmButtonClasses))
      confirmButtonEl.type = 'button'
      confirmButtonEl.textContent = this._buttonText('confirmButton', 'confirm')
      this._listen(confirmButtonEl, EVENT_CLICK, () => {
        this.confirm()
      })

      footerEl.append(confirmButtonEl)
    }

    return footerEl
  }

  _createInput(name, placeholder, value) {
    const inputEl = document.createElement('input')
    inputEl.classList.add(CLASS_NAME_INPUT)
    inputEl.autocomplete = 'off'
    inputEl.disabled = this._config.disabled
    inputEl.placeholder = placeholder
    inputEl.readOnly = this._config.inputReadOnly
    inputEl.required = this._config.required
    inputEl.type = 'text'
    inputEl.value = value
    inputEl.defaultValue = value

    if (name) {
      inputEl.name = name
    }

    return inputEl
  }

  _createPopper() {
    if (typeof Popper === 'undefined') {
      throw new TypeError('tick-tock\'s date picker require Popper (https://popper.js.org)')
    }

    const popperConfig = {
      modifiers: [{
        name: 'preventOverflow',
        options: {
          boundary: 'clippingParents'
        }
      },
      {
        name: 'offset',
        options: {
          offset: [0, 2]
        }
      }],
      placement: (this._rendering ? this._direction === 'rtl' : isRTL(this._element)) ? 'bottom-end' : 'bottom-start'
    }

    this._popper = Popper.createPopper(this._togglerElement, this._menu, popperConfig)
  }

  // The display format of the field: the `format` option, "datetime" or the default of
  // the locale (#10, #15), resolved by the configuration.
  _getFormat() {
    return this._config._format
  }

  // Today, with the time already chosen or defaultTime when the picker has a time (#15).
  _today() {
    if (this._config._withTime) {
      return this._dateTimeForDay(today(), true, false)
    }
    const day = normalizeDateValue(today(), this._config)
    return isDateValueAllowed(day, this._config) ? day : null
  }

  // A day chosen in the calendar: with a time it becomes a PlainDateTime (#15).
  _fromCalendar(day, start) {
    if (!day || !this._config._withTime) {
      return day
    }
    let value = this._dateTimeForDay(day, start)
    // A start on the day of the end with no time before the end's: the end is chosen
    // again, as for a later day (#21).
    if (!value && start && this._endDate) {
      value = this._dateTimeForDay(day, true, false)
      if (value) {
        this._changeEndDate(null)
        this._calendar.update(this._getCalendarConfig())
      }
    }
    if (!value) {
      this._calendar.update(this._getCalendarConfig())
    }
    return value ?? (start ? this._startDate : this._endDate)
  }

  _preview(day, start) {
    return this._config._withTime ? this._dateTimeForDay(day, start, false) : day
  }

  /**
   * The date and time for a calendar day (#15): the time already chosen for this endpoint
   * (for the end, the start's when the end is empty), otherwise defaultTime. If it is not
   * allowed, the minDate or maxDate time of that day, then the first offered time.
   * `ordered` also requires the range order with the other endpoint. null when no time
   * of that day is allowed.
   */
  _dateTimeForDay(day, start, ordered = true) {
    const date = PlainDate.from(day)
    const own = start ? this._startDate : this._endDate ?? this._startDate
    const clock = own?.toPlainTime() ?? this._config.defaultTime
    const allowed = value => ordered ?
      isRangeValueAllowed(start ? value : this._startDate, start ? this._endDate : value, this._config) :
      isDateValueAllowed(value, this._config)
    const boundaries = [this._config.minDate, this._config.maxDate]
      .filter(boundary => boundary?.toPlainDate().equals(date))
      .map(boundary => boundary.toPlainTime())
    for (const time of [clock, ...boundaries]) {
      const value = PlainDateTime.combine(date, time)
      if (allowed(value)) {
        return value
      }
    }
    for (const time of offeredClocks(this._config, clock)) {
      const value = PlainDateTime.combine(date, time)
      if (allowed(value)) {
        return value
      }
    }
    return null
  }

  // Typed text is accepted only in the display format (#10). Time units hidden by the
  // format keep the previous value.
  _parseDate(str, previous = null) {
    if (!str.trim()) {
      return null
    }
    try {
      const format = this._getFormat()
      const plain = parseValue(str, format, this._config.locale)
      if (!plain) {
        return null
      }
      // A period format gives the first day of its period (the Monday of an ISO week).
      if (!this._config._withTime) {
        return normalizeDateValue(plain, this._config)
      }
      // The typed wall-clock time is kept as written, also when DST skips it (#15).
      const { components } = compileFormat(format)
      return PlainDateTime.from({
        year: plain.year, month: plain.month, day: plain.day, hour: plain.hour,
        minute: components.has('minute') || !previous ? plain.minute : previous.minute,
        second: components.has('second') || !previous ? plain.second : previous.second
      })
    } catch {
      return null
    }
  }

  _formatDate(value) {
    if (value === null) {
      return ''
    }
    const date = value instanceof PlainDate || value instanceof PlainDateTime ? value : normalizeDateValue(value, this._config)
    return formatValue(this._config._withTime ? PlainDateTime.from(date) : PlainDate.from(date), this._getFormat(), this._config.locale)
  }

  /**
   * The presets (#21), resolved when they are built and at every opening: a function
   * receives today as a PlainDate. With a time, a day without time spans the whole day,
   * from its first to its last offered time. A preset outside the constraints or longer
   * than maxRange is disabled.
   */
  _resolvePresets() {
    this._presets.clear()
    for (const [key, entry] of Object.entries(this._config.ranges)) {
      this._presets.set(key, this._presetValues(typeof entry === 'function' ? entry(today()) : entry))
    }
    this._updatePresets()
  }

  _presetValues(pair) {
    if (!Array.isArray(pair) || pair.length !== 2) {
      return null
    }
    try {
      const [start, end] = pair.map((value, index) => this._config._withTime && value instanceof PlainDate ?
        this._dayBoundary(value, index === 0) :
        normalizeDateValue(value, this._config))
      const range = this._config.range ? [start, end] : [start, null]
      return start && end && isRangeValueAllowed(start, end, { ...this._config, range: true }) && isRangeValueAllowed(...range, this._config) ?
        range :
        null
    } catch {
      return null
    }
  }

  // The first (or last) allowed date and time of a day.
  _dayBoundary(day, first) {
    let found = null
    for (const clock of offeredClocks(this._config, new PlainTime())) {
      const value = PlainDateTime.combine(day, clock)
      if (isDateValueAllowed(value, this._config)) {
        found = value
        if (first) {
          break
        }
      }
    }
    return found
  }

  // The preset that matches the selection is pressed.
  _updatePresets() {
    for (const [key, button] of this._presetButtons) {
      const pair = this._presets.get(key)
      button.disabled = !pair
      button.setAttribute('aria-pressed', String(Boolean(pair && sameValue(pair[0], this._startDate) && sameValue(pair[1], this._endDate))))
    }
  }

  _getButtonClasses(classes) {
    if (typeof classes === 'string') {
      return classes.split(' ')
    }

    return classes
  }

  _getPlaceholder() {
    const placeholder = this._config.placeholder ?? [this._label(this._config.range ? 'startDate' : 'date'), this._label('endDate')]

    if (typeof placeholder === 'string') {
      return placeholder.split(',')
    }

    // An adopted input without a placeholder gets the label of its endpoint (#11).
    return placeholder.map((text, index) => text ?? this._label(index ? 'endDate' : this._config.range ? 'startDate' : 'date'))
  }

  _setInputValue(date) {
    if (date !== null) {
      return this._formatDate(date)
    }

    return ''
  }

  _configAfterMerge(config) {
    if (config.container === true) {
      config.container = document.body
    }

    if (typeof config.container === 'object' || typeof config.container === 'string') {
      config.container = getElement(config.container)
    }

    return config
  }

  _validateConfig(config) {
    return normalizeCalendarConfig({ ...validateLabels(config), endDate: config.range ? config.endDate : null })
  }

  // Static
  static clearMenus(event) {
    if (event.button === RIGHT_MOUSE_BUTTON || (event.type === 'keyup' && event.key !== TAB_KEY)) {
      return
    }

    const openToggles = SelectorEngine.find(SELECTOR_DATA_TOGGLE_SHOWN)

    for (const toggle of openToggles) {
      const context = DateRangePicker.getInstance(toggle)

      if (!context) {
        continue
      }

      const composedPath = event.composedPath()

      if (
        composedPath.includes(context._element) || composedPath.includes(context._menu)
      ) {
        continue
      }

      context._dismiss('outside', event)
    }
  }
}

registerComponent(DateRangePicker)

export default DateRangePicker

// Time range picker (#16): "from" and "to" times in one field with two segments. The
// popup holds two inline TimePickers, so columns, filters, labels and keyboard behave as
// in the TimePicker; sessions, form handling and accessibility come from PickerComponent.
import * as Popper from '@popperjs/core'
import PickerComponent from './picker-component.js'
import TimePicker from './time-picker.js'
import EventHandler from './dom/event-handler.js'
import { registerComponent } from './data-api.js'
import SelectorEngine from './dom/selector-engine.js'
import FocusTrap from './util/focustrap.js'
import { getElement, isRTL } from './util/index.js'
import { formatDuration, validateLabels } from './util/labels.js'
import { bindInputAccessibility, createFeedback, createIconButton, showValidation } from './util/picker-accessibility.js'
import { compileFormat, formatValue, getTimeFormatOfLayout, parseValue } from './util/format.js'
import { PlainTime } from './util/plain-date.js'
import { isTimeValueAllowed, normalizeTimeValue, timeToDate, validateTimeOptions } from './util/time.js'

/**
 * Constants
 */

const NAME = 'time-range-picker'
const DATA_KEY = `tick-tock.${NAME}`
const EVENT_KEY = `.${DATA_KEY}`

const TAB_KEY = 'Tab'
const RIGHT_MOUSE_BUTTON = 2

const EVENT_CLICK = `click${EVENT_KEY}`
const EVENT_INPUT = `input${EVENT_KEY}`
const EVENT_RESIZE = `resize${EVENT_KEY}`
const EVENT_START_TIME_CHANGE = `startTimeChange${EVENT_KEY}`
const EVENT_END_TIME_CHANGE = `endTimeChange${EVENT_KEY}`
const EVENT_TIME_PICKER_CHANGE = 'timeChange.tick-tock.time-picker'

const CLASS_NAME_BODY = 'tick-tock-time-range-picker-body'
const CLASS_NAME_CLEANER = 'tick-tock-time-picker-cleaner'
const CLASS_NAME_DISABLED = 'tick-tock-disabled'
const CLASS_NAME_DROPDOWN = 'tick-tock-time-picker-dropdown'
const CLASS_NAME_FOOTER = 'tick-tock-time-picker-footer'
const CLASS_NAME_GROUP = 'tick-tock-time-range-picker-group'
const CLASS_NAME_GROUP_LABEL = 'tick-tock-time-range-picker-label'
const CLASS_NAME_INDICATOR = 'tick-tock-time-picker-indicator'
const CLASS_NAME_INPUT = 'tick-tock-time-picker-input'
const CLASS_NAME_INPUT_GROUP = 'tick-tock-time-picker-input-group'
const CLASS_NAME_IS_INVALID = 'tick-tock-is-invalid'
const CLASS_NAME_IS_VALID = 'tick-tock-is-valid'
const CLASS_NAME_SEPARATOR = 'tick-tock-time-range-picker-separator'
const CLASS_NAME_SHOW = 'tick-tock-show'
const CLASS_NAME_TIME_PICKER = 'tick-tock-time-picker'
const CLASS_NAME_TIME_RANGE_PICKER = 'tick-tock-time-range-picker'

const SELECTOR_DATA_TOGGLE = '[data-tick-tock-toggle="time-range-picker"]:not(.tick-tock-disabled):not(:disabled)'
const SELECTOR_DATA_TOGGLE_SHOWN = `${SELECTOR_DATA_TOGGLE}.${CLASS_NAME_SHOW}`

const Default = {
  labels: {},
  allowOvernight: false,
  ariaDescribedBy: null,
  ariaDialogLabel: null,
  ariaEndLabel: null,
  ariaSelectHoursLabel: null,
  ariaSelectMeridiemLabel: null,
  ariaSelectMinutesLabel: null,
  ariaSelectSecondsLabel: null,
  ariaStartLabel: null,
  cancelButton: true,
  cancelButtonClasses: ['tick-tock-button', 'tick-tock-button-sm', 'tick-tock-button-ghost-primary'],
  cleaner: true,
  confirmButton: true,
  confirmButtonClasses: ['tick-tock-button', 'tick-tock-button-sm', 'tick-tock-button-primary'],
  container: false,
  disabled: false,
  endInputId: null,
  endName: null,
  endTime: null,
  format: null,
  hours: null,
  indicator: true,
  inputOnChangeDelay: 750,
  inputReadOnly: false,
  invalid: false,
  locale: 'default',
  maxRange: null,
  minutes: null,
  placeholder: null,
  required: false,
  seconds: null,
  size: null,
  startInputId: null,
  startName: null,
  startTime: null,
  valid: false,
  variant: 'roll'
}

const DefaultType = {
  labels: 'object',
  allowOvernight: 'boolean',
  ariaDescribedBy: '(string|null)',
  ariaDialogLabel: '(string|null)',
  ariaEndLabel: '(string|null)',
  ariaSelectHoursLabel: '(string|null)',
  ariaSelectMeridiemLabel: '(string|null)',
  ariaSelectMinutesLabel: '(string|null)',
  ariaSelectSecondsLabel: '(string|null)',
  ariaStartLabel: '(string|null)',
  cancelButton: '(boolean|string)',
  cancelButtonClasses: '(array|string)',
  cleaner: 'boolean',
  confirmButton: '(boolean|string)',
  confirmButtonClasses: '(array|string)',
  container: '(string|element|boolean)',
  disabled: 'boolean',
  endInputId: '(string|null)',
  endName: '(string|null)',
  endTime: '(date|object|string|null)',
  format: '(string|null)',
  hours: '(array|function|null)',
  indicator: 'boolean',
  inputOnChangeDelay: 'number',
  inputReadOnly: 'boolean',
  invalid: 'boolean',
  locale: 'string',
  maxRange: '(string|object|null)',
  minutes: '(array|function|null)',
  placeholder: '(array|string|null)',
  required: 'boolean',
  seconds: '(array|function|null)',
  size: '(string|null)',
  startInputId: '(string|null)',
  startName: '(string|null)',
  startTime: '(date|object|string|null)',
  valid: 'boolean',
  variant: 'string'
}

const sameTime = (a, b) => (a?.toString() ?? null) === (b?.toString() ?? null)

// Seconds from the start to the end; with allowOvernight an earlier end is on the next day.
const SECONDS_PER_DAY = 86_400
const rangeSeconds = (start, end) => (end.toSecondOfDay() - start.toSecondOfDay() + SECONDS_PER_DAY) % SECONDS_PER_DAY

/**
 * Class definition
 */

class TimeRangePicker extends PickerComponent {
  constructor(element, config) {
    super(element, config)
    this._session = null
    this._resetValue = { start: this._config.startTime, end: this._config.endTime }
    const prefill = this._readPrefill()
    if (prefill) {
      this._resetValue = { start: prefill.start, end: prefill.end }
    }
    this._renderView(this._config, this._resetValue)
    this._invalidPrefill = prefill?.invalid ? prefill.texts : null
    this._showInvalidPrefill()
    this._initializeValidity()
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
    this._applyTimes(null, null)
    return true
  }

  reset() {
    if (!this._element || this._rendering) {
      return false
    }
    this._validateReset()
    this._discardInput()
    this._applyTimes(this._resetValue.start, this._resetValue.end)
    this._showInvalidPrefill()
    return true
  }

  update(config = {}) {
    if (!this._element || this._rendering || this._action) {
      return false
    }
    const hasStart = Object.hasOwn(config, 'startTime')
    const hasEnd = Object.hasOwn(config, 'endTime')
    const candidate = this._getUpdatedConfig({ startTime: this._startTime, endTime: this._endTime, ...config })
    const session = !hasStart && !hasEnd && this._session && this._isRangeAllowed(this._session.start, this._session.end, candidate) ?
      { ...this._session } : null
    const previous = [this._startTime, this._endTime]
    this._renderView(candidate, { start: candidate.startTime, end: candidate.endTime })
    if (hasStart || hasEnd) {
      this._invalidPrefill = null
    }
    if (hasStart) {
      this._resetValue.start = this._startTime
    }
    if (hasEnd) {
      this._resetValue.end = this._endTime
    }
    this._session = this._isShown() ? session ?? this._captureSelection() : null
    for (const [index, time] of [this._startTime, this._endTime].entries()) {
      if (this._element && !sameTime(previous[index], time)) {
        this._emitTimeChange(index === 0)
      }
    }
    return true
  }

  // View
  _prepareView(state) {
    this._startTime = state.start
    this._endTime = state.end
    this._startInput = null
    this._endInput = null
    this._indicatorElement = null
    this._togglerElement = null
    this._menu = null
    this._ownTimePickers = []
    this._timePickerStart = null
    this._timePickerEnd = null
    this._inputTimeout = null
    this._syncingChildren = false
  }

  _buildView() {
    this._element.append(this._createInputGroup())
    const dropdown = document.createElement('div')
    dropdown.classList.add(CLASS_NAME_DROPDOWN)
    dropdown.id = `${this._uid}-popup`
    dropdown.append(this._createBody(), this._createFooter())
    this._element.append(dropdown)
    this._menu = dropdown
    createFeedback(this)
  }

  _bindView() {
    bindInputAccessibility(this)
    this._bindInteraction()
    this._addEventListeners()
    this._focustrap = new FocusTrap({
      additionalElement: this._config.container ? this._menu : null,
      autofocus: false,
      trapFocus: false,
      returnFocus: true,
      trapElement: this._element
    })
    this._listen(window, EVENT_RESIZE, () => this._resizePopup())
    this._scope.listenNative(window.visualViewport, 'resize', () => this._resizePopup())
  }

  _disposeChildren() {
    for (const picker of this._ownTimePickers || []) {
      picker.dispose()
    }
  }

  _applyHostState() {
    this._hostState.className(CLASS_NAME_TIME_PICKER, true)
    this._hostState.className(CLASS_NAME_TIME_RANGE_PICKER, true)
    this._hostState.className(this._config.size && `tick-tock-time-picker-${this._config.size}`, true)
    this._hostState.className(CLASS_NAME_DISABLED, this._config.disabled)
    this._hostState.className(CLASS_NAME_IS_INVALID, this._config.invalid)
    this._hostState.className(CLASS_NAME_IS_VALID, this._config.valid)
    this._hostState.attribute('data-tick-tock-toggle', NAME)
    this._setShown(false)
  }

  _createInputGroup() {
    const group = document.createElement('div')
    group.classList.add(CLASS_NAME_INPUT_GROUP)
    group.setAttribute('data-tick-tock-range', 'true')
    const placeholders = this._getPlaceholder()
    const id = this._element.id || this._uid
    this._startInput = this._createInput(this._inputName(true), placeholders[0], this._formatTime(this._startTime))
    this._startInput.id = this._config.startInputId ?? `${id}-start-time`
    this._endInput = this._createInput(this._inputName(false), placeholders[1], this._formatTime(this._endTime))
    this._endInput.id = this._config.endInputId ?? `${id}-end-time`
    const separator = document.createElement('span')
    separator.classList.add(CLASS_NAME_SEPARATOR)
    separator.setAttribute('aria-hidden', 'true')
    separator.textContent = '–'
    group.append(this._startInput, separator, this._endInput)
    if (this._config.indicator) {
      this._indicatorElement = createIconButton(CLASS_NAME_INDICATOR, this._label('openTimeRange'), this._config.disabled)
      group.append(this._indicatorElement)
    }
    if (this._config.cleaner) {
      const cleaner = createIconButton(CLASS_NAME_CLEANER, this._label('clearTimeRange'), this._config.disabled)
      this._listen(cleaner, EVENT_CLICK, event => {
        event.stopPropagation()
        this.clear()
      })
      group.append(cleaner)
    }
    this._togglerElement = group
    return group
  }

  // An adopted input keeps its own name (#11): no name is derived from the host id.
  _inputName(start) {
    const name = this._config[start ? 'startName' : 'endName']
    if (name || !this._element.id || this._adopted[start ? 0 : 1]) {
      return name
    }
    return `time-range-picker-${start ? 'start' : 'end'}-time-${this._element.id}`
  }

  _createInput(name, placeholder, value) {
    const input = document.createElement('input')
    input.classList.add(CLASS_NAME_INPUT)
    input.autocomplete = 'off'
    input.disabled = this._config.disabled
    input.placeholder = placeholder
    input.readOnly = this._config.inputReadOnly
    input.required = this._config.required
    input.type = 'text'
    input.value = value
    input.defaultValue = value
    if (name) {
      input.name = name
    }
    return input
  }

  _getPlaceholder() {
    const placeholder = typeof this._config.placeholder === 'string' ? this._config.placeholder.split(',') : this._config.placeholder ?? []
    return [placeholder[0] ?? this._label('startTime'), placeholder[1] ?? this._label('endTime')]
  }

  // Two inline TimePickers in the "From" and "To" groups.
  _createBody() {
    const body = document.createElement('div')
    body.classList.add(CLASS_NAME_BODY)
    for (const start of [true, false]) {
      const group = document.createElement('div')
      group.classList.add(CLASS_NAME_GROUP)
      group.setAttribute('role', 'group')
      const caption = document.createElement('div')
      caption.classList.add(CLASS_NAME_GROUP_LABEL)
      caption.id = `${this._uid}-${start ? 'from' : 'to'}`
      caption.textContent = this._label(start ? 'from' : 'to')
      group.setAttribute('aria-labelledby', caption.id)
      const host = document.createElement('div')
      group.append(caption, host)
      body.append(group)
      const picker = new TimePicker(host, this._getTimePickerConfig(start))
      this._ownTimePickers.push(picker)
      if (start) this._timePickerStart = picker
      else this._timePickerEnd = picker
      this._listen(host, EVENT_TIME_PICKER_CHANGE, event => {
        event.stopPropagation()
        if (!this._syncingChildren) this._changeTime(start, event.plain)
      })
    }
    return body
  }

  _createFooter() {
    const footer = document.createElement('div')
    footer.classList.add(CLASS_NAME_FOOTER)
    for (const [option, key, classes, action] of [
      ['cancelButton', 'cancel', 'cancelButtonClasses', () => this.cancel()],
      ['confirmButton', 'confirm', 'confirmButtonClasses', () => this.confirm()]
    ]) {
      if (!this._config[option]) {
        continue
      }
      const button = document.createElement('button')
      button.type = 'button'
      button.classList.add(...this._getButtonClasses(this._config[classes]))
      button.textContent = this._buttonText(option, key)
      this._listen(button, EVENT_CLICK, action)
      footer.append(button)
    }
    return footer
  }

  _getButtonClasses(classes) {
    return typeof classes === 'string' ? classes.split(' ') : classes
  }

  // The "To" clock offers only the times allowed after the start (#16).
  _getTimePickerConfig(start) {
    const config = this._config
    return {
      ariaSelectHoursLabel: config.ariaSelectHoursLabel,
      ariaSelectMeridiemLabel: config.ariaSelectMeridiemLabel,
      ariaSelectMinutesLabel: config.ariaSelectMinutesLabel,
      ariaSelectSecondsLabel: config.ariaSelectSecondsLabel,
      disabled: config.disabled,
      format: this._getFormat(),
      hours: config.hours,
      labels: config.labels,
      locale: config.locale,
      minutes: config.minutes,
      seconds: config.seconds,
      time: start ? this._startTime : this._endTime,
      type: 'inline',
      variant: config.variant,
      _isTimeAllowed: start ? null : time => this._isRangeAllowed(this._startTime, time)
    }
  }

  _addEventListeners() {
    this._listen(this._indicatorElement, EVENT_CLICK, event => {
      if (!this._config.disabled) {
        this.toggle()
        if (this._isShown() && event.detail === 0) this._focusSelection()
      }
    })
    this._listen(this._togglerElement, EVENT_CLICK, event => {
      if (!this._config.disabled && event.target !== this._indicatorElement) {
        this.show()
      }
    })
    for (const input of this._inputs()) {
      this._listen(input, EVENT_INPUT, () => this._scheduleInput())
    }
  }

  _createPopper() {
    if (typeof Popper === 'undefined') {
      throw new TypeError('tick-tock\'s time range picker require Popper (https://popper.js.org)')
    }
    this._popper = Popper.createPopper(this._togglerElement, this._menu, {
      modifiers: [
        { name: 'preventOverflow', options: { boundary: 'clippingParents' } },
        { name: 'offset', options: { offset: [0, 2] } }
      ],
      placement: (this._rendering ? this._direction === 'rtl' : isRTL(this._element)) ? 'bottom-end' : 'bottom-start'
    })
  }

  // Picker contract
  _isPopup() { return true }
  _hasFooter() { return true }
  _focusInput() { this._startInput?.focus() }
  _inputs() { return [this._startInput, this._endInput].filter(Boolean) }
  _inputLabelKey(index) { return index ? 'endTime' : 'startTime' }
  _dialogLabelKey() { return 'openTimeRange' }
  _formatExample() { return this._formatTime(new PlainTime(17, 45, 30)) }
  _focusSelection() { this._timePickerStart?._focusSelection() }
  _validateForForm() { return this._validateInputs() }

  _setInput(index, input) {
    if (index === 0) this._startInput = input
    else this._endInput = input
  }

  _validateReset() {
    if (!this._isRangeAllowed(this._resetValue.start, this._resetValue.end)) {
      throw new RangeError('The configured reset values violate current time constraints.')
    }
  }

  // Defaults from the original attributes of the adopted inputs (#11).
  _inputDefaults() {
    const [start, end] = this._adoptedAttributes()
    const present = [start, end].filter(Boolean)
    if (!present.length) {
      return {}
    }
    const has = name => present.some(attributes => name in attributes)
    return {
      ...(start && { startName: start.name ?? null, startInputId: start.id ?? null, ariaStartLabel: start['aria-label'] ?? null }),
      ...(end && { endName: end.name ?? null, endInputId: end.id ?? null, ariaEndLabel: end['aria-label'] ?? null }),
      ...(present.some(attributes => attributes.placeholder) && { placeholder: [start?.placeholder ?? null, end?.placeholder ?? null] }),
      ariaDescribedBy: start?.['aria-describedby'] ?? null,
      disabled: has('disabled'),
      inputReadOnly: has('readonly'),
      required: has('required')
    }
  }

  // The values written by the server in the adopted inputs (#11), read with the format.
  _readPrefill() {
    const texts = this._adoptedTexts()
    if (!texts.some(Boolean)) {
      return null
    }
    const configured = [this._resetValue.start, this._resetValue.end]
    const values = texts.map((text, index) => text === null ? configured[index] : this._parseTime(text))
    const valid = texts.every((text, index) => text === null || values[index] !== null) && this._isRangeAllowed(values[0], values[1])
    if (!valid) {
      this._warnInvalidPrefill(texts)
      return { start: null, end: null, texts, invalid: true }
    }
    return { start: values[0], end: values[1], texts, invalid: false }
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

  // Values
  _getFormat() {
    return this._config.format ?? getTimeFormatOfLayout(this._config._timeLayout)
  }

  _formatTime(time) {
    return time ? formatValue(time, this._getFormat(), this._config.locale) : ''
  }

  // Typed text is accepted only in the format (#14); hidden units keep the previous value.
  _parseTime(text, previous = null) {
    const plain = typeof text === 'string' && text.trim() ? parseValue(text, this._getFormat(), this._config.locale) : null
    if (!plain || !previous) {
      return plain
    }
    const { minutes, seconds } = this._config._timeLayout
    return new PlainTime(plain.hour, minutes ? plain.minute : previous.minute, seconds ? plain.second : previous.second)
  }

  /**
   * Both times are offered and, without allowOvernight, the end does not precede the
   * start. With allowOvernight an earlier end belongs to the next day.
   */
  _isRangeAllowed(start, end, config = this._config) {
    return isTimeValueAllowed(start, config) && isTimeValueAllowed(end, config) &&
      (config.allowOvernight || !start || !end || PlainTime.compare(start, end) <= 0) && !this._isTooLong(start, end, config)
  }

  // A range longer than maxRange (#21), measured from the start to the end.
  _isTooLong(start, end, config = this._config) {
    return Boolean(config.maxRange && start && end) && (config.allowOvernight || PlainTime.compare(start, end) <= 0) &&
      rangeSeconds(start, end) > config.maxRange.toSecondOfDay()
  }

  // Both times are allowed on their own and only their order is wrong (GH-14): never with
  // allowOvernight, where an earlier end is on the next day.
  _isReversed(start, end) {
    return Boolean(!this._config.allowOvernight && start && end) && PlainTime.compare(start, end) > 0 &&
      isTimeValueAllowed(start, this._config) && isTimeValueAllowed(end, this._config)
  }

  // An end earlier than the start (allowOvernight) is on the next day; equal times are a null range.
  _isOvernight() {
    return Boolean(this._config.allowOvernight && this._startTime && this._endTime && PlainTime.compare(this._endTime, this._startTime) < 0)
  }

  _describeTime(time) {
    return { date: timeToDate(time), value: this._formatTime(time), technicalValue: time?.toString() ?? null, plain: time }
  }

  _selectionPayload() {
    return { start: this._describeTime(this._startTime), end: this._describeTime(this._endTime), overnight: this._isOvernight() }
  }

  _captureSelection() {
    return { start: this._startTime, end: this._endTime }
  }

  _restoreSelection(snapshot) {
    this._applyTimes(snapshot.start, snapshot.end)
  }

  _discardInput() {
    this._scope.clearTimeout(this._inputTimeout)
    this._inputTimeout = null
  }

  _scheduleInput() {
    this._discardInput()
    this._validateInputs()
    this._inputTimeout = this._scope.timeout(() => {
      this._inputTimeout = null
      const state = this._getInputState()
      if (state.acceptable) {
        this._applyTimes(state.start, state.end)
      }
    }, this._config.inputOnChangeDelay)
  }

  _getInputState() {
    const inputs = this._inputs()
    const times = inputs.map((input, index) => this._parseTime(input.value, index ? this._endTime : this._startTime))
    const unreadable = inputs.map((input, index) => Boolean(input.value.trim()) && times[index] === null)
    return { inputs, start: times[0], end: times[1], unreadable,
      acceptable: !unreadable.some(Boolean) && this._isRangeAllowed(times[0], times[1]) }
  }

  // The same rules of the DateRangePicker (#19): the format example on an unreadable field,
  // the constraint message on every field for a readable value that is not allowed.
  _validateInputs() {
    const state = this._getInputState()
    const errors = this._fieldErrors(state)
    showValidation(this, errors)
    this._element.classList.toggle(CLASS_NAME_IS_INVALID, errors.some(Boolean))
    this._element.classList.toggle(CLASS_NAME_IS_VALID, !errors.some(Boolean))
    return state.acceptable
  }

  // The reason (GH-15) and the message of each field, or null.
  _fieldErrors(state) {
    const values = [state.start, state.end]
    const incomplete = Boolean(state.start) !== Boolean(state.end)
    const readable = !state.unreadable.some(Boolean)
    return state.inputs.map((input, index) => this._config.disabled ? null :
      state.unreadable[index] ? { reason: 'unreadable', message: this._formatMessage('invalidTime') } :
        readable && !state.acceptable ? this._rejection(state.start, state.end) :
          !values[index] && this._config.required ? { reason: 'required', message: this._label('requiredTime') } :
            incomplete && !values[index] ? { reason: 'incomplete', message: this._label('incompleteTimeRange') } : null)
  }

  _isPending(state) {
    return state.acceptable && (!sameTime(state.start, this._startTime) || !sameTime(state.end, this._endTime))
  }

  // Why readable times are not accepted: the length (#21), the order alone (GH-14) or the
  // times offered.
  _rejection(start, end) {
    if (this._isTooLong(start, end)) {
      const max = this._config.maxRange
      const duration = formatDuration(this._config.locale, [['hour', max.hour], ['minute', max.minute], ['second', max.second]])
      return { reason: 'tooLong', message: this._label('rangeTooLong').replace('{max}', duration) }
    }
    return this._isReversed(start, end) ? { reason: 'reversed', message: this._label('timeRangeReversed') } :
      { reason: 'unavailable', message: this._label('unavailableTime') }
  }

  // OK and submit adopt the pending text; an optional range is confirmed only complete or empty.
  _flushInput(requireValid) {
    this._discardInput()
    const state = this._getInputState()
    if (!this._validateInputs()) {
      return false
    }
    this._applyTimes(state.start, state.end)
    if (!this._element) {
      return false
    }
    if (requireValid && Boolean(state.start) !== Boolean(state.end)) {
      const missing = state.start ? this._endInput : this._startInput
      missing.setCustomValidity(this._label('incompleteTimeRange'))
      return false
    }
    return !requireValid || state.inputs.every(input => input.validity.valid)
  }

  _syncView() {
    this._syncChildren()
  }

  // Updates the clocks with the current values; `source` is the clock whose change is
  // being handled, which already shows its value and is not rebuilt inside its event.
  _syncChildren(source = null) {
    this._syncingChildren = true
    try {
      for (const [start, picker] of [[true, this._timePickerStart], [false, this._timePickerEnd]]) {
        if (this._element && picker?._element && picker !== source) {
          picker.update(this._getTimePickerConfig(start))
        }
      }
    } finally {
      if (this._element) this._syncingChildren = false
    }
  }

  // A new start after the end, without allowOvernight, empties the end (#16).
  _changeTime(start, time) {
    const source = start ? this._timePickerStart : this._timePickerEnd
    if (start) {
      this._applyTimes(time, this._endTime && !this._isRangeAllowed(time, this._endTime) ? null : this._endTime, source)
    } else {
      this._applyTimes(this._startTime, time, source)
    }
  }

  _applyTimes(start, end, source = null) {
    if (!this._isRangeAllowed(start, end)) {
      return false
    }
    const changed = [!sameTime(this._startTime, start), !sameTime(this._endTime, end)]
    this._startTime = start
    this._endTime = end
    this._startInput.value = this._formatTime(start)
    this._endInput.value = this._formatTime(end)
    this._validateInputs()
    this._syncChildren(source)
    for (const [index, value] of changed.entries()) {
      if (this._element && value) {
        this._emitTimeChange(index === 0)
      }
    }
    return true
  }

  _emitTimeChange(start) {
    const input = start ? this._startInput : this._endInput
    input.dispatchEvent(new Event('change', { bubbles: true }))
    if (this._element) {
      EventHandler.trigger(this._eventTarget(), start ? EVENT_START_TIME_CHANGE : EVENT_END_TIME_CHANGE, {
        ...this._describeTime(start ? this._startTime : this._endTime),
        overnight: this._isOvernight()
      })
    }
  }

  // Configuration
  _configAfterMerge(config) {
    if (config.container === true) {
      config.container = document.body
    }
    if (typeof config.container === 'object' || typeof config.container === 'string') {
      config.container = getElement(config.container) || false
    }
    return config
  }

  _validateConfig(config) {
    new Intl.DateTimeFormat(config.locale)
    if (!['roll', 'select'].includes(config.variant)) {
      throw new RangeError('Invalid time range picker variant.')
    }
    if (config.format !== null && config.format !== undefined && compileFormat(config.format).kind !== 'time') {
      throw new RangeError(`Format "${config.format}" does not describe a time.`)
    }
    const result = validateTimeOptions(validateLabels(config))
    for (const key of ['startTime', 'endTime']) {
      const time = normalizeTimeValue(result[key])
      if (time === undefined) {
        throw new RangeError(`Invalid ${key}: use the technical format H:i:s.`)
      }
      result[key] = time
    }
    // maxRange (#21): a duration longer than zero in the technical format H:i:s.
    if (result.maxRange !== null && result.maxRange !== undefined) {
      const max = typeof result.maxRange === 'string' || result.maxRange instanceof PlainTime ? PlainTime.tryFrom(result.maxRange) : null
      if (!max || max.toSecondOfDay() === 0) {
        throw new TypeError('maxRange must be null or a duration longer than zero in the technical format H:i:s.')
      }
      result.maxRange = max
    }
    if (!this._isRangeAllowed(result.startTime, result.endTime, result)) {
      throw new RangeError('The configured times violate the time constraints.')
    }
    return result
  }

  // Static
  static clearMenus(event) {
    if (event.button === RIGHT_MOUSE_BUTTON || (event.type === 'keyup' && event.key !== TAB_KEY)) {
      return
    }
    for (const toggle of SelectorEngine.find(SELECTOR_DATA_TOGGLE_SHOWN)) {
      const context = TimeRangePicker.getInstance(toggle)
      if (!context) {
        continue
      }
      const composedPath = event.composedPath()
      if (composedPath.includes(context._element) || composedPath.includes(context._menu)) {
        continue
      }
      context._dismiss('outside', event)
    }
  }
}

registerComponent(TimeRangePicker)

export default TimeRangePicker

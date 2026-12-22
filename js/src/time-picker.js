import { validateLabels } from './util/labels.js'
import { bindInputAccessibility, createFeedback, createIconButton, showValidation } from './util/picker-accessibility.js'
import { PlainTime } from './util/plain-date.js'
import * as Popper from '@popperjs/core'
import PickerComponent from './picker-component.js'
import EventHandler from './dom/event-handler.js'
import { registerComponent } from './data-api.js'
import Manipulator from './dom/manipulator.js'
import SelectorEngine from './dom/selector-engine.js'
import {
  getElement, getNextActiveElement, isRTL
} from './util/index.js'
import FocusTrap from './util/focustrap.js'
import {
  convert12hTo24h,
  convert24hTo12h,
  getFirstOfferedTime,
  getTimeOptionLabels,
  isTimeValueAllowed,
  normalizeTimeValue,
  timeToDate,
  validateTimeOptions
} from './util/time.js'
import { compileFormat, formatValue, getTimeFormatOfLayout, parseValue } from './util/format.js'

/**
 * Constants
 */

const NAME = 'time-picker'
const DATA_KEY = `tick-tock.${NAME}`
const EVENT_KEY = `.${DATA_KEY}`

const END_KEY = 'End'
const ENTER_KEY = 'Enter'
const HOME_KEY = 'Home'
const SPACE_KEY = 'Space'
const TAB_KEY = 'Tab'
const ARROW_UP_KEY = 'ArrowUp'
const ARROW_DOWN_KEY = 'ArrowDown'
const ARROW_LEFT_KEY = 'ArrowLeft'
const ARROW_RIGHT_KEY = 'ArrowRight'
const RIGHT_MOUSE_BUTTON = 2

const EVENT_CLICK = `click${EVENT_KEY}`
const EVENT_FOCUSOUT = `focusout${EVENT_KEY}`
const EVENT_INPUT = `input${EVENT_KEY}`
const EVENT_KEYDOWN = `keydown${EVENT_KEY}`
const EVENT_TIME_CHANGE = `timeChange${EVENT_KEY}`

const CLASS_NAME_BODY = 'tick-tock-time-picker-body'
const CLASS_NAME_CLEANER = 'tick-tock-time-picker-cleaner'
const CLASS_NAME_DISABLED = 'tick-tock-disabled'
const CLASS_NAME_DROPDOWN = 'tick-tock-time-picker-dropdown'
const CLASS_NAME_FOOTER = 'tick-tock-time-picker-footer'
const CLASS_NAME_INDICATOR = 'tick-tock-time-picker-indicator'
const CLASS_NAME_INLINE_ICON = 'tick-tock-time-picker-inline-icon'
const CLASS_NAME_INLINE_SELECT = 'tick-tock-time-picker-inline-select'
const CLASS_NAME_INPUT = 'tick-tock-time-picker-input'
const CLASS_NAME_INPUT_GROUP = 'tick-tock-time-picker-input-group'
const CLASS_NAME_IS_INVALID = 'tick-tock-is-invalid'
const CLASS_NAME_IS_VALID = 'tick-tock-is-valid'
const CLASS_NAME_ROLL = 'tick-tock-time-picker-roll'
const CLASS_NAME_ROLL_COL = 'tick-tock-time-picker-roll-col'
const CLASS_NAME_ROLL_CELL = 'tick-tock-time-picker-roll-cell'
const CLASS_NAME_SELECTED = 'tick-tock-selected'
const CLASS_NAME_SHOW = 'tick-tock-show'
const CLASS_NAME_TIME_PICKER = 'tick-tock-time-picker'

const SELECTOR_DATA_TOGGLE =
  '[data-tick-tock-toggle="time-picker"]:not(.tick-tock-disabled):not(:disabled)'
const SELECTOR_DATA_TOGGLE_SHOWN = `${SELECTOR_DATA_TOGGLE}.${CLASS_NAME_SHOW}`
const SELECTOR_ROLL_CELL = '.tick-tock-time-picker-roll-cell'
const SELECTOR_ROLL_CELL_FOCUSABLE = '.tick-tock-time-picker-roll-cell[tabindex="0"]'
const SELECTOR_ROLL_COL = '.tick-tock-time-picker-roll-col'

const Default = {
  labels: {},
  ariaLabel: null,
  ariaDialogLabel: null,
  ariaDescribedBy: null,
  inputId: null,

  ariaSelectHoursLabel: null,
  ariaSelectMeridiemLabel: null,
  ariaSelectMinutesLabel: null,
  ariaSelectSecondsLabel: null,
  cancelButton: true,
  cancelButtonClasses: ['tick-tock-button', 'tick-tock-button-sm', 'tick-tock-button-ghost-primary'],
  cleaner: true,
  confirmButton: true,
  confirmButtonClasses: ['tick-tock-button', 'tick-tock-button-sm', 'tick-tock-button-primary'],
  container: false,
  disabled: false,
  footer: true,
  format: null,
  hours: null,
  indicator: true,
  inputOnChangeDelay: 750,
  inputReadOnly: false,
  invalid: false,
  locale: 'default',
  minutes: null,
  name: null,
  placeholder: null,
  required: false,
  seconds: null,
  size: null,
  time: null,
  type: 'dropdown',
  valid: false,
  variant: 'roll'
}

const DefaultType = {
  labels: 'object',
  ariaLabel: '(string|null)',
  ariaDialogLabel: '(string|null)',
  ariaDescribedBy: '(string|null)',
  inputId: '(string|null)',

  ariaSelectHoursLabel: '(string|null)',
  ariaSelectMeridiemLabel: '(string|null)',
  ariaSelectMinutesLabel: '(string|null)',
  ariaSelectSecondsLabel: '(string|null)',
  cancelButton: '(boolean|string)',
  cancelButtonClasses: '(array|string)',
  cleaner: 'boolean',
  confirmButton: '(boolean|string)',
  confirmButtonClasses: '(array|string)',
  container: '(string|element|boolean)',
  disabled: 'boolean',
  footer: 'boolean',
  format: '(string|null)',
  hours: '(array|function|null)',
  indicator: 'boolean',
  inputOnChangeDelay: 'number',
  inputReadOnly: 'boolean',
  invalid: 'boolean',
  locale: 'string',
  minutes: '(array|function|null)',
  name: '(string|null)',
  placeholder: '(string|null)',
  required: 'boolean',
  seconds: '(array|function|null)',
  size: '(string|null)',
  time: '(date|object|string|null)',
  type: 'string',
  valid: 'boolean',
  variant: 'string'
}

const meridiemOf = time => time && time.hour >= 12 ? 'pm' : 'am'
const sameTime = (a, b) => (a?.toString() ?? null) === (b?.toString() ?? null)


/**
 * Class definition
 */

class TimePicker extends PickerComponent {
  constructor(element, config) {
    super(element, config)
    this._session = null
    this._resetValue = this._config.time
    // The value written by the server in an adopted input (#11) takes precedence over
    // `time` and becomes the reset baseline; a text that cannot be read leaves the value
    // empty and the field invalid, with a warning in the console.
    const [text] = this._adoptedTexts()
    const prefill = text === null ? undefined : this._parseTime(text)
    const invalid = prefill === null || (prefill && !isTimeValueAllowed(prefill, this._config))
    if (invalid) {
      this._warnInvalidPrefill([text])
    }
    if (text !== null) {
      this._resetValue = invalid ? null : prefill
    }
    this._renderView(this._config, { time: this._resetValue })
    this._invalidPrefill = invalid ? text : null
    this._showInvalidPrefill()
    this._initializeValidity()
  }

  _showInvalidPrefill() {
    if (this._invalidPrefill !== null && this._input) {
      this._input.value = this._invalidPrefill
      this._validateInput()
    }
  }

  // Defaults from the original attributes of an adopted input (#11).
  _inputDefaults() {
    const [attributes] = this._adoptedAttributes()
    return attributes ? {
      name: attributes.name ?? null,
      inputId: attributes.id ?? null,
      placeholder: attributes.placeholder ?? null,
      ariaLabel: attributes['aria-label'] ?? null,
      ariaDescribedBy: attributes['aria-describedby'] ?? null,
      disabled: 'disabled' in attributes,
      inputReadOnly: 'readonly' in attributes,
      required: 'required' in attributes
    } : {}
  }

  _setInput(index, input) {
    this._input = input
  }

  _prepareView(state) {
    this._time = state.time
    this._ampm = meridiemOf(this._time)
    this._indicatorElement = null
    this._input = null
    this._menu = null
    this._timePickerBody = null
    this._inputTimeout = null
    this._togglerElement = null
    this._localizedTimePartials = getTimeOptionLabels(this._config)
  }

  _buildView() {
    this._createTimePicker()
    this._createTimePickerSelection()
    createFeedback(this)
  }

  _bindView() {
    bindInputAccessibility(this)
    this._bindInteraction()
    this._addEventListeners()
    this._focustrap = this._initializeFocusTrap()
    this._syncView()
    this._timePickerBody.setAttribute('role', 'group')
    this._timePickerBody.setAttribute('aria-label', this._config.ariaLabel ?? this._label('time'))
    if (this._isPopup()) {
      this._listen(window, `resize${EVENT_KEY}`, () => this._resizePopup())
      this._scope.listenNative(window.visualViewport, 'resize', () => this._resizePopup())
    }
  }

  _applyHostState() {
    this._hostState.className(CLASS_NAME_TIME_PICKER, true)
    this._hostState.className(this._config.size && `tick-tock-time-picker-${this._config.size}`, true)
    this._hostState.className(CLASS_NAME_DISABLED, this._config.disabled)
    this._hostState.className(CLASS_NAME_IS_INVALID, this._config.invalid)
    this._hostState.className(CLASS_NAME_IS_VALID, this._config.valid)
    this._hostState.attribute('data-tick-tock-toggle', this.constructor.NAME)
    this._setShown(false)
  }

  _isPopup() {
    return this._config.type === 'dropdown'
  }

  _hasFooter() {
    return this._isPopup() && this._config.footer
  }

  _focusInput() {
    if (this._isPopup()) this._input?.focus()
    else this._focusSelection()
  }

  _inputs() { return this._input ? [this._input] : [] }
  _inputLabelKey() { return 'time' }
  _dialogLabelKey() { return 'openTime' }
  _formatExample() { return formatValue(new PlainTime(17, 45, 30), this._getFormat(), this._config.locale) }

  // The display format (#14): the `format` option or the default with the visible units.
  _getFormat() {
    return this._config.format ?? getTimeFormatOfLayout(this._config._timeLayout)
  }
  _focusSelection() {
    this._timePickerBody.querySelector('[tabindex="0"], select')?.focus()
  }
  _validateForForm() { return this._validateInput() }
  _validateReset() {
    if (!isTimeValueAllowed(this._resetValue, this._config)) {
      throw new RangeError('The configured reset value violates current time constraints.')
    }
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
    this._applyTime(null)
    return true
  }

  reset() {
    if (!this._element || this._rendering) {
      return false
    }
    this._validateReset()
    this._discardInput()
    this._applyTime(this._resetValue)
    this._showInvalidPrefill()
    return true
  }

  update(config = {}) {
    if (!this._element || this._rendering || this._action) {
      return false
    }
    const candidate = this._getUpdatedConfig({ time: this._time, ...config })
    const session = !Object.hasOwn(config, 'time') && this._session && isTimeValueAllowed(this._session.time, candidate) ?
      { time: this._session.time } : null
    const previous = this._time
    this._renderView(candidate, { time: candidate.time })
    if (Object.hasOwn(config, 'time')) {
      this._resetValue = candidate.time
      this._invalidPrefill = null
    }
    this._session = this._isShown() ? session ?? this._captureSelection() : null
    if (!sameTime(previous, this._time)) {
      this._emitChangeEvent(this._time)
    }
    return true
  }

  // Private
  _captureSelection() {
    return { time: this._time }
  }

  _restoreSelection(snapshot) {
    this._applyTime(snapshot.time)
  }

  _selectionPayload() {
    return this._describeTime(this._time)
  }

  _formatTime(time) {
    return formatValue(time, this._getFormat(), this._config.locale)
  }

  // value (the visible text, as submitted), technicalValue (H:i:s), plain (#9) and, for
  // convenience, a new Date with the clock on 1970-01-01.
  _describeTime(time) {
    return { date: timeToDate(time), value: time === null ? '' : this._formatTime(time), technicalValue: time?.toString() ?? null, plain: time }
  }

  _discardInput() {
    this._scope.clearTimeout(this._inputTimeout)
    this._inputTimeout = null
  }

  _flushInput(requireValid) {
    if (!this._input) {
      return true
    }
    this._discardInput()
    if (!this._validateInput()) {
      return false
    }
    this._applyTime(this._parseTime(this._input.value))
    return Boolean(this._element && (!requireValid || this._input.validity.valid))
  }

  _applyTime(time) {
    const changed = !sameTime(this._time, time)
    this._time = time
    this._ampm = meridiemOf(time)
    this._setInputValue(time ?? '')
    this._syncView()
    if (this._input) {
      this._validateInput()
    }
    if (changed) {
      this._emitChangeEvent(time)
    }
  }

  _syncView() {
    this._syncOfferedTimes()
    if (this._config.variant === 'roll') {
      this._setUpRolls(true)
    } else {
      this._setUpSelects()
    }
  }

  _syncOfferedTimes() {
    for (const part of ['hours', 'minutes', 'seconds', 'meridiem']) {
      for (const cell of this._timePickerBody.querySelectorAll(`[data-tick-tock-${part}]`)) {
        const allowed = !this._config.disabled && Boolean(this._candidateTime(part, Manipulator.getDataAttribute(cell, part)))
        cell.setAttribute('aria-disabled', String(!allowed))
      }
      for (const option of this._timePickerBody.querySelectorAll(`select.tick-tock-${part} option`)) {
        option.disabled = this._config.disabled || !this._candidateTime(part, option.value)
      }
    }
  }

  _syncVisibleView() {
    this._syncView()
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

  _moveFocusToNextColumn(event) {
    if (!this._timePickerBody) {
      return
    }

    const { target } = event
    const columnElement = target.parentElement

    const columns = SelectorEngine.find(SELECTOR_ROLL_COL, this._timePickerBody)
    const currentColumnIndex = columns.indexOf(columnElement)

    if (currentColumnIndex < columns.length - 1) {
      const firstFocusableCell = SelectorEngine.findOne(SELECTOR_ROLL_CELL_FOCUSABLE, columns[currentColumnIndex + 1])

      firstFocusableCell?.focus()
    }
  }

  _moveFocusToPreviousColumn(event) {
    if (!this._timePickerBody) {
      return
    }

    const { target } = event
    const columnElement = target.parentElement

    const columns = SelectorEngine.find(SELECTOR_ROLL_COL, this._timePickerBody)
    const currentColumnIndex = columns.indexOf(columnElement)

    if (currentColumnIndex > 0) {
      const firstFocusableCell = SelectorEngine.findOne(SELECTOR_ROLL_CELL_FOCUSABLE, columns[currentColumnIndex - 1])

      firstFocusableCell?.focus()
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

    if (this._config.variant === 'roll') {
      this._listen(this._timePickerBody, `focusin${EVENT_KEY}`, SELECTOR_ROLL_CELL, event => {
        for (const cell of event.target.parentElement.children) cell.tabIndex = cell === event.target ? 0 : -1
      })
      this._listen(this._timePickerBody, EVENT_FOCUSOUT, SELECTOR_ROLL_COL, event => {
        if (!event.delegateTarget.contains(event.relatedTarget)) {
          this._setUpRolls(false)
        }
      })

      this._listen(this._timePickerBody, EVENT_KEYDOWN, SELECTOR_ROLL_CELL, event => {
        if (event.key === ARROW_DOWN_KEY || event.key === ARROW_UP_KEY) {
          event.preventDefault()
          const { key, target } = event
          const items = SelectorEngine.find(SELECTOR_ROLL_CELL, target.parentElement).filter(cell => cell.getAttribute('aria-disabled') !== 'true')

          if (!items.length) {
            return
          }

          const nextElement = getNextActiveElement(items, target, key === ARROW_DOWN_KEY, !items.includes(target))
          if (nextElement) {
            nextElement.focus()
          }

          return
        }

        if (event.key === HOME_KEY || event.key === END_KEY) {
          event.preventDefault()
          const { key, target } = event
          const items = SelectorEngine.find(SELECTOR_ROLL_CELL, target.parentElement).filter(cell => cell.getAttribute('aria-disabled') !== 'true')

          if (!items.length) {
            return
          }

          const index = key === HOME_KEY ? 0 : items.length - 1
          items[index].focus()
          return
        }

        if (event.key === ARROW_LEFT_KEY || event.key === ARROW_RIGHT_KEY) {
          event.preventDefault()
          const { key } = event
          const isRtl = isRTL(this._element)
          const shouldGoLeft = (key === ARROW_LEFT_KEY && !isRtl) || (key === ARROW_RIGHT_KEY && isRtl)
          if (shouldGoLeft) {
            this._moveFocusToPreviousColumn(event)
          } else {
            this._moveFocusToNextColumn(event)
          }
        }
      })
    }

    this._listen(this._input, EVENT_INPUT, () => {
      this._discardInput()
      this._validateInput()
      this._inputTimeout = this._scope.timeout(() => {
        if (!this._validateInput()) {
          return
        }
        this._inputTimeout = null
        this._applyTime(this._parseTime(this._input.value))
      }, this._config.inputOnChangeDelay)
    })

  }

  _createTimePicker() {
    if (this._config.type === 'dropdown') {
      this._element.append(this._createTimePickerInputGroup())

      const dropdownEl = document.createElement('div')
      dropdownEl.classList.add(CLASS_NAME_DROPDOWN)
      dropdownEl.id = `${this._uid}-popup`

      dropdownEl.append(this._createTimePickerBody())
      if (this._config.footer) {
        dropdownEl.append(this._createTimePickerFooter())
      }

      this._element.append(dropdownEl)

      this._menu = dropdownEl
    }

    if (this._config.type === 'inline') {
      this._element.append(this._createTimePickerBody())
      if (this._config.name) {
        // A named inline control keeps one localized native form value. Its visible
        // rolls/selects remain the focus target for constraint-validation feedback.
        const input = document.createElement('select')
        input.hidden = true
        input.className = 'tick-tock-time-picker-value'
        input.name = this._config.name
        input.id = this._config.inputId ?? `${this._element.id || this._uid}-input`
        input.required = this._config.required
        input.disabled = this._config.disabled
        input.append(document.createElement('option'))
        this._input = input
        this._setInputValue(this._time ?? '')
        this._element.append(input)
      }
    }
  }

  _createTimePickerInputGroup() {
    const inputGroupEl = document.createElement('div')
    inputGroupEl.classList.add(CLASS_NAME_INPUT_GROUP)

    const inputEl = document.createElement('input')
    inputEl.classList.add(CLASS_NAME_INPUT)
    inputEl.autocomplete = 'off'
    inputEl.disabled = this._config.disabled
    inputEl.placeholder = this._config.placeholder ?? this._label('time')
    inputEl.readOnly = this._config.inputReadOnly
    inputEl.required = this._config.required
    inputEl.type = 'text'
    inputEl.id = this._config.inputId ?? `${this._element.id || this._uid}-input`

    this._setInputValue(this._time ?? '', inputEl)
    inputEl.defaultValue = inputEl.value

    // An adopted input keeps its own name (#11): no name is derived from the host id.
    if (this._config.name || (this._element.id && !this._adopted[0])) {
      inputEl.name = this._config.name || `time-picker-${this._element.id}`
    }

    inputGroupEl.append(inputEl)

    if (this._config.indicator) {
      const inputGroupIndicatorEl = createIconButton(CLASS_NAME_INDICATOR, this._label('openTime'), this._config.disabled)

      inputGroupEl.append(inputGroupIndicatorEl)

      this._indicatorElement = inputGroupIndicatorEl
    }

    if (this._config.cleaner) {
      const inputGroupCleanerEl = createIconButton(CLASS_NAME_CLEANER, this._label('clearTime'), this._config.disabled)
      this._listen(inputGroupCleanerEl, EVENT_CLICK, event => {
        event.stopPropagation()
        this.clear()
      })

      inputGroupEl.append(inputGroupCleanerEl)
    }

    this._input = inputEl
    this._togglerElement = inputGroupEl

    return inputGroupEl
  }

  _createTimePickerSelection() {
    if (this._config.variant === 'roll') {
      this._createTimePickerRoll()
    }

    if (this._config.variant === 'select') {
      this._createTimePickerInlineSelects()
    }
  }

  _createTimePickerBody() {
    const timePickerBodyEl = document.createElement('div')
    timePickerBodyEl.classList.add(CLASS_NAME_BODY)

    if (this._config.variant === 'roll') {
      timePickerBodyEl.classList.add(CLASS_NAME_ROLL)
      timePickerBodyEl.setAttribute('role', 'group')
    }

    this._timePickerBody = timePickerBodyEl

    return timePickerBodyEl
  }

  _createTimePickerInlineSelect(className, options, ariaLabel) {
    const selectEl = document.createElement('select')
    selectEl.classList.add(CLASS_NAME_INLINE_SELECT, `tick-tock-${className}`)
    selectEl.disabled = this._config.disabled
    selectEl.setAttribute('aria-label', ariaLabel)
    this._listen(selectEl, `change${EVENT_KEY}`, event =>
      this._handleTimeChange(className, event.target.value)
    )

    for (const option of options) {
      const optionEl = document.createElement('option')
      optionEl.value = option.value
      optionEl.innerHTML = option.label

      selectEl.append(optionEl)
    }

    return selectEl
  }

  _createTimePickerInlineSelects() {
    const timeSeparatorEl = document.createElement('div')
    timeSeparatorEl.innerHTML = ':'

    this._timePickerBody.innerHTML = `<span class="${CLASS_NAME_INLINE_ICON}"></span>`
    this._timePickerBody.append(
      this._createTimePickerInlineSelect(
        'hours',
        this._localizedTimePartials.listOfHours,
        this._label('hours', 'ariaSelectHoursLabel')
      )
    )

    if (this._config._timeLayout.minutes) {
      this._timePickerBody.append(
        timeSeparatorEl.cloneNode(true),
        this._createTimePickerInlineSelect(
          'minutes',
          this._localizedTimePartials.listOfMinutes,
          this._label('minutes', 'ariaSelectMinutesLabel')
        )
      )
    }

    if (this._config._timeLayout.seconds) {
      this._timePickerBody.append(
        timeSeparatorEl,
        this._createTimePickerInlineSelect(
          'seconds',
          this._localizedTimePartials.listOfSeconds,
          this._label('seconds', 'ariaSelectSecondsLabel')
        )
      )
    }

    if (this._localizedTimePartials.hour12) {
      this._timePickerBody.append(
        this._createTimePickerInlineSelect(
          'meridiem',
          this._localizedTimePartials.listOfMeridiem,
          this._label('meridiem', 'ariaSelectMeridiemLabel')
        )
      )
    }
  }

  _createTimePickerRoll() {
    this._timePickerBody.append(
      this._createTimePickerRollCol(
        this._localizedTimePartials.listOfHours,
        'hours',
        this._label('hours', 'ariaSelectHoursLabel')
      )
    )

    if (this._config._timeLayout.minutes) {
      this._timePickerBody.append(
        this._createTimePickerRollCol(
          this._localizedTimePartials.listOfMinutes,
          'minutes',
          this._label('minutes', 'ariaSelectMinutesLabel')
        )
      )
    }

    if (this._config._timeLayout.seconds) {
      this._timePickerBody.append(
        this._createTimePickerRollCol(
          this._localizedTimePartials.listOfSeconds,
          'seconds',
          this._label('seconds', 'ariaSelectSecondsLabel')
        )
      )
    }

    if (this._localizedTimePartials.hour12) {
      this._timePickerBody.append(
        this._createTimePickerRollCol(
          this._localizedTimePartials.listOfMeridiem,
          'meridiem',
          this._label('meridiem', 'ariaSelectMeridiemLabel')
        )
      )
    }
  }

  _createTimePickerRollCol(options, part, ariaLabel) {
    const timePickerRollColEl = document.createElement('div')
    timePickerRollColEl.classList.add(CLASS_NAME_ROLL_COL)
    timePickerRollColEl.setAttribute('role', 'listbox')
    timePickerRollColEl.setAttribute('aria-label', ariaLabel)

    for (const [index, option] of options.entries()) {
      const timePickerRollCellEl = document.createElement('div')
      timePickerRollCellEl.classList.add(CLASS_NAME_ROLL_CELL)

      timePickerRollCellEl.setAttribute('role', 'option')
      timePickerRollCellEl.tabIndex = index === 0 ? 0 : -1
      timePickerRollCellEl.setAttribute('aria-label', option.label.toString())
      timePickerRollCellEl.setAttribute('aria-selected', 'false')

      timePickerRollCellEl.innerHTML = option.label
      this._listen(timePickerRollCellEl, EVENT_CLICK, () => {
        this._handleTimeChange(part, option.value)
      })
      this._listen(timePickerRollCellEl, EVENT_KEYDOWN, event => {
        if (event.code === SPACE_KEY || event.key === ENTER_KEY) {
          event.preventDefault()
          this._handleTimeChange(part, option.value)
          this._moveFocusToNextColumn(event)
        }
      })

      Manipulator.setDataAttribute(timePickerRollCellEl, part, option.value)

      timePickerRollColEl.append(timePickerRollCellEl)
    }

    return timePickerRollColEl
  }

  _createTimePickerFooter() {
    const footerEl = document.createElement('div')
    footerEl.classList.add(CLASS_NAME_FOOTER)

    if (this._config.cancelButton) {
      const cancelButtonEl = document.createElement('button')
      cancelButtonEl.classList.add(
        ...this._getButtonClasses(this._config.cancelButtonClasses)
      )
      cancelButtonEl.type = 'button'
      cancelButtonEl.textContent = this._buttonText('cancelButton', 'cancel')
      this._listen(cancelButtonEl, EVENT_CLICK, () => {
        this.cancel()
      })

      footerEl.append(cancelButtonEl)
    }

    if (this._config.confirmButton) {
      const confirmButtonEl = document.createElement('button')
      confirmButtonEl.classList.add(
        ...this._getButtonClasses(this._config.confirmButtonClasses)
      )
      confirmButtonEl.type = 'button'
      confirmButtonEl.textContent = this._buttonText('confirmButton', 'confirm')
      this._listen(confirmButtonEl, EVENT_CLICK, () => {
        this.confirm()
      })

      footerEl.append(confirmButtonEl)
    }

    return footerEl
  }

  // An inline picker without a field has no text to validate: its time is always the value.
  _getInputState() {
    const text = this._input?.value.trim()
    const time = this._input ? this._parseTime(text) : this._time
    const readable = !text || time !== null
    return { time, readable, acceptable: readable && isTimeValueAllowed(time, this._config) }
  }

  _validateInput() {
    const state = this._getInputState()
    const [error] = this._fieldErrors(state)
    showValidation(this, [error])
    this._element.classList.toggle(CLASS_NAME_IS_INVALID, Boolean(error))
    this._element.classList.toggle(CLASS_NAME_IS_VALID, !error)
    return state.acceptable
  }

  // The reason (GH-15) and the message of the field, or null.
  _fieldErrors({ time, readable, acceptable }) {
    if (!this._input || this._config.disabled) {
      return [null]
    }
    return [!readable ? { reason: 'unreadable', message: this._formatMessage('invalidTime') } :
      !acceptable ? { reason: 'unavailable', message: this._label('unavailableTime') } :
        !time && this._config.required ? { reason: 'required', message: this._label('requiredTime') } : null]
  }

  _isPending(state) {
    return state.acceptable && !sameTime(state.time, this._time)
  }

  _emitChangeEvent(time) {
    if (this._input) {
      this._validateInput()
      this._input.dispatchEvent(new Event('change', { bubbles: true }))
    }
    if (!this._element) {
      return
    }
    EventHandler.trigger(this._eventTarget(), EVENT_TIME_CHANGE, this._describeTime(time))
  }

  _setUpRolls(initial = false) {
    for (const cell of SelectorEngine.find('.tick-tock-time-picker-roll-cell', this._timePickerBody)) {
      cell.classList.remove(CLASS_NAME_SELECTED)
      cell.setAttribute('aria-selected', 'false')
      cell.tabIndex = cell === [...cell.parentElement.children].find(option => option.getAttribute('aria-disabled') !== 'true') ? 0 : -1
    }
    const parts = ['hours', 'minutes', 'seconds', 'meridiem']

    for (const part of parts) {
      const partValue = this._getPartOfTime(part)
      if (partValue === null) {
        continue
      }

      const elements = SelectorEngine.find(`[data-tick-tock-${part}]`, this._timePickerBody)
      const selectedElement = elements.find(element =>
        partValue === Manipulator.getDataAttribute(element, part)
      )

      if (selectedElement) {
        this._selectRollElement(selectedElement, initial)
      }
    }
  }

  _selectRollElement(element, initial = false) {
    const { parentElement } = element

    const currentSelected = SelectorEngine.findOne(SELECTOR_ROLL_CELL_FOCUSABLE, parentElement)
    if (currentSelected && currentSelected !== element) {
      currentSelected.classList.remove(CLASS_NAME_SELECTED)
      currentSelected.tabIndex = -1
      currentSelected.setAttribute('aria-selected', 'false')
    }

    element.classList.add(CLASS_NAME_SELECTED)
    element.tabIndex = element.getAttribute('aria-disabled') === 'true' ? -1 : 0
    element.setAttribute('aria-selected', 'true')
    this._scrollTo(parentElement, element, initial)
  }

  _setInputValue(time, input = this._input) {
    if (!input) {
      return
    }
    const value = time instanceof PlainTime ? this._formatTime(time) : time
    if (input.matches('select[hidden]')) {
      input.options[0].value = value
      input.options[0].textContent = value
    }
    input.value = value
  }

  _setUpSelects() {
    for (const part of Array.from(['hours', 'minutes', 'seconds', 'meridiem'])) {
      for (const element of SelectorEngine.find(
        `select.tick-tock-${part}`,
        this._timePickerBody
      )) {
        element.value = this._getPartOfTime(part) ?? ''
      }
    }
  }

  // Typed text is accepted only in the display format (#14). Units hidden by the format
  // keep the previous value (hidden precision); without a value they are zero.
  _parseTime(text) {
    const plain = typeof text === 'string' ? parseValue(text, this._getFormat(), this._config.locale) : null
    if (!plain || !this._time) {
      return plain
    }
    const { minutes, seconds } = this._config._timeLayout
    return new PlainTime(plain.hour, minutes ? plain.minute : this._time.minute, seconds ? plain.second : this._time.second)
  }

  _validateConfig(config) {
    new Intl.DateTimeFormat(config.locale)
    if (!['dropdown', 'inline'].includes(config.type) || !['roll', 'select'].includes(config.variant)) {
      throw new RangeError('Invalid time picker type or variant.')
    }
    if (config.type === 'inline' && this._adopted?.[0]) {
      throw new TypeError('An inline time picker cannot enhance an existing input.')
    }
    if (config.format !== null && config.format !== undefined && compileFormat(config.format).kind !== 'time') {
      throw new RangeError(`Format "${config.format}" does not describe a time.`)
    }
    const result = validateTimeOptions(validateLabels(config))
    const time = normalizeTimeValue(result.time)
    if ((result.time !== null && result.time !== '' && !time) || !isTimeValueAllowed(time, result)) {
      throw new RangeError('Invalid configured time.')
    }
    result.time = time
    return result
  }

  _createPopper() {
    if (typeof Popper === 'undefined') {
      throw new TypeError(
        'tick-tock\'s time picker require Popper (https://popper.js.org)'
      )
    }

    const popperConfig = {
      modifiers: [
        {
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
        }
      ],
      placement: (this._rendering ? this._direction === 'rtl' : isRTL(this._element)) ? 'bottom-end' : 'bottom-start'
    }

    this._popper = Popper.createPopper(
      this._togglerElement,
      this._menu,
      popperConfig
    )
  }

  _getButtonClasses(classes) {
    if (typeof classes === 'string') {
      return classes.split(' ')
    }

    return classes
  }

  _getPartOfTime(part) {
    if (this._time === null) {
      return null
    }
    switch (part) {
      case 'hours': { return this._config._timeLayout.hour12 ? convert24hTo12h(this._time.hour) : this._time.hour }
      case 'minutes': { return this._time.minute }
      case 'seconds': { return this._time.second }
      default: { return meridiemOf(this._time) }
    }
  }

  // The clock after choosing `value` in a column: from the current value or, when empty,
  // from the first offered clock (00:00:00 without filters) in every time zone.
  _candidateTime(part, value) {
    const time = this._time ?? getFirstOfferedTime(this._config)
    if (!time) return null
    let { hour, minute, second } = time
    if (part === 'meridiem') hour = hour % 12 + (value === 'pm' ? 12 : 0)
    if (part === 'hours') hour = this._config._timeLayout.hour12 ? convert12hTo24h(meridiemOf(time), Number(value)) : Number(value)
    if (part === 'minutes') minute = Number(value)
    if (part === 'seconds') second = Number(value)
    const candidate = PlainTime.tryFrom({ hour, minute, second })
    return candidate && isTimeValueAllowed(candidate, this._config) ? candidate : null
  }

  _handleTimeChange = (part, value) => {
    if (!this._element || this._config.disabled || this._input?.matches(':disabled')) return
    const time = this._candidateTime(part, value)
    if (!time) {
      this._setUpSelects()
      return
    }
    this._applyTime(time)
  }

  _scrollTo(parent, children, initial = false) {
    parent.scrollTo({
      top: children.offsetTop,
      behavior: initial ? 'instant' : 'smooth'
    })
  }

  _configAfterMerge(config) {
    if (config.container === 'dropdown' || config.container === 'inline') {
      config.type = config.container
      config.container = false
    }

    if (config.container === true) {
      config.container = document.body
    }

    if (typeof config.container === 'object' || typeof config.container === 'string') {
      config.container = getElement(config.container) || false
    }

    return config
  }

  // Static
  static clearMenus(event) {
    if (
      event.button === RIGHT_MOUSE_BUTTON ||
      (event.type === 'keyup' && event.key !== TAB_KEY)
    ) {
      return
    }

    const openToggles = SelectorEngine.find(SELECTOR_DATA_TOGGLE_SHOWN)

    for (const toggle of openToggles) {
      const context = TimePicker.getInstance(toggle)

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

registerComponent(TimePicker)

export default TimePicker

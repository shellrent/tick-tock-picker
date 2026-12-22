import { moveCalendarFocus } from './util/calendar-navigation.js'
import { label, validateLabels } from './util/labels.js'
import { captureFocus, restoreFocus } from './util/focus-state.js'
import { isDateValueAllowed, isRangeValueAllowed, normalizeCalendarConfig, rangeEndLimit } from './util/value-validation.js'
import BaseComponent from './base-component.js'
import EventHandler from './dom/event-handler.js'
import { registerComponent } from './data-api.js'
import Manipulator from './dom/manipulator.js'
import SelectorEngine from './dom/selector-engine.js'
import { DefaultAllowlist, escapeHtml, sanitizeHtml } from './util/sanitizer.js'
import { getUID, isRTL } from './util/index.js'
import { LEAVING_SELECTOR } from './util/clicked-node.js'
import { PlainDate } from './util/plain-date.js'
import {
  createGroupsInArray,
  formatDay,
  getCalendarDate,
  getMonthDetails,
  getMonthsNames,
  getYears,
  isPeriodDisabled,
  isPeriodInRange,
  isPeriodSelected,
  periodValue,
  startOfPeriod,
  today
} from './util/calendar.js'

/**
 * Constants
 */

const NAME = 'calendar'
const DATA_KEY = `tick-tock.${NAME}`
const EVENT_KEY = `.${DATA_KEY}`
const DATA_API_KEY = '.data-api'

const ENTER_KEY = 'Enter'

const EVENT_BLUR = `blur${EVENT_KEY}`
const EVENT_CALENDAR_DATE_CHANGE = `calendarDateChange${EVENT_KEY}`
const EVENT_CALENDAR_MOUSE_LEAVE = `calendarMouseleave${EVENT_KEY}`
const EVENT_CALENDAR_VIEW_CHANGE = `calendarViewChange${EVENT_KEY}`
const EVENT_CELL_HOVER = `cellHover${EVENT_KEY}`
const EVENT_END_DATE_CHANGE = `endDateChange${EVENT_KEY}`
const EVENT_FOCUS = `focus${EVENT_KEY}`
const EVENT_KEYDOWN = `keydown${EVENT_KEY}`
const EVENT_SELECT_END_CHANGE = `selectEndChange${EVENT_KEY}`
const EVENT_START_DATE_CHANGE = `startDateChange${EVENT_KEY}`
const EVENT_MOUSEENTER = `mouseenter${EVENT_KEY}`
const EVENT_MOUSELEAVE = `mouseleave${EVENT_KEY}`
const EVENT_CLICK_DATA_API = `click${EVENT_KEY}${DATA_API_KEY}`

const CLASS_NAME_CALENDAR_CELL = 'tick-tock-calendar-cell'
const CLASS_NAME_CALENDAR_CELL_INNER = 'tick-tock-calendar-cell-inner'
const CLASS_NAME_CALENDAR_ROW = 'tick-tock-calendar-row'
const CLASS_NAME_CALENDARS = 'tick-tock-calendars'
const CLASS_NAME_SHOW_WEEK_NUMBERS = 'tick-tock-show-week-numbers'

const SELECTOR_BTN_DOUBLE_NEXT = '.tick-tock-button-double-next'
const SELECTOR_BTN_DOUBLE_PREV = '.tick-tock-button-double-prev'
const SELECTOR_BTN_MONTH = '.tick-tock-button-month'
const SELECTOR_BTN_NEXT = '.tick-tock-button-next'
const SELECTOR_BTN_PREV = '.tick-tock-button-prev'
const SELECTOR_BTN_YEAR = '.tick-tock-button-year'
const SELECTOR_CALENDAR = '.tick-tock-calendar'
// The panels of the current view, without the one kept until its click has finished (GH-16).
const SELECTOR_CURRENT_CALENDAR = `${SELECTOR_CALENDAR}:not(${LEAVING_SELECTOR})`
const SELECTOR_CALENDAR_CELL = '.tick-tock-calendar-cell'
const SELECTOR_CALENDAR_CELL_CLICKABLE = `${SELECTOR_CALENDAR_CELL}[data-tick-tock-focusable]`
const SELECTOR_CALENDAR_ROW = '.tick-tock-calendar-row'
const SELECTOR_CALENDAR_ROW_CLICKABLE = `${SELECTOR_CALENDAR_ROW}[data-tick-tock-focusable]`

const Default = {
  allowDisabledInRange: false,
  allowList: DefaultAllowlist,
  ariaNavNextMonthLabel: null,
  ariaNavNextYearLabel: null,
  ariaNavPrevMonthLabel: null,
  ariaNavPrevYearLabel: null,
  calendarDate: null,
  calendars: 1,
  dayFormat: 'numeric',
  disabledDates: null,
  endDate: null,
  firstDayOfWeek: 1,
  locale: 'default',
  labels: {},
  maxDate: null,
  maxRange: null,
  minDate: null,
  monthFormat: 'short',
  range: false,
  renderDayCell: null,
  renderMonthCell: null,
  renderQuarterCell: null,
  renderYearCell: null,
  sanitize: true,
  sanitizeFn: null,
  selectAdjacementDays: false,
  selectEndDate: false,
  selectionType: 'day',
  showAdjacementDays: true,
  showWeekNumber: false,
  startDate: null,
  weekdayFormat: 2,
  weekNumbersLabel: null,
  yearFormat: 'numeric'
}

const DefaultType = {
  allowDisabledInRange: 'boolean',
  allowList: 'object',
  ariaNavNextMonthLabel: '(string|null)',
  ariaNavNextYearLabel: '(string|null)',
  ariaNavPrevMonthLabel: '(string|null)',
  ariaNavPrevYearLabel: '(string|null)',
  calendarDate: '(date|object|string|null)',
  calendars: 'number',
  dayFormat: 'string',
  disabledDates: '(array|date|function|object|null)',
  endDate: '(date|object|string|null)',
  firstDayOfWeek: 'number',
  locale: 'string',
  labels: 'object',
  maxDate: '(date|object|string|null)',
  maxRange: '(number|null)',
  minDate: '(date|object|string|null)',
  monthFormat: 'string',
  range: 'boolean',
  renderDayCell: '(function|null)',
  renderMonthCell: '(function|null)',
  renderQuarterCell: '(function|null)',
  renderYearCell: '(function|null)',
  sanitize: 'boolean',
  sanitizeFn: '(null|function)',
  selectAdjacementDays: 'boolean',
  selectEndDate: 'boolean',
  selectionType: 'string',
  showAdjacementDays: 'boolean',
  showWeekNumber: 'boolean',
  startDate: '(date|object|string|null)',
  weekdayFormat: '(number|string)',
  weekNumbersLabel: '(string|null)',
  yearFormat: 'string'
}

/**
 * Class definition
 */

class Calendar extends BaseComponent {
  _captureFocus() { return captureFocus(this._element) }
  _restoreFocus(state) { return restoreFocus(this._element, null, state) }
  _focusInput() { this._focusOnFirstAvailableCell() }
  constructor(element, config) {
    super(element, config)
    this._calendarId = getUID('tick-tock-calendar-')
    this._focusedDate = null
    this._renderView(this._config)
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
  update(config = {}) {
    if (!this._element || this._rendering) {
      return false
    }
    const candidate = this._getUpdatedConfig({ calendarDate: this._calendarDate,
      startDate: this._startDate, endDate: this._endDate, selectEndDate: this._selectEndDate, ...config })
    const state = candidate.selectionType === this._config.selectionType ? { view: this._view } : undefined
    this._renderView(candidate, state)
    return true
  }

  refresh() {
    return this.update({})
  }

  _prepareView(state) {
    this._initializeDates()
    this._initializeView()
    this._view = state?.view ?? this._view
  }

  _buildView() {
    this._createCalendar()
    this._decorateGrids()
    this._updateClassNamesAndAriaLabels()
  }

  _bindView() {
    this._addEventListeners()
  }

  _applyHostState() {
    this._hostState.className(CLASS_NAME_CALENDARS, true)
    this._hostState.className(`tick-tock-select-${this._config.selectionType}`, this._view === 'days')
    this._hostState.className(CLASS_NAME_SHOW_WEEK_NUMBERS, this._config.showWeekNumber)
  }

  // Private
  _focusOnFirstAvailableCell() {
    const cell = this._element.querySelector('[data-tick-tock-focusable][tabindex="0"]')

    if (cell) {
      cell.focus()
    }
  }

  // Cells carry their day in the technical format (data-tick-tock-date="2026-10-23").
  _getDate(target) {
    if (this._config.selectionType === 'week' && this._view === 'days') {
      const firstCell = SelectorEngine.findOne(`${SELECTOR_CALENDAR_CELL}[data-tick-tock-date]`, target.closest(SELECTOR_CALENDAR_ROW))
      return PlainDate.from(firstCell.getAttribute('data-tick-tock-date')).startOf('week')
    }

    return PlainDate.from(target.getAttribute('data-tick-tock-date'))
  }

  _getEventTarget(event) {
    // When weeks are the unit, the row is the focusable thing — a click then
    // arrives with no cell above it, and the row stands in for one.
    return event.target.closest('[data-tick-tock-focusable]')
  }

  _handleCalendarClick(event) {
    const target = this._getEventTarget(event)

    if (!target) {
      return
    }

    if (target.getAttribute('aria-disabled') === 'true') {
      return
    }
    this._setRovingFocus(target)

    const date = this._getDate(target)
    const index = Manipulator.getDataAttribute(target.closest(SELECTOR_CALENDAR), 'calendar-index')

    if (this._view === 'days') {
      this._setCalendarDate(index ? date.add({ months: -index }) ?? date : date)
    }

    if (this._view === 'months' && this._config.selectionType !== 'month') {
      this._setCalendarDate(index ? date.add({ months: -index }) ?? date : date, 'days')
      this._setCalendarView('days', 'cellClick')
      this._updateCalendar(this._focusOnFirstAvailableCell.bind(this))
      return
    }

    if (this._view === 'years' && this._config.selectionType !== 'year') {
      this._setCalendarDate(index ? date.add({ years: -index }) ?? date : date, 'months')
      this._setCalendarView(this._config.selectionType === 'quarter' ? 'quarters' : 'months', 'cellClick')
      this._updateCalendar(this._focusOnFirstAvailableCell.bind(this))
      return
    }

    // Allow to change the calendarDate but not startDate or endDate
    if (!isDateValueAllowed(date, this._config)) {
      return
    }

    this._hoverDate = null
    this._selectDate(date)
    if (this._element) {
      this._updateClassNamesAndAriaLabels()
    }
  }

  _handleCalendarKeydown(event) {
    const target = this._getEventTarget(event)
    if (!target) return
    if (event.key === ' ' || event.key === ENTER_KEY) {
      event.preventDefault()
      this._handleCalendarClick(event)
      return
    }
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']
    if (!keys.includes(event.key)) return
    event.preventDefault()
    if (this._config.selectionType === 'week' && this._view === 'days') {
      if (event.key === 'Home' || event.key === 'End') {
        const rows = target.closest('table').querySelectorAll('tr[data-tick-tock-focusable]')
        this._setRovingFocus(rows[event.key === 'Home' ? 0 : rows.length - 1], true)
        return
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const date = this._getDate(target).add({ weeks: (event.key === 'ArrowRight' ? 1 : -1) * (isRTL(this._element) ? -1 : 1) })
        if (date) this._focusDate(date)
        return
      }
    }
    if ((event.key === 'Home' || event.key === 'End') && this._view !== 'days') {
      const cells = target.closest('tr').querySelectorAll('[data-tick-tock-focusable]')
      this._setRovingFocus(cells[event.key === 'Home' ? 0 : cells.length - 1], true)
      return
    }
    const date = moveCalendarFocus(this._getDate(target), event.key, {
      view: this._view, rtl: isRTL(this._element), firstDayOfWeek: this._config._firstDayOfWeek, shiftKey: event.shiftKey
    })
    if (date) this._focusDate(date)
  }

  _focusDate(date) {
    if (this._config.selectionType === 'week' && this._view === 'days') {
      date = date.startOf('week')
    }
    const find = () => [...this._element.querySelectorAll('[data-tick-tock-focusable]')].find(element =>
      this._getDate(element).equals(date) && !element.matches('.tick-tock-next, .tick-tock-previous'))
    let target = find()
    if (!target) {
      this._focusedDate = date
      this._setCalendarDate(date.startOf('month'))
      this._updateCalendar()
      target = find()
    }
    if (target) this._setRovingFocus(target, true)
  }

  _setRovingFocus(target, focus = false) {
    if (!target) return
    for (const cell of target.closest('table').querySelectorAll('[data-tick-tock-focusable]')) cell.tabIndex = -1
    target.tabIndex = 0
    this._focusedDate = this._getDate(target)
    if (focus) target.focus({ preventScroll: true })
  }

  _handleCalendarMouseEnter(event) {
    const target = this._getEventTarget(event)

    if (!target) {
      return
    }

    const date = this._getDate(target)

    if (!isDateValueAllowed(date, this._config) || this._isBeyondRangeLimit(date)) {
      return
    }

    this._hoverDate = date

    EventHandler.trigger(this._element, EVENT_CELL_HOVER, { date })

    this._updateClassNamesAndAriaLabels()
  }

  _handleCalendarMouseLeave() {
    this._hoverDate = null

    EventHandler.trigger(this._element, EVENT_CELL_HOVER, {
      date: null
    })

    this._updateClassNamesAndAriaLabels()
  }

  _addEventListeners() {
    this._listen(this._element, `focusin${EVENT_KEY}`, '[data-tick-tock-focusable]', event => this._setRovingFocus(event.delegateTarget))

    this._listen(this._element, EVENT_CLICK_DATA_API, SELECTOR_CALENDAR_CELL_CLICKABLE, event => {
      this._handleCalendarClick(event)
    })

    this._listen(this._element, EVENT_KEYDOWN, SELECTOR_CALENDAR_CELL_CLICKABLE, event => {
      this._handleCalendarKeydown(event)
    })

    this._listen(this._element, EVENT_MOUSEENTER, SELECTOR_CALENDAR_CELL_CLICKABLE, event => {
      this._handleCalendarMouseEnter(event)
    })

    this._listen(this._element, EVENT_MOUSELEAVE, SELECTOR_CALENDAR_CELL_CLICKABLE, () => {
      this._handleCalendarMouseLeave()
    })

    this._listen(this._element, EVENT_FOCUS, SELECTOR_CALENDAR_CELL_CLICKABLE, event => {
      this._handleCalendarMouseEnter(event)
    })

    this._listen(this._element, EVENT_BLUR, SELECTOR_CALENDAR_CELL_CLICKABLE, () => {
      this._handleCalendarMouseLeave()
    })

    this._listen(this._element, EVENT_CLICK_DATA_API, SELECTOR_CALENDAR_ROW_CLICKABLE, event => {
      this._handleCalendarClick(event)
    })

    this._listen(this._element, EVENT_KEYDOWN, SELECTOR_CALENDAR_ROW_CLICKABLE, event => {
      this._handleCalendarKeydown(event)
    })

    this._listen(this._element, EVENT_MOUSEENTER, SELECTOR_CALENDAR_ROW_CLICKABLE, event => {
      this._handleCalendarMouseEnter(event)
    })

    this._listen(this._element, EVENT_MOUSELEAVE, SELECTOR_CALENDAR_ROW_CLICKABLE, () => {
      this._handleCalendarMouseLeave()
    })

    this._listen(this._element, EVENT_FOCUS, SELECTOR_CALENDAR_ROW_CLICKABLE, event => {
      this._handleCalendarMouseEnter(event)
    })

    this._listen(this._element, EVENT_BLUR, SELECTOR_CALENDAR_ROW_CLICKABLE, () => {
      this._handleCalendarMouseLeave()
    })

    // Navigation
    this._addNavigationEventListeners()

    this._listen(this._element, EVENT_MOUSELEAVE, 'table', () => {
      EventHandler.trigger(this._element, EVENT_CALENDAR_MOUSE_LEAVE)
    })
  }

  _addNavigationEventListeners() {
    const navigationSelectors = {
      [SELECTOR_BTN_PREV]: () => this._modifyCalendarDate(0, -1),
      [SELECTOR_BTN_DOUBLE_PREV]: () => this._modifyCalendarDate(this._view === 'years' ? -10 : -1),
      [SELECTOR_BTN_NEXT]: () => this._modifyCalendarDate(0, 1),
      [SELECTOR_BTN_DOUBLE_NEXT]: () => this._modifyCalendarDate(this._view === 'years' ? 10 : 1),
      [SELECTOR_BTN_MONTH]: () => {
        this._setCalendarView('months', 'navigation')
        this._updateCalendar()
      },
      [SELECTOR_BTN_YEAR]: () => {
        this._setCalendarView('years', 'navigation')
        this._updateCalendar()
      }
    }

    for (const [selector, handler] of Object.entries(navigationSelectors)) {
      this._listen(this._element, EVENT_CLICK_DATA_API, selector, event => {
        event.preventDefault()
        const selectors = SelectorEngine.find(selector, this._element)
        const selectorIndex = selectors.indexOf(event.target.closest(selector))
        handler()

        // Retrieve focus to the navigation element
        const _selectors = SelectorEngine.find(selector, this._element)
        if (_selectors && _selectors[selectorIndex]) {
          _selectors[selectorIndex].focus()
        }
      })
    }
  }

  _setCalendarDate(date, view = this._view) {
    this._calendarDate = date

    EventHandler.trigger(this._element, EVENT_CALENDAR_DATE_CHANGE, { date, view })
  }

  _setCalendarView(view, source) {
    this._view = view

    EventHandler.trigger(this._element, EVENT_CALENDAR_VIEW_CHANGE, {
      view,
      source
    })
  }

  _modifyCalendarDate(years, months = 0, callback) {
    const date = this._calendarDate.startOf('month').add({ years, months })
    if (!date) return

    this._calendarDate = date

    EventHandler.trigger(this._element, EVENT_CALENDAR_DATE_CHANGE, { date, view: this._view })

    this._updateCalendar(callback)
  }

  // The calendar emits the PlainDate of the first day of the chosen period (#29).
  _setEndDate(date) {
    this._endDate = date
    EventHandler.trigger(this._element, EVENT_END_DATE_CHANGE, { date })
  }

  _setStartDate(date) {
    this._startDate = date
    EventHandler.trigger(this._element, EVENT_START_DATE_CHANGE, { date })
  }

  _setSelectEndDate(value) {
    this._selectEndDate = value
    EventHandler.trigger(this._element, EVENT_SELECT_END_CHANGE, {
      value
    })
  }

  /**
   * Range selection rules (#21). Choosing the start sets it and moves to the end; an end
   * that would no longer form an allowed range is emptied. Choosing the end: a period on
   * or after the start sets it, an earlier one becomes the new start and the end is still
   * to choose. Periods beyond the limit of the range are disabled and refused: the
   * selection is never emptied silently.
   */
  _selectDate(date) {
    date = startOfPeriod(date, this._config.selectionType)
    // With a time the calendar works on days: the picker chooses the time of the day (#15).
    if (!isDateValueAllowed(date, this._config) || this._config._isDayAllowed?.(date) === false) {
      return
    }

    if (!this._config.range) {
      this._setStartDate(date)
      return
    }

    if (this._selectEndDate && (!this._startDate || PlainDate.compare(date, this._startDate) >= 0)) {
      if (!isRangeValueAllowed(this._startDate, date, this._config)) {
        return
      }
      this._setSelectEndDate(false)
      this._setEndDate(date)
      return
    }

    if (this._endDate && (this._selectEndDate || !isRangeValueAllowed(date, this._endDate, this._config))) {
      this._setEndDate(null)
    }
    this._setSelectEndDate(true)
    this._setStartDate(date)
  }

  // The last period that can end the range while the end is chosen (#21), for the
  // periods on view; cached until the start or the view changes.
  _rangeLimit() {
    if (!this._config.range || !this._selectEndDate || !this._startDate) {
      return null
    }
    const years = this._view === 'years' ? 12 * (this._config.calendars + 1) : this._config.calendars + 1
    const until = this._calendarDate.startOf('year').add({ years }) ?? new PlainDate(9999, 12, 31)
    const key = `${this._startDate}|${until}`
    if (this._rangeLimitKey !== key) {
      this._rangeLimitKey = key
      this._rangeLimitValue = rangeEndLimit(this._startDate, this._config, until)
    }
    return this._rangeLimitValue
  }

  _isBeyondRangeLimit(date, type = this._config.selectionType) {
    const limit = this._rangeLimit()
    return Boolean(limit) && type === this._config.selectionType && PlainDate.compare(startOfPeriod(date, type), limit) > 0
  }

  _createCalendarPanel(order) {
    const calendarDate = getCalendarDate(this._calendarDate, order, this._view)
    const { year, month } = calendarDate
    const locale = this._config.locale

    const calendarPanelEl = document.createElement('div')
    calendarPanelEl.classList.add('tick-tock-calendar')

    Manipulator.setDataAttribute(calendarPanelEl, 'calendar-index', order)

    // Create navigation
    const navigationElement = document.createElement('div')
    navigationElement.classList.add('tick-tock-calendar-nav')
    navigationElement.innerHTML = `
      <div class="tick-tock-calendar-nav-prev">
        <button type="button" class="tick-tock-calendar-nav-btn tick-tock-button-double-prev" aria-label="${escapeHtml(label(this._config, this._view === 'years' ? 'previousDecade' : 'previousYear', 'ariaNavPrevYearLabel'))}">
          <span class="tick-tock-calendar-nav-icon tick-tock-calendar-nav-icon-double-prev"></span>
        </button>
        ${this._view === 'days' ? `<button type="button" class="tick-tock-calendar-nav-btn tick-tock-button-prev" aria-label="${escapeHtml(label(this._config, 'previousMonth', 'ariaNavPrevMonthLabel'))}">
          <span class="tick-tock-calendar-nav-icon tick-tock-calendar-nav-icon-prev"></span>
        </button>` : ''}
      </div>
      <div class="tick-tock-calendar-nav-date" aria-live="polite">
        ${this._view === 'days' ? `<button type="button" class="tick-tock-calendar-nav-btn tick-tock-button-sm tick-tock-button-month">
          ${formatDay(calendarDate, locale, { month: 'long' })}
        </button>` : ''}
        <button type="button" class="tick-tock-calendar-nav-btn tick-tock-button-year">
          ${formatDay(calendarDate, locale, { year: 'numeric' })}
        </button>
      </div>
      <div class="tick-tock-calendar-nav-next">
        ${this._view === 'days' ? `<button type="button" class="tick-tock-calendar-nav-btn tick-tock-button-next" aria-label="${escapeHtml(label(this._config, 'nextMonth', 'ariaNavNextMonthLabel'))}">
          <span class="tick-tock-calendar-nav-icon tick-tock-calendar-nav-icon-next"></span>
        </button>` : ''}
        <button type="button" class="tick-tock-calendar-nav-btn tick-tock-button-double-next" aria-label="${escapeHtml(label(this._config, this._view === 'years' ? 'nextDecade' : 'nextYear', 'ariaNavNextYearLabel'))}">
          <span class="tick-tock-calendar-nav-icon tick-tock-calendar-nav-icon-double-next"></span>
        </button>
      </div>
    `

    const monthDetails = getMonthDetails(year, month, this._config._firstDayOfWeek)
    const listOfMonths = createGroupsInArray(getMonthsNames(this._config.locale, this._config.monthFormat), 4)
    const listOfYears = createGroupsInArray(getYears(year), 4)
    const weekDays = monthDetails[0].days

    const calendarTable = document.createElement('table')
    calendarTable.innerHTML = `
    ${this._view === 'days' ? `
      <thead>
        <tr>
          ${this._config.showWeekNumber ?
            `<th class="${CLASS_NAME_CALENDAR_CELL}">
              <div class="tick-tock-calendar-header-cell-inner">
               ${this._config.weekNumbersLabel ? escapeHtml(this._config.weekNumbersLabel) : ''}
              </div>
            </th>` : ''
          }
          ${weekDays.map((_, column) => {
            // The weekday names come from a fixed week, so a missing day near year 1 or 9999 does not matter.
            const date = PlainDate.fromDayNumber(new PlainDate(2024, 1, 1).toDayNumber() + ((this._config._firstDayOfWeek + 6 + column) % 7))
            return `<th class="${CLASS_NAME_CALENDAR_CELL}" abbr="${formatDay(date, locale, { weekday: 'long' })}">
              <div class="tick-tock-calendar-header-cell-inner">
              ${typeof this._config.weekdayFormat === 'string' ?
                formatDay(date, locale, { weekday: this._config.weekdayFormat }) :
                formatDay(date, locale, { weekday: 'long' }).slice(0, this._config.weekdayFormat)}
              </div>
            </th>`
          }).join('')}
        </tr>
      </thead>` : ''}
      <tbody>
        ${this._view === 'days' ? monthDetails.map(({ week, days }) => {
          const date = days.find(day => day.date)?.date
          const rowAttributes = this._rowWeekAttributes(date)
          return (
            `<tr 
              class="${rowAttributes.className}"
              tabindex="${rowAttributes.tabIndex}"
              ${rowAttributes.ariaSelected ? 'aria-selected="true"' : ''}
            >
              ${this._config.showWeekNumber ?
                `<th class="tick-tock-calendar-cell-week-number">${week.number}</th>` : ''
              }
              ${days.map(({ date, month }) => {
                if (!date) {
                  return '<td></td>'
                }
                const cellAttributes = this._cellDayAttributes(date, month)
                return month === 'current' || this._config.showAdjacementDays ?
                  `<td
                    class="${cellAttributes.className}"
                    tabindex="${cellAttributes.tabIndex}"
                    ${cellAttributes.ariaSelected ? 'aria-selected="true"' : ''}
                    ${cellAttributes.ariaCurrent ? 'aria-current="date"' : ''}
                    aria-label="${escapeHtml(cellAttributes.ariaLabel)}"
                    data-tick-tock-date="${date}"
                  >
                    <div class="${CLASS_NAME_CALENDAR_CELL_INNER} tick-tock-day">
                      ${this._config.renderDayCell ? this._sanitizeHtml(this._config.renderDayCell(date.toDate(), cellAttributes.meta)) : formatDay(date, locale, { day: this._config.dayFormat })}
                    </div>
                  </td>` :
                  '<td></td>'
              }
            ).join('')}</tr>`
          )
        }).join('') : ''}
        ${this._view === 'months' ? listOfMonths.map((row, index) => (
          `<tr>
            ${row.map((month, idx) => {
              const date = new PlainDate(year, (index * 3) + idx + 1, 1)
              const cellAttributes = this._cellPeriodAttributes(date, 'month')
              return (
                `<td
                  class="${cellAttributes.className}"
                  tabindex="${cellAttributes.tabIndex}"
                  ${cellAttributes.ariaSelected ? 'aria-selected="true"' : ''}
                  data-tick-tock-date="${date}"
                >
                  <div class="${CLASS_NAME_CALENDAR_CELL_INNER} tick-tock-month">
                    ${this._config.renderMonthCell ? this._sanitizeHtml(this._config.renderMonthCell(date.toDate(), cellAttributes.meta)) : month}
                  </div>
                </td>`
              )
            }).join('')}
          </tr>`
        )).join('') : ''}
        ${this._view === 'quarters' ?
          `<tr>
            ${Array.from({ length: 4 }, (_, index) => {
              const date = new PlainDate(year, (index * 3) + 1, 1)
              const cellAttributes = this._cellPeriodAttributes(date, 'quarter')
              return (
                `<td
                  class="${cellAttributes.className}"
                  tabindex="${cellAttributes.tabIndex}"
                  ${cellAttributes.ariaSelected ? 'aria-selected="true"' : ''}
                  data-tick-tock-date="${date}"
                >
                  <div class="${CLASS_NAME_CALENDAR_CELL_INNER} tick-tock-quarter">
                    ${this._config.renderQuarterCell ? this._sanitizeHtml(this._config.renderQuarterCell(date.toDate(), cellAttributes.meta)) : `Q${index + 1}`}
                  </div>
                </td>`
              )
            }).join('')}
          </tr>` : ''}
        ${this._view === 'years' ? listOfYears.map(row => (
          `<tr>
            ${row.map(cellYear => {
              const date = PlainDate.tryFrom({ year: cellYear, month: 1, day: 1 })
              if (!date) {
                return '<td></td>'
              }
              const cellAttributes = this._cellPeriodAttributes(date, 'year')
              return (
                `<td
                  class="${cellAttributes.className}"
                  tabindex="${cellAttributes.tabIndex}"
                  ${cellAttributes.ariaSelected ? 'aria-selected="true"' : ''}
                  data-tick-tock-date="${date}"
                >
                  <div class="${CLASS_NAME_CALENDAR_CELL_INNER} tick-tock-year">
                    ${this._config.renderYearCell ? this._sanitizeHtml(this._config.renderYearCell(date.toDate(), cellAttributes.meta)) : formatDay(date, locale, { year: this._config.yearFormat })}
                  </div>
                </td>`
              )
            }).join('')}
          </tr>`
        )).join('') : ''}
      </tbody>
    `
    calendarPanelEl.append(navigationElement, calendarTable)

    return calendarPanelEl
  }

  _createCalendar() {
    if (this._config.selectionType && this._view === 'days') {
      this._element.classList.add(`tick-tock-select-${this._config.selectionType}`)
    }

    if (this._config.showWeekNumber) {
      this._element.classList.add(CLASS_NAME_SHOW_WEEK_NUMBERS)
    }

    for (const [index, _] of Array.from({ length: this._config.calendars }).entries()) {
      if (getCalendarDate(this._calendarDate, index, this._view)) this._element.append(this._createCalendarPanel(index))
    }

    this._element.classList.add(CLASS_NAME_CALENDARS)
  }

  // The configuration already holds PlainDate values (normalizeCalendarConfig).
  _initializeDates() {
    this._calendarDate = this._config.calendarDate ?? this._config.startDate ?? this._config.endDate ?? today()
    this._startDate = this._config.startDate
    this._endDate = this._config.endDate
    this._minDate = this._config.minDate
    this._maxDate = this._config.maxDate
    this._hoverDate = null
    this._selectEndDate = this._config.selectEndDate
    this._rangeLimitKey = null
  }

  _initializeView() {
    const viewMap = {
      day: 'days',
      week: 'days',
      month: 'months',
      quarter: 'quarters',
      year: 'years'
    }

    this._view = viewMap[this._config.selectionType] || 'days'
  }

  _updateCalendar(callback) {
    const view = this._view
    this._renderView({ ...this._config, calendarDate: this._calendarDate,
      startDate: this._startDate, endDate: this._endDate, selectEndDate: this._selectEndDate }, { view })
    callback?.()
  }

  _decorateGrids() {
    const help = document.createElement('p')
    help.className = 'tick-tock-visually-hidden'
    help.id = `${this._calendarId}-help`
    help.textContent = label(this._config, 'keyboardHelp')
    this._element.append(help)
    for (const [index, panel] of [...this._element.querySelectorAll(SELECTOR_CALENDAR)].entries()) {
      const table = panel.querySelector('table')
      const heading = panel.querySelector('.tick-tock-calendar-nav-date')
      const date = getCalendarDate(this._calendarDate, index, this._view)
      const title = formatDay(date, this._config.locale, { month: 'long', year: 'numeric' })
      table.id = `${this._calendarId}-grid-${index}`
      table.setAttribute('role', 'grid')
      table.setAttribute('aria-label', `${label(this._config, 'calendar')}: ${title}`)
      table.setAttribute('aria-describedby', help.id)
      table.setAttribute('aria-multiselectable', String(this._config.range))
      heading.setAttribute('aria-atomic', 'true')
      for (const header of table.querySelectorAll('thead th')) {
        header.scope = 'col'
        header.setAttribute('aria-label', header.getAttribute('abbr') || label(this._config, 'week'))
        if (!header.textContent.trim()) header.innerHTML = `<span class="tick-tock-visually-hidden">${escapeHtml(label(this._config, 'week'))}</span>`
      }
      for (const header of table.querySelectorAll('tbody th')) {
        header.scope = 'row'
        header.setAttribute('aria-label', `${label(this._config, 'week')} ${header.textContent}`)
      }
      for (const cell of table.querySelectorAll('tbody td')) cell.setAttribute('role', 'gridcell')
      for (const [selector, key] of [[SELECTOR_BTN_MONTH, 'chooseMonth'], [SELECTOR_BTN_YEAR, 'chooseYear']]) {
        const button = panel.querySelector(selector)
        if (button) button.setAttribute('aria-label', `${label(this._config, key)}: ${button.textContent.trim()}`)
      }
    }
  }

  _updateClassNamesAndAriaLabels() {
    const weekly = this._config.selectionType === 'week' && this._view === 'days'
    const cells = this._element.querySelectorAll(`${SELECTOR_CURRENT_CALENDAR} tbody td[data-tick-tock-date]`)
    for (const cell of cells) {
      const date = PlainDate.from(cell.getAttribute('data-tick-tock-date'))
      const panel = cell.closest(SELECTOR_CALENDAR)
      const panelDate = getCalendarDate(this._calendarDate, Number(panel.dataset.tickTockCalendarIndex), this._view).startOf('month')
      const month = date.month === panelDate.month && date.year === panelDate.year ? 'current' : PlainDate.compare(date, panelDate) < 0 ? 'previous' : 'next'
      const attributes = this._view === 'days' ? this._cellDayAttributes(date, month) :
        this._cellPeriodAttributes(date, { months: 'month', quarters: 'quarter' }[this._view] ?? 'year')
      cell.className = attributes.className
      cell.tabIndex = -1
      const selectable = attributes.tabIndex === 0
      cell.setAttribute('aria-disabled', String(!selectable))
      if (weekly) cell.removeAttribute('aria-disabled')
      cell.setAttribute('aria-selected', String(Boolean(attributes.ariaSelected || attributes.meta?.isInRange)))
      if (attributes.ariaCurrent) cell.setAttribute('aria-current', 'date')
      else cell.removeAttribute('aria-current')
      let name = attributes.ariaLabel || (this._view === 'months' ?
        formatDay(date, this._config.locale, { month: 'long', year: 'numeric' }) :
        periodValue(date, this._view === 'quarters' ? 'quarter' : 'year'))
      // Include the rendered text as a word, even where Intl pads a numeric day.
      const visible = cell.textContent.trim().replace(/\s+/gu, ' ')
      const words = name.match(/[\p{L}\p{N}]+/gu) || []
      if (visible && !visible.split(/[^\p{L}\p{N}]+/u).every(word => words.includes(word))) name = `${visible}, ${name}`
      cell.setAttribute('aria-label', name)
      if (!weekly && (this._view !== 'days' || month === 'current' || this._config.selectAdjacementDays)) {
        cell.setAttribute('data-tick-tock-focusable', '')
      } else cell.removeAttribute('data-tick-tock-focusable')
    }
    for (const row of this._element.querySelectorAll(`${SELECTOR_CURRENT_CALENDAR} ${SELECTOR_CALENDAR_ROW}`)) {
      row.tabIndex = -1
      if (!weekly) {
        row.removeAttribute('data-tick-tock-focusable')
        continue
      }
      const date = this._getDate(row)
      const attributes = this._rowWeekAttributes(date)
      row.className = attributes.className
      row.setAttribute('data-tick-tock-focusable', '')
      row.setAttribute('aria-disabled', String(attributes.tabIndex !== 0))
      row.setAttribute('aria-selected', String(Boolean(attributes.ariaSelected || row.classList.contains('tick-tock-range'))))
      row.setAttribute('aria-label', `${label(this._config, 'week')} ${periodValue(date, 'week')}`)
    }
    for (const table of this._element.querySelectorAll(`${SELECTOR_CURRENT_CALENDAR} table`)) {
      const candidates = [...table.querySelectorAll('[data-tick-tock-focusable]')]
      const focused = this._focusedDate && candidates.find(cell => this._getDate(cell).equals(this._focusedDate))
      const selected = candidates.find(cell => cell.getAttribute('aria-selected') === 'true' && cell.getAttribute('aria-disabled') !== 'true')
      const current = candidates.find(cell => cell.getAttribute('aria-current') === 'date' && cell.getAttribute('aria-disabled') !== 'true')
      const first = candidates.find(cell => cell.getAttribute('aria-disabled') !== 'true')
      const active = focused || selected || current || first || candidates[0]
      if (active) active.tabIndex = 0
    }
  }

  _classNames(classNames) {
    return Object.entries(classNames)
      .filter(([_, value]) => Boolean(value))
      .map(([key]) => key.startsWith('tick-tock-') ? key : `tick-tock-${key}`)
      .join(' ')
  }

  _cellDayAttributes(date, month) {
    const isCurrentMonth = month === 'current'
    const type = this._config.selectionType
    const isDisabled = isPeriodDisabled(date, 'day', this._minDate, this._maxDate, this._config.disabledDates) ||
      this._config._isDayAllowed?.(date) === false || this._isBeyondRangeLimit(date, 'day')
    const isSelected = isPeriodSelected(date, this._startDate, this._endDate, 'day')
    const isTodayDate = date.equals(today())
    const ariaLabel = formatDay(date, this._config.locale, {})

    if (type !== 'day' || this._view !== 'days') {
      return {
        className: this._classNames({
          [CLASS_NAME_CALENDAR_CELL]: true,
          today: isTodayDate,
          [month]: true
        }),
        tabIndex: -1,
        ariaSelected: false,
        ariaLabel,
        ariaCurrent: isTodayDate
      }
    }

    const isInRange = isCurrentMonth && isPeriodInRange(date, this._startDate, this._endDate, 'day')
    const isRangeHover = isCurrentMonth && this._isRangeHover(date, 'day')

    const classNames = this._classNames({
      [CLASS_NAME_CALENDAR_CELL]: true,
      clickable: !isCurrentMonth && this._config.selectAdjacementDays,
      disabled: isDisabled,
      range: isInRange,
      'range-hover': isRangeHover,
      selected: isSelected,
      today: isTodayDate,
      [month]: true
    })

    return {
      className: classNames,
      tabIndex: (isCurrentMonth || this._config.selectAdjacementDays) && !isDisabled ? 0 : -1,
      ariaSelected: isSelected,
      ariaLabel,
      ariaCurrent: isTodayDate,
      meta: {
        isDisabled,
        isInCurrentMonth: isCurrentMonth,
        isInRange,
        isSelected,
        isToday: isTodayDate
      }
    }
  }

  // The hovered period extends the range from the start (or to the end) being chosen.
  _isRangeHover(date, type) {
    return Boolean(this._hoverDate) && this._config.selectionType === type && (this._selectEndDate ?
      isPeriodInRange(date, this._startDate, this._hoverDate, type) :
      isPeriodInRange(date, this._hoverDate, this._endDate, type))
  }

  // Month, quarter and year cells.
  _cellPeriodAttributes(date, type) {
    const isDisabled = isPeriodDisabled(date, type, this._minDate, this._maxDate, this._config.disabledDates) ||
      this._isBeyondRangeLimit(date, type)
    const isSelected = isPeriodSelected(date, this._startDate, this._endDate, type)
    const isInRange = isPeriodInRange(date, this._startDate, this._endDate, type)

    return {
      className: this._classNames({
        [CLASS_NAME_CALENDAR_CELL]: true,
        disabled: isDisabled,
        'range-hover': this._isRangeHover(date, type),
        range: isInRange,
        selected: isSelected
      }),
      tabIndex: isDisabled ? -1 : 0,
      ariaSelected: isSelected,
      meta: {
        isDisabled,
        isInRange,
        isSelected
      }
    }
  }

  _rowWeekAttributes(date) {
    if (this._config.selectionType !== 'week' || !date) {
      return {
        className: this._classNames({ [CLASS_NAME_CALENDAR_ROW]: true }),
        tabIndex: -1,
        ariaSelected: false
      }
    }

    const isDisabled = isPeriodDisabled(date, 'week', this._minDate, this._maxDate, this._config.disabledDates) ||
      this._isBeyondRangeLimit(date, 'week')
    const isSelected = isPeriodSelected(date, this._startDate, this._endDate, 'week')

    return {
      className: this._classNames({
        [CLASS_NAME_CALENDAR_ROW]: true,
        disabled: isDisabled,
        range: isPeriodInRange(date, this._startDate, this._endDate, 'week'),
        'range-hover': this._isRangeHover(date, 'week'),
        selected: isSelected
      }),
      tabIndex: isDisabled ? -1 : 0,
      ariaSelected: isSelected
    }
  }

  _sanitizeHtml(html) {
    if (this._config.sanitize) {
      return sanitizeHtml(html, this._config.allowList, this._config.sanitizeFn)
    }

    return html
  }

  _validateConfig(config) {
    return normalizeCalendarConfig(validateLabels(config))
  }

}

registerComponent(Calendar)

export default Calendar

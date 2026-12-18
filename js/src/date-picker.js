import { copyValue } from './util/value-parser.js'
import DateRangePicker from './date-range-picker.js'
import EventHandler from './dom/event-handler.js'
import { registerComponent } from './data-api.js'
import SelectorEngine from './dom/selector-engine.js'

/**
 * Constants
 */

const NAME = 'date-picker'
const DATA_KEY = `tick-tock.${NAME}`
const EVENT_KEY = `.${DATA_KEY}`

const TAB_KEY = 'Tab'
const RIGHT_MOUSE_BUTTON = 2

const EVENT_DATE_CHANGE = `dateChange${EVENT_KEY}`

const CLASS_NAME_SHOW = 'tick-tock-show'

const SELECTOR_DATA_TOGGLE = '[data-tick-tock-toggle="date-picker"]:not(.tick-tock-disabled):not(:disabled)'
const SELECTOR_DATA_TOGGLE_SHOWN = `${SELECTOR_DATA_TOGGLE}.${CLASS_NAME_SHOW}`

const Default = {
  ...DateRangePicker.Default,
  calendars: 1,
  placeholder: null,
  range: false,
  separator: false
}

const DefaultType = {
  ...DateRangePicker.DefaultType,
  date: '(date|object|string|null)'
}

/**
 * Class definition
 */

class DatePicker extends DateRangePicker {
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

  // Overrides
  _addEventListeners() {
    super._addEventListeners()

    this._listen(this._element, 'startDateChange.tick-tock.date-range-picker', event => {
      EventHandler.trigger(this._eventTarget(), EVENT_DATE_CHANGE, {
        date: copyValue(event.date),
        value: event.value,
        technicalValue: event.technicalValue,
        plain: event.plain
      })
    })

    for (const name of ['show', 'shown', 'hide', 'hidden', 'confirm', 'cancel']) {
      this._listen(this._element, `${name}.tick-tock.date-range-picker`, event => {
        const payload = { reason: event.reason }
        if (name === 'confirm' || name === 'cancel') {
          Object.assign(payload, { date: copyValue(event.date), value: event.value, technicalValue: event.technicalValue, plain: event.plain })
        }
        const forwarded = EventHandler.trigger(this._eventTarget(), `${name}${EVENT_KEY}`, payload)
        if (forwarded.defaultPrevented) {
          event.preventDefault()
        }
      })
    }
  }

  // Static
  static clearMenus(event) {
    if (event.button === RIGHT_MOUSE_BUTTON || (event.type === 'keyup' && event.key !== TAB_KEY)) {
      return
    }

    const openToggles = SelectorEngine.find(SELECTOR_DATA_TOGGLE_SHOWN)

    for (const toggle of openToggles) {
      const context = DatePicker.getInstance(toggle)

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

registerComponent(DatePicker)

export default DatePicker

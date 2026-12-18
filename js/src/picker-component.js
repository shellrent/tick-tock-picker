import BaseComponent from './base-component.js'
import EventHandler from './dom/event-handler.js'
import { label } from './util/labels.js'
import SelectorEngine from './dom/selector-engine.js'
import { bindForm, isSubmitter } from './util/form-controller.js'
import { captureFocus, restoreFocus } from './util/focus-state.js'
import { adoptInput, attachInput, findInputs, originalAttributes, releaseInput } from './util/adopted-inputs.js'
import { listenOutside } from './data-api.js'

// Shared popup sessions. Value representation and validation remain in each picker.
export default class PickerComponent extends BaseComponent {
  constructor(element, config) {
    super(element, config)
    // The document listeners that close the popups exist from the first picker (#24).
    if (this._element) {
      listenOutside()
    }
  }

  // Existing inputs (#11): a picker created on an <input> builds its structure in a new
  // host that takes the place of the input; in a container it adopts its inputs.
  _prepareHost(previous) {
    const source = this._element
    this._single = source instanceof HTMLInputElement ? source : null
    if (this._single) {
      if (this._single.type !== 'text') {
        throw new TypeError('Tick Tock Picker can enhance only text inputs.')
      }
      this._element = document.createElement('div')
    }
    this._adopted = previous?._adopted ?? findInputs(source).map(input => input && adoptInput(input))
  }

  // Configuration defaults read from the original attributes of the adopted inputs.
  _adoptedAttributes() {
    return this._adopted.map(record => record && originalAttributes(record))
  }

  _attachInputs() {
    for (const [index, proxy] of this._inputs().entries()) {
      const record = this._adopted[index]
      if (record && proxy && proxy !== record.input) {
        this._setInput(index, attachInput(record, proxy, this._single ? this._element : null))
      }
    }
  }

  _releaseInputs() {
    for (const record of this._adopted || []) {
      if (record) releaseInput(record)
    }
  }

  // The text written in the adopted inputs by the server, for the initial selection.
  _adoptedTexts() {
    return this._adopted.map(record => record?.input.value.trim() ? record.input.value : null)
  }

  _warnInvalidPrefill(texts) {
    console.warn(`Tick Tock Picker: the initial value ${texts.filter(Boolean).map(text => `"${text}"`).join(', ')} does not match the format or the constraints; the selection starts empty.`)
  }

  _captureFocus() { return captureFocus(this._element, this._menu) }
  _restoreFocus(state) { return restoreFocus(this._element, this._menu, state) }
  _label(key, option) {
    return label(this._config, key, option)
  }

  // The message of a text that cannot be read, with an example in the display format (#19).
  _formatMessage(key) {
    return this._label(key).replace('{format}', this._formatExample())
  }

  _buttonText(option, key) {
    return typeof this._config[option] === 'string' ? this._config[option] : this._label(key)
  }

  _resizePopup() {
    if (!this._menu) return
    this._menu.style.setProperty('--tick-tock-viewport-height', `${window.visualViewport?.height ?? window.innerHeight}px`)
    if (this._config.container) this._menu.dir = getComputedStyle(this._element).direction
    this._popper?.update()
  }

  _bindInteraction() {
    bindForm(this)
    if (!this._isPopup()) return
    this._scope.listenNative(document, 'pointerdown', event => {
      this._submitGesture = isSubmitter(this, event.target)
    }, true)
    this._listen(document, `focusin${this.constructor.EVENT_KEY}`, event => {
      if (this._isShown() && !this._element.contains(event.target) && !this._menu.contains(event.target) && !this._submitGesture) {
        this._dismiss('outside')
      }
    })
    for (const element of new Set([this._element, this._menu].filter(Boolean))) {
      this._listen(element, `keydown${this.constructor.EVENT_KEY}`, event => {
        if (event.key === 'Escape' && this._isShown()) {
          event.preventDefault()
          event.stopPropagation()
          this._dismiss('escape')
        } else if (event.key === 'Tab' && this._isShown()) {
          this._handleTab(event)
        } else if (event.key === 'ArrowDown' && this._inputs().includes(event.target)) {
          event.preventDefault()
          if (this._isShown() || this.show()) this._focusSelection()
        }
      })
    }
  }

  _handleTab(event) {
    const host = SelectorEngine.focusableChildren(this._element)
    const menu = this._config.container ? SelectorEngine.focusableChildren(this._menu) : []
    const controls = [...host, ...menu]
    const index = controls.indexOf(event.target)
    if ((index === 0 && event.shiftKey) || (index === controls.length - 1 && !event.shiftKey)) {
      const outside = SelectorEngine.focusableChildren(document.body).filter(element =>
        !this._element.contains(element) && !this._menu.contains(element))
      const next = event.shiftKey ? outside.filter(element => element.compareDocumentPosition(this._element) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1) :
        outside.find(element => this._element.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING)
      if (!this._dismiss('tab')) {
        event.preventDefault()
      } else if (next) {
        event.preventDefault()
        next.focus()
      }
    } else if (this._config.container && ((event.target === host.at(-1) && !event.shiftKey) || (event.target === menu[0] && event.shiftKey))) {
      event.preventDefault()
      const next = event.shiftKey ? host.at(-1) : menu[0]
      next?.focus()
    }
  }
  toggle() {
    return this._isShown() ? this._dismiss('toggle') : this.show()
  }

  show() {
    if (!this._element || this._rendering || this._action || !this._isPopup() || this._config.disabled || this._inputs().every(input => input.matches(':disabled')) || this._isShown()) {
      return false
    }
    this._action = true
    try {
      const event = this._triggerLifecycle('show', { reason: 'api' })
      if (!this._element || event.defaultPrevented) {
        return false
      }
      this._flushInput(false)
      if (!this._element) {
        return false
      }
      this._session = this._captureSelection()
      this._submitGesture = false
      this._resizePopup()
      try {
        this._setShown(true)
        this._syncView()
        this._focustrap.activate()
        this._createPopper()
      } catch (error) {
        this._setShown(false)
        this._popper?.destroy()
        this._popper = null
        this._focustrap.deactivate()
        this._session = null
        throw error
      }
      this._triggerLifecycle('shown', { reason: 'api' })
      return true
    } finally {
      if (this._element) {
        this._action = false
      }
    }
  }

  hide(reason = 'api') {
    return this._finishSession(null, reason)
  }

  confirm(reason = 'confirm') {
    return this._finishSession('confirm', reason)
  }

  cancel(reason = 'cancel') {
    return this._finishSession('cancel', reason)
  }

  _dismiss(reason, event) {
    if (event && isSubmitter(this, event.target)) {
      this._submitGesture = false
      return this.confirm('submit')
    }
    return this._hasFooter() ? this.cancel(reason) : this.hide(reason)
  }

  _finishSession(action, reason) {
    if (!this._element || this._rendering || this._action || !this._isShown()) {
      return false
    }
    this._action = true
    try {
      if (action !== 'cancel' && !this._flushInput(action === 'confirm')) {
        if (action === 'confirm') {
          this._inputs().find(input => !input.validity.valid)?.focus()
          return false
        }
      }
      if (!this._element) {
        return false
      }
      const event = this._triggerLifecycle('hide', { reason })
      if (!this._element || event.defaultPrevented) {
        return false
      }
      this._discardInput()
      if (action === 'cancel' && this._session) {
        this._restoreSelection(this._session)
      }
      if (!this._element) {
        return true
      }
      this._setShown(false)
      this._popper?.destroy()
      this._popper = null
      this._focustrap.deactivate(!['tab', 'outside'].includes(reason))
      this._session = null
      if (action) {
        this._triggerLifecycle(action, { ...this._selectionPayload(), reason })
      }
      if (this._element) {
        this._triggerLifecycle('hidden', { reason })
      }
      return true
    } finally {
      if (this._element) {
        this._action = false
      }
    }
  }

  _triggerLifecycle(name, payload) {
    return EventHandler.trigger(this._eventTarget(), this.constructor.eventName(name), payload)
  }

  _isShown() {
    return Boolean(this._element?.classList.contains('tick-tock-show') && this._isPopup())
  }

  _setShown(shown) {
    this._hostState.className('tick-tock-show', shown)
    // Expanded state belongs to the actual controls, rather than a generic host div.
    this._hostState.attribute('aria-expanded', null)
    for (const control of [...this._inputs(), this._indicatorElement].filter(Boolean)) {
      if (this._isPopup()) control.setAttribute('aria-expanded', String(shown))
      else control.removeAttribute('aria-expanded')
    }
    if (this._menu && this._config.container) {
      this._menu.classList.toggle('tick-tock-show', shown)
    }
  }
}

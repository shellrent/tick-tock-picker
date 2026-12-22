/**
 * --------------------------------------------------------------------------
 * This component is a modified version of the Bootstrap's base-component.js
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 * --------------------------------------------------------------------------
 */

import Data from './dom/data.js'
import Config from './util/config.js'
import HostState from './util/host.js'
import ResourceScope from './util/resource-scope.js'
import VERSION from './version.js'
import { getElement, getUID } from './util/index.js'
import { clickedWithin, keepClicked, trackClicks } from './util/clicked-node.js'

/**
 * Class definition
 */

class BaseComponent extends Config {
  constructor(element, config) {
    super()
    if (typeof document === 'undefined') {
      throw new Error('Tick Tock Picker requires a browser DOM to create an instance.')
    }

    element = getElement(element)
    if (!element) {
      return
    }

    Data.assertAvailable(element, this.constructor.DATA_KEY)
    this._previousInstance = Data.get(element, this.constructor.DATA_KEY)
    this._element = element
    // The element the instance was created on: the host or an adopted input (#11).
    this._source = element
    this._uid = getUID('tick-tock-')
    this._prepareHost?.(this._previousInstance)
    this._config = this._getConfig(config)

    this._scope = null
    this._hostState = null
    this._viewNodes = []
    this._leaving = null
    this._rendering = false
  }

  // Public
  dispose() {
    if (!this._element) {
      return
    }
    const element = this._element
    const source = this._source
    this._releaseView()
    this._releaseInputs?.()
    this._hostState?.restore()
    for (const node of new Set([element, source])) {
      if (Data.get(node, this.constructor.DATA_KEY) === this) {
        Data.remove(node, this.constructor.DATA_KEY)
      }
    }
    for (const property of Object.getOwnPropertyNames(this)) {
      this[property] = null
    }
  }

  // Private
  _listen(...args) {
    this._scope.listen(...args)
  }

  _renderView(config, state) {
    if (this._rendering) {
      throw new Error('A component cannot render reentrantly.')
    }
    const previous = { ...this }
    const element = this._element
    const initial = !this._scope
    const clicked = clickedWithin([element, this._menu])
    const shown = !initial && this._isShown?.()
    const hadFocus = element.contains(document.activeElement) || this._menu?.contains(document.activeElement)
    const focus = hadFocus ? this._captureFocus?.() : null
    let prepared
    try {
      this._rendering = true
      this._element = element.cloneNode(false)
      this._direction = getComputedStyle(element.isConnected ? element : this._source).direction
      this._config = config
      this._scope = new ResourceScope()
      this._viewNodes = []
      this._leaving = null
      this._popper = null
      this._focustrap = null
      this._prepareView(state)
      this._buildView()
      this._viewNodes = [...this._element.childNodes]
      // Prepare positioning before replacing a live popup, so failure leaves it intact.
      if (shown && this._isPopup() && !this._config.disabled) {
        this._createPopper()
      }
      prepared = { ...this }
    } catch (error) {
      this._releaseView()
      Object.assign(this, previous)
      throw error
    }
    Object.assign(this, previous)
    if (initial) {
      this._previousInstance?.dispose()
    } else {
      this._releaseView()
    }
    const hostState = this._hostState || new HostState(element)
    Object.assign(this, prepared, { _element: element, _hostState: hostState, _previousInstance: null, _rendering: false })
    hostState.restore()
    element.append(...this._viewNodes)
    this._attachInputs?.()
    if (this._config.container && this._menu) {
      this._config.container.append(this._menu)
    }
    this._applyHostState()
    // Before the listeners of the view: the delegated ones also run while capturing.
    trackClicks(this._scope, new Set([element, this._menu].filter(Boolean)))
    this._bindView()
    if (clicked) {
      this._keepClicked(clicked)
    }
    if (shown && this._isPopup() && !this._config.disabled) {
      this._resizePopup?.()
      this._setShown(true)
      this._syncVisibleView?.()
      this._focustrap.activate()
      this._popper.update()
    }
    if (initial) {
      for (const node of new Set([element, this._source])) {
        Data.set(node, this.constructor.DATA_KEY, this)
      }
    }
    if (hadFocus && !this._config.disabled) {
      if (!this._restoreFocus?.(focus)) this._focusInput?.()
    }
  }

  // Kept until the task after the click, or until dispose (GH-16).
  _keepClicked(clicked) {
    this._leaving = keepClicked(clicked, this._element, this._menu ?? this._element)
    if (this._leaving) {
      this._scope.timeout(() => {
        this._leaving.remove()
        this._leaving = null
      }, 0)
    }
  }

  _releaseView() {
    this._scope?.dispose()
    this._focustrap?.deactivate(false)
    this._popper?.destroy()
    this._disposeChildren?.()
    for (const node of this._viewNodes || []) {
      node.remove()
    }
    this._leaving?.remove()
    this._leaving = null
  }

  _isPopup() {
    return false
  }

  _getUpdatedConfig(patch) {
    return this._getConfig({ ...this._config, ...patch })
  }


  // Events start from the element the instance was created on, so a picker created on
  // an input notifies listeners on that input (#11) and on every ancestor.
  _eventTarget() {
    return this._source
  }

  _getConfig(config) {
    config = this._mergeConfigObj(config, this._source, this._inputDefaults?.())
    config = this._configAfterMerge(config)
    this._typeCheckConfig(config)
    return this._validateConfig(config)
  }

  _validateConfig(config) {
    return config
  }

  // Static
  static getInstance(element) {
    return Data.get(getElement(element), this.DATA_KEY)
  }

  static getOrCreateInstance(element, config = {}) {
    return this.getInstance(element) || new this(element, typeof config === 'object' ? config : null)
  }

  static get VERSION() {
    return VERSION
  }

  static get DATA_KEY() {
    return `tick-tock.${this.NAME}`
  }

  static get EVENT_KEY() {
    return `.${this.DATA_KEY}`
  }

  static eventName(name) {
    return `${name}${this.EVENT_KEY}`
  }
}

export default BaseComponent

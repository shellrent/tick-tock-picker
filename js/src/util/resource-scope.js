import EventHandler from '../dom/event-handler.js'

// One scope owns all listeners and timers created by one rendered view.
export default class ResourceScope {
  constructor() {
    this._listeners = []
    this._timers = new Set()
    this._disposed = false
  }

  listen(element, event, handler, delegationFunction) {
    if (!element || this._disposed) {
      return
    }
    const delegated = typeof handler === 'string'
    const callback = delegated ? delegationFunction : handler
    const owned = function (event) {
      return callback.call(this, event)
    }
    if (delegated) {
      EventHandler.on(element, event, handler, owned)
      this._listeners.push(() => EventHandler.off(element, event, handler, owned))
    } else {
      EventHandler.on(element, event, owned)
      this._listeners.push(() => EventHandler.off(element, event, owned))
    }
  }

  listenNative(element, event, callback, options) {
    if (!element || this._disposed) return
    const owned = function (event) { return callback.call(this, event) }
    const settings = typeof options === 'boolean' ? { capture: options } : { ...options }
    element.addEventListener(event, owned, settings)
    this._listeners.push(() => element.removeEventListener(event, owned, { capture: Boolean(settings.capture) }))
  }

  timeout(callback, delay) {
    if (this._disposed) {
      return null
    }
    const id = setTimeout(() => {
      this._timers.delete(id)
      if (!this._disposed) {
        callback()
      }
    }, delay)
    this._timers.add(id)
    return id
  }

  clearTimeout(id) {
    clearTimeout(id)
    this._timers.delete(id)
  }

  dispose() {
    if (this._disposed) {
      return
    }
    this._disposed = true
    for (const id of this._timers) {
      clearTimeout(id)
    }
    this._timers.clear()
    for (const remove of this._listeners.reverse()) {
      remove()
    }
    this._listeners = []
  }
}

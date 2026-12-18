/**
 * --------------------------------------------------------------------------
 * This is a modified version of the Bootstrap's dom/event-handler.js
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 * --------------------------------------------------------------------------
 */

/**
 * Constants
 */

const namespaceRegex = /[^.]*(?=\..*)\.|.*/
const stripNameRegex = /\..*/
const eventRegistry = new WeakMap() // No strong references to detached event targets.
let uidEvent = 1
// Optional extension point for integrations that mirror the library events in another
// event system (for example a separate, optional adapter). The core does not know which.
// A bridge receives (element, eventName, detail) before the native dispatch and may
// return { propagationStopped, immediatePropagationStopped, defaultPrevented,
// preventDefault } to align the two systems.
let eventBridge = null
const customEvents = {
  mouseenter: 'mouseover',
  mouseleave: 'mouseout'
}

const nativeEvents = new Set([
  'click',
  'dblclick',
  'mouseup',
  'mousedown',
  'contextmenu',
  'mousewheel',
  'DOMMouseScroll',
  'mouseover',
  'mouseout',
  'mousemove',
  'selectstart',
  'selectend',
  'keydown',
  'keypress',
  'keyup',
  'beforeinput',
  'paste',
  'orientationchange',
  'touchstart',
  'touchmove',
  'touchend',
  'touchcancel',
  'pointerdown',
  'pointermove',
  'pointerup',
  'pointerleave',
  'pointercancel',
  'gesturestart',
  'gesturechange',
  'gestureend',
  'focus',
  'blur',
  'change',
  'input',
  'reset',
  'select',
  'submit',
  'focusin',
  'focusout',
  'load',
  'unload',
  'beforeunload',
  'resize',
  'move',
  'DOMContentLoaded',
  'readystatechange',
  'error',
  'abort',
  'scroll'
])

/**
 * Private methods
 */

function getElementEvents(element) {
  if (!eventRegistry.has(element)) {
    eventRegistry.set(element, {})
  }
  return eventRegistry.get(element)
}

// `mouseenter` and `mouseleave` ride on `mouseover` and `mouseout`, which also fire when
// the pointer moves between descendants of the listening element. Drop those events, so the
// handler only sees the pointer entering or leaving `delegateTarget` itself.
// `Node.contains()` is inclusive, so this also covers `relatedTarget === delegateTarget`.
function isMouseEventWithinTarget(event) {
  const { delegateTarget, relatedTarget } = event

  return Boolean(relatedTarget && delegateTarget.contains(relatedTarget))
}

function bootstrapHandler(element, fn, handlerTypeEvent, typeEvent) {
  const isCustomMouseEvent = handlerTypeEvent in customEvents

  return function handler(event) {
    const pickerEvent = hydrateObj(event, { delegateTarget: element })

    if (isCustomMouseEvent && isMouseEventWithinTarget(pickerEvent)) {
      return
    }

    if (handler.oneOff) {
      removeHandler(element, getElementEvents(element), typeEvent, handler)
    }

    return fn.apply(element, [pickerEvent])
  }
}

function bootstrapDelegationHandler(element, selector, fn, handlerTypeEvent, typeEvent) {
  const isCustomMouseEvent = handlerTypeEvent in customEvents

  return function handler(event) {
    const domElements = element.querySelectorAll(selector)

    for (let { target } = event; target && target !== this; target = target.parentNode) {
      for (const domElement of domElements) {
        if (domElement !== target) {
          continue
        }

        const pickerEvent = hydrateObj(event, { delegateTarget: target })

        if (isCustomMouseEvent && isMouseEventWithinTarget(pickerEvent)) {
          return
        }

        if (handler.oneOff) {
          removeHandler(element, getElementEvents(element), typeEvent, handler)
        }

        return fn.apply(target, [pickerEvent])
      }
    }
  }
}

function findHandler(events, callable, handlerTypeEvent, delegationSelector, namespace) {
  return Object.values(events)
    .find(event => event.callable === callable && event.handlerTypeEvent === handlerTypeEvent && event.delegationSelector === delegationSelector && event.namespace === namespace)
}

// `typeEvent` is the DOM event type the listener is registered under. `handlerTypeEvent` is
// the type the caller asked for. The two differ only for `mouseenter` and `mouseleave`, which
// the registry must keep apart from the `mouseover` and `mouseout` listeners they share.
function normalizeParameters(originalTypeEvent, handler, delegationFunction) {
  const isDelegated = typeof handler === 'string'
  // TODO: tooltip passes `false` instead of selector, so we need to check
  const callable = isDelegated ? delegationFunction : (handler || delegationFunction)
  // Strip the namespace to get the plain event ('click.tick-tock.button' --> 'click')
  const baseTypeEvent = originalTypeEvent.replace(stripNameRegex, '')
  let typeEvent = customEvents[baseTypeEvent] || baseTypeEvent

  if (!nativeEvents.has(typeEvent)) {
    typeEvent = originalTypeEvent
  }

  const handlerTypeEvent = baseTypeEvent in customEvents ? baseTypeEvent : typeEvent

  return {
    isDelegated, callable, typeEvent, handlerTypeEvent,
    namespace: originalTypeEvent.replace(namespaceRegex, '').split('.').sort().join('.')
  }
}

function addHandler(element, originalTypeEvent, handler, delegationFunction, oneOff) {
  if (typeof originalTypeEvent !== 'string' || !element) {
    return
  }

  const { isDelegated, callable, typeEvent, handlerTypeEvent, namespace } = normalizeParameters(originalTypeEvent, handler, delegationFunction)
  const events = getElementEvents(element)
  const handlers = events[typeEvent] || (events[typeEvent] = {})
  const previousFunction = findHandler(handlers, callable, handlerTypeEvent, isDelegated ? handler : null, namespace)

  if (previousFunction) {
    previousFunction.oneOff = previousFunction.oneOff && oneOff

    return
  }

  const uid = `${namespace}::${uidEvent++}`
  const fn = isDelegated ?
    bootstrapDelegationHandler(element, handler, callable, handlerTypeEvent, typeEvent) :
    bootstrapHandler(element, callable, handlerTypeEvent, typeEvent)

  fn.delegationSelector = isDelegated ? handler : null
  fn.callable = callable
  fn.handlerTypeEvent = handlerTypeEvent
  fn.namespace = namespace
  fn.oneOff = oneOff
  fn.uidEvent = uid
  handlers[uid] = fn

  element.addEventListener(typeEvent, fn, isDelegated)
}

function removeHandler(element, events, typeEvent, handler) {
  element.removeEventListener(typeEvent, handler, Boolean(handler.delegationSelector))
  delete events[typeEvent][handler.uidEvent]
  if (!Object.keys(events[typeEvent]).length) {
    delete events[typeEvent]
  }
  if (!Object.keys(events).length) {
    eventRegistry.delete(element)
  }
}

// Namespaces are tokens: removing date-picker must preserve date-picker-extra.
function matchesNamespace(handlerNamespace, namespace) {
  const handlerTokens = handlerNamespace.split('.')
  return namespace.split('.').every(token => handlerTokens.includes(token))
}

function removeNamespacedHandlers(element, events, typeEvent, namespace) {
  const storeElementEvent = events[typeEvent] || {}

  for (const event of Object.values(storeElementEvent)) {
    if (matchesNamespace(event.namespace, namespace)) {
      removeHandler(element, events, typeEvent, event)
    }
  }
}

function getTypeEvent(event) {
  // allow to get the native events from namespaced events ('click.tick-tock.button' --> 'click')
  event = event.replace(stripNameRegex, '')
  return customEvents[event] || event
}

const EventHandler = {
  on(element, event, handler, delegationFunction) {
    addHandler(element, event, handler, delegationFunction, false)
  },

  one(element, event, handler, delegationFunction) {
    addHandler(element, event, handler, delegationFunction, true)
  },

  off(element, originalTypeEvent, handler, delegationFunction) {
    if (typeof originalTypeEvent !== 'string' || !element) {
      return
    }

    const { isDelegated, callable, typeEvent, handlerTypeEvent, namespace } = normalizeParameters(originalTypeEvent, handler, delegationFunction)
    // The caller gave a namespace when neither event type matches what they passed in.
    // `handlerTypeEvent` must take part, or plain `mouseenter` looks namespaced next to `mouseover`.
    const inNamespace = typeEvent !== originalTypeEvent && handlerTypeEvent !== originalTypeEvent
    const events = eventRegistry.get(element)
    if (!events) {
      return
    }
    const storeElementEvent = events[typeEvent] || {}
    const isNamespace = originalTypeEvent.startsWith('.')

    if (typeof callable !== 'undefined') {
      // Simplest case: handler is passed, remove that listener ONLY.
      if (!Object.keys(storeElementEvent).length) {
        return
      }

      for (const event of Object.values(storeElementEvent)) {
        if (event.callable === callable && event.handlerTypeEvent === handlerTypeEvent &&
            event.delegationSelector === (isDelegated ? handler : null) &&
            (!inNamespace || matchesNamespace(event.namespace, namespace))) {
          removeHandler(element, events, typeEvent, event)
        }
      }

      return
    }

    if (isNamespace) {
      for (const elementEvent of Object.keys(events)) {
        removeNamespacedHandlers(element, events, elementEvent, originalTypeEvent.slice(1))
      }
    }

    for (const event of Object.values(storeElementEvent)) {
      if (event.handlerTypeEvent === handlerTypeEvent && (!inNamespace || matchesNamespace(event.namespace, namespace))) {
        removeHandler(element, events, typeEvent, event)
      }
    }
  },

  trigger(element, event, args) {
    if (typeof event !== 'string' || !element) {
      return null
    }

    const typeEvent = getTypeEvent(event)
    const inNamespace = event !== typeEvent

    const bridged = inNamespace && eventBridge ? eventBridge(element, event, args) : null
    const bubbles = !bridged?.propagationStopped
    const nativeDispatch = !bridged?.immediatePropagationStopped
    const defaultPrevented = Boolean(bridged?.defaultPrevented)

    const evt = hydrateObj(new Event(event, { bubbles, cancelable: true }), args)

    if (defaultPrevented) {
      evt.preventDefault()
    }

    if (nativeDispatch) {
      element.dispatchEvent(evt)
    }

    if (evt.defaultPrevented && bridged?.preventDefault) {
      bridged.preventDefault()
    }

    return evt
  }
}

function hydrateObj(obj, meta = {}) {
  for (const [key, value] of Object.entries(meta)) {
    try {
      obj[key] = value
    } catch {
      Object.defineProperty(obj, key, {
        configurable: true,
        get() {
          return value
        }
      })
    }
  }

  return obj
}

export const setEventBridge = bridge => {
  eventBridge = typeof bridge === 'function' ? bridge : null
}

export default EventHandler

// Optional jQuery adapter. The core library has no knowledge of jQuery: everything that
// concerns it (plugins, event mirroring, jQuery objects, opt-out) lives in this module,
// which is used only when it is imported or loaded.
import { DatePicker, DateRangePicker, TimePicker, TimeRangePicker } from './index.esm.js'
import { setEventBridge } from './src/dom/event-handler.js'

const OPT_OUT_ATTRIBUTE = 'data-tick-tock-no-jquery'
const registrations = new WeakMap()
const methods = new Set(['show', 'hide', 'toggle', 'confirm', 'cancel', 'clear', 'reset', 'update', 'dispose'])
let bridgedjQuery = null

const optedOut = () => Boolean(document.body?.hasAttribute(OPT_OUT_ATTRIBUTE))
const isjQuery = value => Boolean(value?.fn?.jquery) && typeof value.Event === 'function'

// jQuery objects in the options (for example `container`) become the DOM element they wrap,
// because the core accepts only elements and selectors.
const unwrap = config => {
  if (!config || typeof config !== 'object') return {}
  return Object.fromEntries(Object.entries(config).map(([key, value]) => [key, value?.jquery ? value[0] : value]))
}
// Method arguments: `update` receives options, the others strings or nothing.
const unwrapArgument = value => {
  if (value?.jquery) return value[0]
  return value && Object.getPrototypeOf(value) === Object.prototype ? unwrap(value) : value
}

// Mirrors every namespaced library event as a jQuery event before the native dispatch,
// with the same semantics as Bootstrap: jQuery handlers can cancel the event or stop it.
const bridge = (element, name, detail) => {
  if (!bridgedjQuery || optedOut()) return null
  const event = bridgedjQuery.Event(name, detail)
  bridgedjQuery(element).trigger(event)
  return {
    propagationStopped: event.isPropagationStopped(),
    immediatePropagationStopped: event.isImmediatePropagationStopped(),
    defaultPrevented: event.isDefaultPrevented(),
    preventDefault: () => event.preventDefault()
  }
}

// Registers the plugins on a jQuery instance. Called automatically for window.jQuery;
// call it explicitly for an instance that is not global.
export function registerJQueryPlugins($) {
  if (!isjQuery($)) {
    throw new TypeError('A jQuery instance is required.')
  }
  if (typeof document === 'undefined') {
    throw new Error('The jQuery adapter requires a browser DOM.')
  }
  if (optedOut()) return
  const registered = registrations.get($) || new Map()
  registrations.set($, registered)
  bridgedjQuery = $
  setEventBridge(bridge)
  for (const Component of [DatePicker, DateRangePicker, TimePicker, TimeRangePicker]) {
    const name = `tickTock${Component.NAME.split('-').map(part => part[0].toUpperCase() + part.slice(1)).join('')}`
    if (registered.has(name) && $.fn[name] === registered.get(name)) continue
    const previous = $.fn[name]
    const plugin = function (config, ...args) {
      if (typeof config === 'string' && !methods.has(config)) {
        throw new TypeError(`No method named "${config}"`)
      }
      return this.each(function () {
        const instance = Component.getOrCreateInstance(this, unwrap(config))
        if (typeof config === 'string') instance[config](...args.map(unwrapArgument))
      })
    }
    plugin.Constructor = Component
    plugin.noConflict = () => {
      if ($.fn[name] === plugin) $.fn[name] = previous
      return plugin
    }
    $.fn[name] = plugin
    registered.set(name, plugin)
  }
}

// Loading the adapter in a page that already has jQuery registers the plugins; if jQuery
// is added later in the same page load, the registration happens at DOMContentLoaded.
const registerGlobal = () => {
  if (isjQuery(window.jQuery)) registerJQueryPlugins(window.jQuery)
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  registerGlobal()
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', registerGlobal, { once: true })
  }
}

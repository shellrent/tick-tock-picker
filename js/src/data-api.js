// Data API (#24): the components that markup can create, init(root) and the document
// listeners shared by every picker. Importing this module only records the components;
// the click and keyup listeners on the document are added with the first picker, and the
// markup is initialized by init() or by startAutoInit() at DOMContentLoaded.
import EventHandler from './dom/event-handler.js'

const TOGGLE_ATTRIBUTE = 'data-tick-tock-toggle'
const NO_AUTO_INIT_ATTRIBUTE = 'data-tick-tock-no-auto-init'
const EVENT_KEY = '.tick-tock.data-api'

const components = new Map()
let listening = false

/** Records a component for the markup with `data-tick-tock-toggle="<NAME>"`. */
export const registerComponent = Component => {
  components.set(Component.NAME, Component)
}

// A click or Tab outside an open popup closes it, for every registered picker class.
const dismissOutside = event => {
  for (const Component of components.values()) {
    Component.clearMenus?.(event)
  }
}

/** Adds the shared document listeners once, when the first picker is created. */
export const listenOutside = () => {
  if (listening) {
    return
  }
  listening = true
  EventHandler.on(document, `click${EVENT_KEY}`, dismissOutside)
  EventHandler.on(document, `keyup${EVENT_KEY}`, dismissOutside)
}

// Elements, documents and fragments, also from another frame.
const isRoot = root => [Node.ELEMENT_NODE, Node.DOCUMENT_NODE, Node.DOCUMENT_FRAGMENT_NODE].includes(root?.nodeType) &&
  typeof root.querySelectorAll === 'function'

/**
 * Creates the missing instances for the elements with `data-tick-tock-toggle` inside
 * root, and root itself when it has the attribute. Existing instances are kept, so calling
 * it again creates no duplicates. An element whose configuration is invalid does not stop
 * the others: the errors are thrown together at the end.
 */
export const init = (root = globalThis.document) => {
  if (typeof document === 'undefined') {
    throw new Error('Tick Tock Picker requires a browser DOM to initialize the markup.')
  }
  if (!isRoot(root)) {
    throw new TypeError('init() expects a document, an element or a document fragment.')
  }
  const selector = `[${TOGGLE_ATTRIBUTE}]`
  const elements = [...(root.nodeType === Node.ELEMENT_NODE && root.matches(selector) ? [root] : []), ...root.querySelectorAll(selector)]
  const errors = []
  for (const element of elements) {
    const Component = components.get(element.getAttribute(TOGGLE_ATTRIBUTE))
    if (!Component) {
      continue
    }
    try {
      Component.getOrCreateInstance(element)
    } catch (error) {
      errors.push(error)
    }
  }
  if (errors.length === 1) {
    throw errors[0]
  }
  if (errors.length > 1) {
    throw new AggregateError(errors, `Tick Tock Picker could not initialize ${errors.length} elements.`)
  }
}

const autoInitDisabled = () =>
  [document.documentElement, document.body].some(element => element?.hasAttribute(NO_AUTO_INIT_ATTRIBUTE))

/**
 * Initializes the document at DOMContentLoaded, or at once when the document has already
 * been parsed, unless `data-tick-tock-no-auto-init` is on <html> or <body>. Called by the
 * entry points after every component has been registered; nothing happens without a DOM.
 */
export const startAutoInit = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return
  }
  const run = () => {
    if (!autoInitDisabled()) {
      init(document)
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run, { once: true })
  } else {
    run()
  }
}

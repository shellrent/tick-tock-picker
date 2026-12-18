/**
 * --------------------------------------------------------------------------
 * This is a modified version of the Bootstrap's dom/data.js
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 * --------------------------------------------------------------------------
 */

/**
 * Constants
 */

const elementMap = new Map()

export default {
  set(element, key, instance) {
    if (!elementMap.has(element)) {
      elementMap.set(element, new Map())
    }

    const instanceMap = elementMap.get(element)

    this.assertAvailable(element, key)

    instanceMap.set(key, instance)
  },

  assertAvailable(element, key) {
    const instances = elementMap.get(element)
    if (instances && !instances.has(key) && instances.size !== 0) {
      throw new TypeError(`Tick Tock Picker allows only one component per element. Bound instance: ${Array.from(instances.keys())[0]}.`)
    }
  },

  get(element, key) {
    if (elementMap.has(element)) {
      return elementMap.get(element).get(key) || null
    }

    return null
  },

  remove(element, key) {
    if (!elementMap.has(element)) {
      return
    }

    const instanceMap = elementMap.get(element)

    instanceMap.delete(key)

    // free up element references if there are no instances left for an element
    if (instanceMap.size === 0) {
      elementMap.delete(element)
    }
  }
}

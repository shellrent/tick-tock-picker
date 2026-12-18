/**
 * --------------------------------------------------------------------------
 * This is a modified version of the Bootstrap's dom/manipulator.js
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 * --------------------------------------------------------------------------
 */

function normalizeData(value) {
  if (value === 'true') {
    return true
  }

  if (value === 'false') {
    return false
  }

  if (value === Number(value).toString()) {
    return Number(value)
  }

  // An empty attribute stays an empty string: Config gives it a meaning from the type of
  // the option (see Config#_mergeConfigObj, #30).
  if (value === 'null') {
    return null
  }

  if (value === '' || typeof value !== 'string') {
    return value
  }

  // JSON first: a value such as {"url": "/search/%QUERY"} contains a "%" that
  // decodeURIComponent rejects (#30); the encoded form of Bootstrap stays as a fallback.
  try {
    return JSON.parse(value)
  } catch {
    try {
      return JSON.parse(decodeURIComponent(value))
    } catch {
      return value
    }
  }
}

function normalizeDataKey(key) {
  return key.replace(/[A-Z]/g, chr => `-${chr.toLowerCase()}`)
}

const Manipulator = {
  setDataAttribute(element, key, value) {
    element.setAttribute(`data-tick-tock-${normalizeDataKey(key)}`, value)
  },

  removeDataAttribute(element, key) {
    element.removeAttribute(`data-tick-tock-${normalizeDataKey(key)}`)
  },

  getDataAttributes(element) {
    if (!element) {
      return {}
    }

    const attributes = {}
    const tickTockKeys = Object.keys(element.dataset).filter(key => /^tickTock[A-Z]/.test(key) && key !== 'tickTockConfig')

    for (const key of tickTockKeys) {
      let pureKey = key.replace(/^tickTock/, '')
      pureKey = pureKey.charAt(0).toLowerCase() + pureKey.slice(1)
      attributes[pureKey] = normalizeData(element.dataset[key])
    }

    return attributes
  },

  getDataAttribute(element, key) {
    return normalizeData(element.getAttribute(`data-tick-tock-${normalizeDataKey(key)}`))
  },

  // The JSON object of an attribute such as data-tick-tock-config. Missing or empty is an
  // empty object; anything else must be a JSON object, or a TypeError says why, so that a
  // mistake in the markup is not silently ignored (#30).
  getJsonAttribute(element, key) {
    const name = `data-tick-tock-${normalizeDataKey(key)}`
    const value = element.getAttribute(name)
    if (value === null || !value.trim()) {
      return {}
    }

    let parsed
    try {
      parsed = JSON.parse(value)
    } catch (error) {
      throw new TypeError(`The ${name} attribute does not contain valid JSON: ${error.message}`, { cause: error })
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new TypeError(`The ${name} attribute must contain a JSON object.`)
    }

    return parsed
  }
}

export default Manipulator

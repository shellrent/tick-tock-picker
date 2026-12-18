/**
 * --------------------------------------------------------------------------
 * This is a modified version of the Bootstrap's util/config.js
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 * --------------------------------------------------------------------------
 */

import Manipulator from '../dom/manipulator.js'
import { isElement, toType } from './index.js'

/**
 * Constants
 */

const DISALLOWED_ATTRIBUTES = new Set(['sanitize', 'allowList', 'sanitizeFn'])

const accepts = (expectedTypes, type) => new RegExp(expectedTypes).test(type)

// An empty attribute is the presence of the option, as for the boolean attributes of HTML:
// true when the option accepts a boolean or is not declared, otherwise null or the empty
// string, as its type allows (#30).
const emptyAttributeValue = expectedTypes => {
  if (expectedTypes === undefined || accepts(expectedTypes, 'boolean')) {
    return true
  }

  if (!accepts(expectedTypes, 'null') && accepts(expectedTypes, 'string')) {
    return ''
  }

  return null
}

/**
 * Class definition
 */

class Config {
  // Getters
  static get Default() {
    return {}
  }

  static get DefaultType() {
    return {}
  }

  static get NAME() {
    throw new Error('You have to implement the static method "NAME", for each component!')
  }

  _getConfig(config) {
    config = this._mergeConfigObj(config)
    config = this._configAfterMerge(config)
    this._typeCheckConfig(config)
    return config
  }

  _configAfterMerge(config) {
    return config
  }

  // Precedence: defaults, values derived from adopted inputs (#11), markup, JavaScript.
  _mergeConfigObj(config, element, derived = {}) {
    const jsonConfig = isElement(element) ? Manipulator.getJsonAttribute(element, 'config') : {}
    const attributes = isElement(element) ? Manipulator.getDataAttributes(element) : {}
    for (const [key, value] of Object.entries(attributes)) {
      if (value === '') {
        attributes[key] = emptyAttributeValue(this.constructor.DefaultType[key])
      }
    }

    const markupConfig = { ...jsonConfig, ...attributes }

    for (const key of DISALLOWED_ATTRIBUTES) {
      delete markupConfig[key]
    }

    return {
      ...this.constructor.Default,
      ...derived,
      ...markupConfig,
      ...(typeof config === 'object' ? config : {})
    }
  }

  _typeCheckConfig(config, configTypes = this.constructor.DefaultType) {
    for (const [property, expectedTypes] of Object.entries(configTypes)) {
      const value = config[property]
      const valueType = isElement(value) ? 'element' : toType(value)

      if (!accepts(expectedTypes, valueType)) {
        throw new TypeError(
          `${this.constructor.NAME.toUpperCase()}: Option "${property}" provided type "${valueType}" but expected type "${expectedTypes}".`
        )
      }
    }
  }
}

export default Config

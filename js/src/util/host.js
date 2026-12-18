// Track only changes owned by the component; application nodes/classes survive.
export default class HostState {
  constructor(element) {
    this._element = element
    this._originalClasses = new Set(element.classList)
    this._hadClass = element.hasAttribute('class')
    this._ownedClasses = new Set()
    this._attributes = new Map()
  }

  className(name, enabled) {
    if (!name) {
      return
    }
    this._ownedClasses.add(name)
    this._element.classList.toggle(name, Boolean(enabled))
  }

  attribute(name, value) {
    if (!this._attributes.has(name)) {
      this._attributes.set(name, this._element.getAttribute(name))
    }
    if (value === null) {
      this._element.removeAttribute(name)
    } else {
      this._element.setAttribute(name, value)
    }
  }

  restore() {
    for (const name of this._ownedClasses) {
      this._element.classList.toggle(name, this._originalClasses.has(name))
    }
    // dispose() gives back the same markup: no empty class attribute is left behind.
    if (!this._hadClass && this._element.classList.length === 0) {
      this._element.removeAttribute('class')
    }
    for (const [name, value] of this._attributes) {
      if (value === null) {
        this._element.removeAttribute(name)
      } else {
        this._element.setAttribute(name, value)
      }
    }
  }
}

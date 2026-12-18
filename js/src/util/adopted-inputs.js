// Inputs already written in the page (#11). The picker adopts them instead of creating
// its own: the same nodes keep their attributes, label, form and value, and dispose()
// gives them back in their place, with their original attributes and the current text.
//
// A render builds its view with a fresh proxy input; only after the render succeeded the
// adopted input takes the place of the proxy. A failed update never touches it.

// Attributes decided by the picker configuration (whose defaults come from the adopted
// input): while the picker is active they follow the proxy, on dispose they go back.
const OWNED = [
  'autocomplete', 'type', 'name', 'id', 'placeholder', 'required', 'disabled', 'readonly', 'role',
  'aria-label', 'aria-describedby', 'aria-invalid', 'aria-errormessage', 'aria-autocomplete',
  'aria-haspopup', 'aria-controls', 'aria-expanded'
]

const isTextInput = node => node instanceof HTMLInputElement && node.type === 'text'

/**
 * The inputs of a host: the input itself, or in a container the inputs marked with
 * data-tick-tock-role="start|end", otherwise its first and second child text inputs.
 * Returns [start, end], with null where the picker creates its own input.
 */
export const findInputs = element => {
  if (isTextInput(element)) {
    return [element, null]
  }
  const marked = role => [...element.querySelectorAll(`input[data-tick-tock-role="${role}"]`)].find(isTextInput) ?? null
  const children = [...element.children].filter(child => isTextInput(child) && !child.hasAttribute('data-tick-tock-role'))
  const start = marked('start') ?? children.shift() ?? null
  return [start, marked('end') ?? children.shift() ?? null]
}

/** The record of an adopted input: the node and a copy of its original attributes. */
export const adoptInput = input => ({
  input,
  attributes: [...input.attributes].map(({ name, value }) => [name, value]),
  marker: null
})

/** The original attributes of an adopted input, by name. */
export const originalAttributes = record => Object.fromEntries(record.attributes)

const restoreAttributes = (input, attributes) => {
  for (const { name } of [...input.attributes]) {
    input.removeAttribute(name)
  }
  for (const [name, value] of attributes) {
    input.setAttribute(name, value)
  }
}

/**
 * Puts the adopted input in place of the proxy built by the render, with the attributes
 * and the text of the proxy. The first time it leaves `marker` (or a comment) where the
 * input was, to give it back on dispose. The value attribute, the native reset baseline,
 * stays the one written by the server.
 */
export const attachInput = (record, proxy, marker = null) => {
  const { input } = record
  if (!record.marker) {
    record.marker = marker ?? document.createComment('tick-tock-input')
    input.replaceWith(record.marker)
  }
  restoreAttributes(input, record.attributes)
  for (const name of OWNED) {
    input.removeAttribute(name)
  }
  for (const { name, value } of proxy.attributes) {
    if (name !== 'value' && name !== 'class') {
      input.setAttribute(name, value)
    }
  }
  input.classList.add(...proxy.classList)
  input.setCustomValidity('')
  const text = proxy.value
  proxy.replaceWith(input)
  input.value = text
  return input
}

/** Gives the input back in its original place, with its attributes and the current text. */
export const releaseInput = record => {
  const { input, marker } = record
  if (!marker) {
    return
  }
  const text = input.value
  restoreAttributes(input, record.attributes)
  input.setCustomValidity('')
  marker.replaceWith(input)
  input.value = text
  record.marker = null
}

import { label } from './labels.js'

export const createIconButton = (className, text, disabled) => {
  const button = document.createElement('button')
  button.className = className
  button.type = 'button'
  button.disabled = disabled
  button.setAttribute('aria-label', text)
  return button
}

export const createFeedback = picker => {
  const feedback = document.createElement('div')
  feedback.id = `${picker._uid}-feedback`
  feedback.className = 'tick-tock-feedback'
  feedback.setAttribute('role', 'status')
  feedback.setAttribute('aria-live', 'polite')
  feedback.hidden = true
  const help = document.createElement('p')
  help.id = `${picker._uid}-format`
  help.className = 'tick-tock-visually-hidden'
  help.textContent = label(picker._config, 'format').replace('{format}', picker._formatExample())
  picker._element.append(help, feedback)
  picker._feedback = feedback
  picker._formatHelp = help
}

export const bindInputAccessibility = picker => {
  const config = picker._config
  const inputs = picker._inputs()
  const ranged = inputs.length === 2
  for (const [index, input] of inputs.entries()) {
    const explicit = ranged ? config[index === 0 ? 'ariaStartLabel' : 'ariaEndLabel'] : config.ariaLabel
    if (explicit || !input.labels?.length) {
      input.setAttribute('aria-label', explicit ?? label(config, picker._inputLabelKey(index)))
    }
    input.setAttribute('aria-describedby', [config.ariaDescribedBy, picker._formatHelp.id, picker._feedback.id].filter(Boolean).join(' '))
    input.setAttribute('aria-invalid', String(config.invalid))
    if (picker._isPopup()) {
      input.setAttribute('role', 'combobox')
      input.setAttribute('aria-autocomplete', 'none')
      input.setAttribute('aria-haspopup', 'dialog')
      input.setAttribute('aria-controls', picker._menu.id)
      input.setAttribute('aria-expanded', 'false')
    }
  }
  if (picker._menu) {
    if (config.container) picker._menu.dir = getComputedStyle(picker._element).direction
    picker._menu.setAttribute('role', 'dialog')
    picker._menu.setAttribute('aria-modal', 'false')
    picker._menu.setAttribute('aria-label', config.ariaDialogLabel ?? label(config, picker._dialogLabelKey()))
  }
  if (picker._indicatorElement && picker._menu) {
    picker._indicatorElement.setAttribute('aria-haspopup', 'dialog')
    picker._indicatorElement.setAttribute('aria-controls', picker._menu.id)
    picker._indicatorElement.setAttribute('aria-expanded', 'false')
  }
}

// Shows the errors of the fields ({ reason, message } or null) and notifies the change.
export const showValidation = (picker, errors) => {
  const messages = errors.map(error => error?.message ?? '')
  const inputs = picker._inputs()
  const error = messages.find(Boolean) || ''
  for (const [index, input] of inputs.entries()) {
    input.setCustomValidity(messages[index] || '')
    input.setAttribute('aria-invalid', String(Boolean(messages[index])))
    if (messages[index]) input.setAttribute('aria-errormessage', picker._feedback.id)
    else input.removeAttribute('aria-errormessage')
  }
  picker._feedback.textContent = error
  picker._feedback.hidden = !error
  if (picker._timePickerBody) {
    picker._timePickerBody.setAttribute('aria-invalid', String(Boolean(error)))
    picker._timePickerBody.setAttribute('aria-describedby', `${picker._formatHelp.id} ${picker._feedback.id}`)
  }
  picker._popper?.update()
  picker._queueValidity()
}

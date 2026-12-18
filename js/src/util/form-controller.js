const getForm = picker => picker._inputs().find(input => input.form)?.form ?? null

export const isSubmitter = (picker, target) => {
  const control = target?.closest?.('button, input')
  const form = getForm(picker)
  return Boolean(form && control && ['submit', 'image'].includes(control.type) && control.form === form)
}

export const bindForm = picker => {
  const inputs = picker._inputs()
  if (!inputs.length) return
  const initialForm = getForm(picker)
  const scope = picker._scope
  const handle = event => {
    const form = getForm(picker)
    if (!form || event.target !== form || picker._formAction) return
    if (event.type === 'reset') {
      if (event.defaultPrevented) return
      try {
        picker._validateReset()
      } catch {
        event.preventDefault()
        picker._feedback.hidden = false
        picker._feedback.textContent = picker._label('resetBlocked')
        return
      }
      // Trusted reset events may run a microtask checkpoint between listeners and
      // before the browser's default reset. Wait for both before touching the model.
      scope.timeout(() => {
        if (event.defaultPrevented) return
        picker.reset()
        if (!picker._element) return
        picker._session = picker._isShown() ? picker._captureSelection() : null
        if (picker._isShown()) picker.hide('reset')
      }, 0)
      return
    }
    if (inputs.every(input => input.matches(':disabled'))) return
    picker._formAction = true
    try {
      const validate = event.type === 'submit' && !form.noValidate && !event.submitter?.formNoValidate
      const valid = picker._flushInput(validate)
      if (!picker._element) return
      if (event.type === 'submit') {
        if (!valid && validate) {
          event.preventDefault()
          picker._inputs().find(input => !input.validity.valid)?.reportValidity()
        } else if (picker._isShown()) {
          const closed = valid ? picker.confirm('submit') : picker.hide('submit')
          if (!closed) event.preventDefault()
        }
      }
    } finally {
      if (picker._element) picker._formAction = false
    }
  }
  for (const type of ['submit', 'reset', 'formdata']) {
    scope.listenNative(initialForm, type, handle, true)
    // Reparenting a connected host follows its current native form association.
    scope.listenNative(document, type, event => {
      if (getForm(picker) !== initialForm) handle(event)
    }, true)
  }
  for (const input of inputs) {
    scope.listenNative(input, 'invalid', event => {
      picker._validateForForm()
      if (input.hidden) {
        event.preventDefault()
        picker._focusSelection()
      }
    })
  }
}

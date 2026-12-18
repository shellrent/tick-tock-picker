'use client'

import { useEffect, useRef, useState } from 'react'
import { DatePicker } from '@shellrent/tick-tock-picker'

export default function BookingPicker() {
  const host = useRef(null)
  const [value, setValue] = useState('')
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    if (!visible) return
    const element = host.current
    const picker = new DatePicker(element, {
      locale: 'it-IT', inputId: 'arrival', name: 'arrival', footer: true, date: '2026-10-01'
    })
    const onConfirm = event => setValue(event.date instanceof Date ? event.date.toLocaleDateString('it-IT') : event.date ?? '')
    element.addEventListener(DatePicker.eventName('confirm'), onConfirm)
    return () => {
      element.removeEventListener(DatePicker.eventName('confirm'), onConfirm)
      picker.dispose()
    }
  }, [visible])
  return <>
    <button type="button" onClick={() => setVisible(current => !current)}>Mostra/nascondi picker</button>
    {visible && <form onSubmit={event => event.preventDefault()}>
      <label htmlFor="arrival">Arrivo</label><div ref={host} id="date" />
      <button type="submit">Conferma</button><button type="reset">Ripristina</button>
    </form>}
    <output aria-live="polite">{value}</output>
  </>
}

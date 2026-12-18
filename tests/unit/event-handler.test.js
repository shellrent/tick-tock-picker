import { describe, expect, it, vi } from 'vitest'
import EventHandler from '../../js/src/dom/event-handler.js'

describe('event namespace isolation', () => {
  it.each(['click', 'selected'])('removes only the requested component namespace for %s', type => {
    const element = new EventTarget()
    const own = vi.fn()
    const similar = vi.fn()
    const unrelated = vi.fn()
    EventHandler.on(element, `${type}.tick-tock.date-picker`, own)
    EventHandler.on(element, `${type}.tick-tock.date-picker-extra`, similar)
    EventHandler.on(element, `${type}.application`, unrelated)

    EventHandler.off(element, '.tick-tock.date-picker')
    for (const event of new Set([type, `${type}.tick-tock.date-picker`, `${type}.tick-tock.date-picker-extra`, `${type}.application`])) {
      element.dispatchEvent(new Event(event))
    }
    expect(own).not.toHaveBeenCalled()
    expect(similar).toHaveBeenCalledOnce()
    expect(unrelated).toHaveBeenCalledOnce()
    EventHandler.off(element, '.tick-tock')
    EventHandler.off(element, '.application')
  })

  it('matches namespace tokens when removing a native event type', () => {
    const element = new EventTarget()
    const own = vi.fn()
    const similar = vi.fn()
    EventHandler.on(element, 'click.tick-tock.date-picker', own)
    EventHandler.on(element, 'click.tick-tock.date', similar)
    EventHandler.off(element, 'click.tick-tock.date-picker')
    element.dispatchEvent(new Event('click'))
    expect(own).not.toHaveBeenCalled()
    expect(similar).toHaveBeenCalledOnce()
    EventHandler.off(element, 'click')
  })

  it('keeps registrations of the same callback in separate namespaces independent', () => {
    const element = new EventTarget()
    const callback = vi.fn()
    EventHandler.on(element, 'click.application', callback)
    EventHandler.on(element, 'click.tick-tock.date-picker', callback)
    EventHandler.off(element, 'click.tick-tock.date-picker', callback)
    element.dispatchEvent(new Event('click'))
    expect(callback).toHaveBeenCalledOnce()
    EventHandler.off(element, 'click')
  })

  it('removes a one-off callback from its namespace without removing another registration', () => {
    const element = new EventTarget()
    const callback = vi.fn()
    EventHandler.one(element, 'click.tick-tock.date-picker', callback)
    EventHandler.on(element, 'click.application', callback)
    element.dispatchEvent(new Event('click'))
    element.dispatchEvent(new Event('click'))
    expect(callback).toHaveBeenCalledTimes(3)
    EventHandler.off(element, 'click')
  })
})

describe('one-off registration isolation', () => {
  it('removes only itself when another namespace contains its namespace tokens', () => {
    const element = new EventTarget()
    const callback = vi.fn()
    EventHandler.one(element, 'click.tick-tock', callback)
    EventHandler.on(element, 'click.tick-tock.date-picker', callback)
    element.dispatchEvent(new Event('click'))
    element.dispatchEvent(new Event('click'))
    expect(callback).toHaveBeenCalledTimes(3)
    EventHandler.off(element, 'click')
  })
})

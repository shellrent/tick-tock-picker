import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clickedWithin, keepClicked, trackClicks } from '../../js/src/util/clicked-node.js'
import ResourceScope from '../../js/src/util/resource-scope.js'

// The memory of the click without a DOM (GH-16): the browser suite clicked-node.spec.js
// covers real clicks, focus, forms and dispose.
const tree = (...members) => ({ contains: node => members.includes(node) })
const click = (node, target) => {
  const event = new Event('click')
  Object.defineProperty(event, 'target', { value: target })
  node.dispatchEvent(event)
}

describe('clicked element (GH-16)', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.runAllTimers()
    vi.useRealTimers()
  })

  it('is remembered until the task after its click, only for the nodes that hold it', async () => {
    const host = new EventTarget()
    const cell = {}
    trackClicks(new ResourceScope(), [host])
    expect(clickedWithin([tree(cell)])).toBe(null)
    click(host, cell)
    await Promise.resolve()
    expect(clickedWithin([undefined, tree(cell)])).toBe(cell)
    expect(clickedWithin([tree()])).toBe(null)
    vi.runAllTimers()
    expect(clickedWithin([tree(cell)])).toBe(null)
  })

  it('is not remembered after the scope of the view is disposed', () => {
    const host = new EventTarget()
    const cell = {}
    const scope = new ResourceScope()
    trackClicks(scope, [host])
    scope.dispose()
    click(host, cell)
    expect(clickedWithin([tree(cell)])).toBe(null)
  })

  it('puts back only a removed fragment, hidden and with its fields disabled', () => {
    const host = {}
    const place = { append: vi.fn() }
    const field = { disabled: false }
    const fragment = { ...tree(), setAttribute: vi.fn(), style: { setProperty: vi.fn() }, querySelectorAll: () => [field] }
    expect(keepClicked({ getRootNode: () => tree(host) }, host, place)).toBe(null)
    expect(keepClicked({ getRootNode: () => tree(place) }, host, place)).toBe(null)
    expect(place.append).not.toHaveBeenCalled()
    expect(keepClicked({ getRootNode: () => fragment }, host, place)).toBe(fragment)
    expect(place.append).toHaveBeenCalledExactlyOnceWith(fragment)
    expect(fragment.style.setProperty).toHaveBeenCalledWith('display', 'none', 'important')
    expect(field.disabled).toBe(true)
  })
})

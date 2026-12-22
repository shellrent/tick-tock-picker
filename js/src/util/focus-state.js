import { LEAVING_SELECTOR } from './clicked-node.js'

const nodes = (host, menu, selector) => [...new Set([
  ...(host.matches(selector) ? [host] : []), ...host.querySelectorAll(selector),
  ...(menu && !host.contains(menu) ? menu.querySelectorAll(selector) : [])
])].filter(node => !node.closest(LEAVING_SELECTOR))
const dateValue = element => (element.matches('[data-tick-tock-date]') ? element : element.querySelector('[data-tick-tock-date]'))?.getAttribute('data-tick-tock-date')
const navigation = ['double-prev', 'prev', 'month', 'year', 'next', 'double-next']

export const captureFocus = (host, menu) => {
  const active = host.ownerDocument.activeElement
  if (!active || (!host.contains(active) && !menu?.contains(active))) return null
  if (active.id) return { id: active.id }
  const panel = active.closest('.tick-tock-calendar')
  if (panel) {
    const index = nodes(host, menu, '.tick-tock-calendar').indexOf(panel)
    if (active.matches('[data-tick-tock-focusable]')) return { kind: 'calendar', date: dateValue(active), index }
    const action = navigation.find(name => active.classList.contains(`tick-tock-button-${name}`))
    if (action) return { kind: 'navigation', action, index }
  }
  const part = ['hours', 'minutes', 'seconds', 'meridiem'].find(name =>
    active.matches(`.tick-tock-${name}, [data-tick-tock-${name}]`))
  if (part) {
    const owner = active.closest('[data-tick-tock-toggle="time-picker"]')
    return { kind: 'time', part, owner: Math.max(0, nodes(host, menu, '[data-tick-tock-toggle="time-picker"]').indexOf(owner)), value: active.getAttribute(`data-tick-tock-${part}`) }
  }
  if (active.matches('button')) return { kind: 'button', index: nodes(host, menu, 'button').indexOf(active) }
  return null
}

export const restoreFocus = (host, menu, state) => {
  if (!state) return false
  let target
  if (state.id) {
    const element = host.ownerDocument.getElementById(state.id)
    if (host.contains(element) || menu?.contains(element)) target = element
  } else if (state.kind === 'calendar' || state.kind === 'navigation') {
    const panels = nodes(host, menu, '.tick-tock-calendar')
    const panel = panels[Math.min(state.index, panels.length - 1)]
    if (state.kind === 'navigation') target = panel?.querySelector(`.tick-tock-button-${state.action}`)
    else target = [...(panel?.querySelectorAll('[data-tick-tock-focusable]') || [])].find(element => dateValue(element) === state.date)
  } else if (state.kind === 'time') {
    const owner = nodes(host, menu, '[data-tick-tock-toggle="time-picker"]')[state.owner]
    const scope = owner || menu || host
    target = state.value === null ? scope.querySelector(`select.tick-tock-${state.part}`) : scope.querySelector(`[data-tick-tock-${state.part}="${state.value}"]`)
    if (!target && menu) target = state.value === null ? menu.querySelector(`select.tick-tock-${state.part}`) : menu.querySelector(`[data-tick-tock-${state.part}="${state.value}"]`)
  } else if (state.kind === 'button') target = nodes(host, menu, 'button')[state.index]
  if (!target || target.matches(':disabled, [hidden], [aria-disabled="true"]')) return false
  target.focus({ preventScroll: true })
  return host.ownerDocument.activeElement === target
}

// Keyboard movement in the calendar grids, on days without time zone (#29).
export const moveCalendarFocus = (date, key, { view = 'days', rtl = false, firstDayOfWeek = 1, shiftKey = false } = {}) => {
  const horizontal = (key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1)
  const page = key === 'PageDown' ? 1 : -1
  const vertical = key === 'ArrowDown' ? 1 : -1
  const arrows = key === 'ArrowRight' || key === 'ArrowLeft'
  const verticalArrows = key === 'ArrowDown' || key === 'ArrowUp'
  const paging = key === 'PageDown' || key === 'PageUp'
  if (view === 'days') {
    if (arrows) return date.add({ days: horizontal })
    if (verticalArrows) return date.add({ weeks: vertical })
    if (key === 'Home') return date.startOf('week', firstDayOfWeek)
    if (key === 'End') return date.endOf('week', firstDayOfWeek)
    if (paging) return date.add(shiftKey ? { years: page } : { months: page })
    return date
  }
  if (view === 'years') {
    if (arrows) return date.add({ years: horizontal })
    if (verticalArrows) return date.add({ years: vertical * 3 })
    if (paging) return date.add({ years: page * (shiftKey ? 100 : 10) })
    return date
  }
  const step = view === 'quarters' ? 3 : 1
  if (arrows) return date.add({ months: horizontal * step })
  if (verticalArrows) return date.add({ months: vertical * (view === 'quarters' ? 12 : 3) })
  if (paging) return date.add({ years: page * (shiftKey ? 10 : 1) })
  return date
}

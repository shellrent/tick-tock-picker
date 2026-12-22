// The element being clicked stays in the document until its click has finished (GH-16): a
// menu that contains the picker and closes when it does not contain event.target would
// otherwise read a click on a redrawn calendar as an outside click.
const ATTRIBUTE = 'data-tick-tock-leaving'

/** Matches the redrawn nodes kept for the click: the picker must not read them as its view. */
export const LEAVING_SELECTOR = `[${ATTRIBUTE}]`

let clicked = null

const remember = event => {
  clicked = event.target
  // A microtask would run between one listener and the next of a real click.
  setTimeout(() => {
    clicked = null
  }, 0)
}

/** Remembers the target of each click before the listeners of the view may redraw it. */
export const trackClicks = (scope, nodes) => {
  for (const node of nodes) {
    scope.listenNative(node, 'click', remember, true)
  }
}

/** The clicked element, when it belongs to one of the nodes. */
export const clickedWithin = nodes => clicked && nodes.some(node => node?.contains(clicked)) ? clicked : null

/**
 * Puts back, hidden and after the new view, the redrawn fragment that holds the clicked
 * element in `place`. Returns the fragment, or null when the element is still in the tree
 * of the host.
 */
export const keepClicked = (target, host, place) => {
  const fragment = target.getRootNode()
  if (fragment.contains(host) || fragment.contains(place)) {
    return null
  }
  fragment.setAttribute(ATTRIBUTE, '')
  fragment.style.setProperty('display', 'none', 'important')
  // The old fields must not be submitted or validated together with the new ones.
  for (const field of fragment.querySelectorAll('input, select')) {
    field.disabled = true
  }
  place.append(fragment)
  return fragment
}

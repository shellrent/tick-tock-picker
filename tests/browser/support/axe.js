import AxeBuilder from '@axe-core/playwright'

// WCAG 2.2 AA rules made explicit (#23), so that rules disabled by default such as
// target-size run too, plus the axe best practices that the suites already enforced.
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']

/** The axe violations inside the given selectors (the picker host and its popup). */
export const axeViolations = async (page, ...selectors) => {
  let builder = new AxeBuilder({ page }).withTags(WCAG_TAGS)
  for (const selector of selectors) {
    builder = builder.include(selector)
  }
  return (await builder.analyze()).violations
}

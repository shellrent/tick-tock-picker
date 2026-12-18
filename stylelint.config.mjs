// Structural output invariants are also checked by tests/unit/styles.test.js.
export default {
  customSyntax: 'postcss-scss',
  rules: {
    'block-no-empty': true,
    'comment-no-empty': true,
    'declaration-block-no-duplicate-properties': [true, {
      ignore: ['consecutive-duplicates-with-different-syntaxes']
    }],
    'declaration-block-no-shorthand-property-overrides': true,
    'string-no-newline': true,
    'unit-no-unknown': true
  }
}

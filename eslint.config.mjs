import js from '@eslint/js'
import globals from 'globals'

export default [
  { ignores: ['dist/**', '.cache/**', '.npm/**', '**/.next/**', 'coverage/**', 'playwright-report/**', 'test-results/**', '.vitepress/dist/**', '.vitepress/cache/**'] },
  js.configs.recommended,
  {
    files: ['**/*.{js,mjs}'],
    languageOptions: { ecmaVersion: 'latest' },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }]
    }
  },
  {
    files: ['js/**/*.js', 'examples/**/*.js', 'tests/browser/**/*.js', 'tests/integrations/browser.spec.js', 'tests/site/**/*.js', '.vitepress/theme/**/*.js'],
    languageOptions: { globals: globals.browser }
  },
  {
    // Values never come from parsing strings with Date (#9): Date.parse and new Date('…')
    // depend on the engine and on the browser time zone.
    files: ['js/**/*.js'],
    rules: {
      'no-restricted-syntax': ['error',
        { selector: "CallExpression[callee.object.name='Date'][callee.property.name='parse']", message: 'Do not use Date.parse: parse with the shared parsers or PlainDate.' },
        { selector: "NewExpression[callee.name='Date'][arguments.0.type='TemplateLiteral']", message: 'Do not build a Date from a string: use PlainDate/createLocalDate.' },
        { selector: "NewExpression[callee.name='Date'][arguments.0.type='Literal'][arguments.0.raw=/^['\"]/]", message: 'Do not build a Date from a string: use PlainDate/createLocalDate.' }
      ]
    }
  },
  {
    files: ['build/**/*.mjs', '*.config.mjs', '.vitepress/*.mjs', 'tests/**/*.{js,mjs}'],
    languageOptions: { globals: globals.node }
  },
  {
    files: ['examples/**/*.jsx'],
    languageOptions: { globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: { 'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z]|^_', argsIgnorePattern: '^_' }] }
  }
]

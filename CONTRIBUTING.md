# Contributing

Thank you for helping to improve Tick Tock Picker. Bug reports, questions and pull
requests are welcome.

## Issues

- Search the [existing issues](https://github.com/shellrent/tick-tock-picker/issues)
  first.
- For a bug, give the version, the browser, the locale and the configuration, and a
  minimal reproducible case (a snippet or a link to an online sandbox). Say what you
  expected and what happened instead.
- To report a vulnerability, do not open a public issue: follow the
  [security policy](SECURITY.md).

## Development

You need Node.js 24 LTS (see `.nvmrc`) and npm.

```sh
npm ci
npm run dev        # demo page at http://127.0.0.1:5173/examples/
npm run lint
npm test
npm run test:browser   # needs: npx playwright install chromium
```

The [README](README.md#development) lists every command. The behavior of the
library is described by the contracts in [`docs/`](docs/), and the integrator's guide is
[`docs/usage.md`](docs/usage.md).

## Pull requests

1. Open an issue first for a new feature or a change of behavior, so the design can be
   agreed before the work starts.
2. Create a branch from `main` (`<type>/<issue number>-<description>`, for example
   `fix/42-week-number-rtl`) and keep the change focused on one topic.
3. Add or update the tests: a unit test for pure logic, a Playwright test for
   interaction, keyboard, forms and events. Run `npm run lint`, `npm test` and the
   browser suites relevant to the change.
4. Update the documentation when options, defaults, attributes, events, methods or
   exports change: the [usage guide](docs/usage.md) (its option tables are checked
   against the code), the relevant contract in `docs/` and, for a change visible to
   users, an entry under "Unreleased" in the [changelog](CHANGELOG.md).
5. Use [Conventional Commits](https://www.conventionalcommits.org/) for commit messages
   (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`) and write code, comments and
   documentation in English.
6. Do not commit `dist/`, `node_modules/` or reports: they are generated.

The CI runs lint, unit tests, the build, type and package checks and the browser
suites in Chromium, Firefox and WebKit on every pull request.

## License

By contributing, you agree that your contributions are licensed under the
[MIT License](LICENSE) of the project.

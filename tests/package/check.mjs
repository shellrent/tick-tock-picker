import assert from 'node:assert/strict'
import { access, copyFile, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import * as sass from 'sass'
import { withConsumer, run, root } from './consumer.mjs'

await withConsumer(async ({ directory, pack, metadata }) => {
  assert.equal(metadata.private, false)
  assert.equal(metadata.publishConfig.access, 'public')
  assert.equal(metadata.publishConfig.registry, undefined, 'The public npm registry is the default one')
  assert.equal(metadata.repository.url, 'git+https://github.com/shellrent/tick-tock-picker.git')
  assert.equal(metadata.sideEffects, undefined, 'The data API and the CSS have needed side effects')
  assert.ok(!pack.files.some(file => file.path === '.npmrc'))
  assert.ok(!pack.files.some(file => file.path === 'docs/ai-project-context.md'), 'Internal agent notes must not be packed')
  for (const required of ['README.md', 'LICENSE', 'CHANGELOG.md', 'docs/usage.md', 'dist/types/index.d.mts', 'dist/types/index.d.cts', 'dist/types/jquery.d.mts', 'dist/types/jquery.d.cts', 'scss/tick-tock-picker.scss']) {
    assert.ok(pack.files.some(file => file.path === required), `Missing ${required}`)
  }
  assert.ok(!pack.files.some(file => /^(node_modules|tests|build|js\/src)\//.test(file.path)))
  const installed = join(directory, 'node_modules/@shellrent/tick-tock-picker')
  const visit = async value => {
    if (typeof value === 'string') {
      if (!value.includes('*')) await access(join(installed, value))
    } else for (const child of Object.values(value)) await visit(child)
  }
  await visit(metadata.exports)
  for (const entry of ['', '/scss/tick-tock-picker.rtl.scss', '/scss/themes/bootstrap/bootstrap.scss', '/scss/themes/bootstrap/bootstrap.rtl.scss']) {
    const configurable = !entry.includes('.rtl.scss')
    const result = sass.compileString(`@use "pkg:@shellrent/tick-tock-picker${entry}"${configurable ? ' with ($primary: #125a42)' : ''};`, {
      importers: [new sass.NodePackageImporter(directory)]
    })
    assert.ok(result.css.includes('.tick-tock-calendar'))
    if (configurable) assert.ok(result.css.includes('var(--tick-tock-primary, #125a42)'))
  }
  for (const [file, module] of [['consumer.mjs', true], ['consumer.cjs', false]]) {
    await writeFile(join(directory, file), `
      ${module ? "import assert from 'node:assert/strict'; import * as api from '@shellrent/tick-tock-picker'; import * as adapter from '@shellrent/tick-tock-picker/jquery';" : "const assert = require('node:assert/strict'); const api = require('@shellrent/tick-tock-picker'); const adapter = require('@shellrent/tick-tock-picker/jquery');"}
      assert.equal(typeof window, 'undefined'); assert.equal(typeof document, 'undefined');
      assert.deepEqual(Object.keys(api).sort(), ['Calendar','DatePicker','DateRangePicker','PlainDate','PlainDateTime','PlainTime','TimePicker','TimeRangePicker','format','init','parse']);
      assert.deepEqual(Object.keys(adapter), ['registerJQueryPlugins']);
      // The utilities work on the server; init and the constructors need a browser (#24).
      assert.equal(api.format(api.parse('23/10/2026 17:45', 'd/m/Y H:i'), 'Y-m-d H:i:s'), '2026-10-23 17:45:00');
      assert.equal(api.format(new api.PlainTime(9, 5), 'h:i A'), '09:05 AM');
      assert.equal(String(api.PlainDate.from('2026-10-23').add({ days: 9 })), '2026-11-01');
      assert.ok(api.parse('2026-W43', 'o-\\\\WW') instanceof api.PlainDate);
      assert.throws(() => api.init(), /browser DOM/);
      for (const Component of [api.Calendar, api.DatePicker, api.DateRangePicker, api.TimePicker, api.TimeRangePicker]) {
        assert.equal(Component.VERSION, ${JSON.stringify(metadata.version)});
        assert.throws(() => new Component('#host'), /browser DOM/);
      }
      ${!module ? "assert.throws(() => require('@shellrent/tick-tock-picker/js/src/calendar.js'), {code:'ERR_PACKAGE_PATH_NOT_EXPORTED'});" : ''}
    `)
    await run(process.execPath, [file], directory)
  }
  for (const file of ['core.mts', 'core.cts']) await copyFile(join(root, 'tests/types', file), join(directory, file))
  await writeFile(join(directory, 'tsconfig.json'), JSON.stringify({
    compilerOptions: { strict: true, noEmit: true, noUncheckedSideEffectImports: true, module: 'NodeNext', moduleResolution: 'NodeNext', target: 'ES2022', types: [], lib: ['ES2022', 'DOM', 'DOM.Iterable'] },
    include: ['*.mts', '*.cts']
  }))
  await run(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', join(directory, 'tsconfig.json')], directory)
  // The core artifacts and the chunks they share with the adapter contain no jQuery code.
  const coreFiles = ['tick-tock-picker.js', 'tick-tock-picker.min.js', 'tick-tock-picker.bundle.js', 'tick-tock-picker.bundle.min.js',
    'tick-tock-picker.esm.mjs', 'tick-tock-picker.cjs', ...pack.files.map(file => file.path).filter(path => /^dist\/js\/chunks\/.*\.(mjs|cjs)$/.test(path)).map(path => path.slice('dist/js/'.length))]
  for (const file of coreFiles) {
    assert.ok(!/jquery/i.test(await readFile(join(installed, 'dist/js', file), 'utf8')), `jQuery code found in the core artifact ${file}`)
  }
  const source = await readFile(join(installed, 'dist/js/tick-tock-picker.bundle.js'), 'utf8')
  assert.ok(!source.includes('tickTockDatePicker'), 'The core must not register jQuery plugins')
  console.log('Package: installed tarball, ESM/CommonJS SSR imports, export boundaries and consumer types passed.')
})

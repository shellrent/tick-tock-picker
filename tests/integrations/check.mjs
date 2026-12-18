import { cp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { withConsumer, run, root } from '../package/consumer.mjs'

await withConsumer(async ({ directory }) => {
  for (const dependency of ['vite', 'jquery', 'alpinejs', 'next', 'react', 'react-dom']) {
    await symlink(join(root, 'node_modules', dependency), join(directory, 'node_modules', dependency), 'dir')
  }
  await cp(join(root, 'examples/integrations'), join(directory, 'examples'), { recursive: true })
  const vite = join(directory, 'vite.config.mjs')
  await writeFile(vite, `export default { base: '/vite/', build: { rollupOptions: { input: ['examples/vite/index.html', 'examples/alpine.html', 'examples/jquery.html'] } } }`)
  await run(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--config', vite], directory)
  const nextDirectory = join(directory, 'examples/next')
  await writeFile(join(nextDirectory, 'package.json'), JSON.stringify({ name: 'tick-tock-next-example', private: true }))
  // Serve only fresh production artifacts from the ignored cache directory.
  const output = join(root, '.cache/integrations')
  await run(process.execPath, [join(root, 'node_modules/next/dist/bin/next'), 'build', '--webpack', nextDirectory], directory, { NEXT_TELEMETRY_DISABLED: '1' })
  await rm(output, { recursive: true, force: true })
  await mkdir(output, { recursive: true })
  await cp(join(directory, 'dist'), join(output, 'vite'), { recursive: true })
  await cp(join(root, 'examples/integrations/vanilla.html'), join(output, 'vite/vanilla.html'))
  await cp(join(root, 'examples/integrations/vanilla.js'), join(output, 'vite/vanilla.js'))
  await cp(join(directory, 'node_modules/@shellrent/tick-tock-picker/dist'), join(output, 'dist'), { recursive: true })
  await cp(join(nextDirectory, 'out'), join(output, 'next'), { recursive: true })
  console.log('Integrations: production Vite, jQuery and Alpine bundles and Next.js static server rendering passed against the installed tarball.')
})

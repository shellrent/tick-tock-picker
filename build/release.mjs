// Publishes the archive verified by the `build` job of the release workflow to the
// public npm registry. Only release tags may publish: the tag must match `v<version>`
// of the package, prereleases go to the `next` dist-tag and stable versions to
// `latest`, and a version that already exists in the registry stops the job with a
// clear error instead of relying on the registry's rejection.
//
// By default the archive is staged (`npm stage publish`, authenticated by trusted
// publishing): it goes live only when a maintainer approves it on npmjs.com with 2FA.
// `--direct` publishes at once with `npm publish`, for the first version of the
// package, which a maintainer publishes by hand because trusted publishing can only be
// configured on a package that exists. With `--direct`, npm runs attached to the terminal
// to ask for the 2FA; `--otp=<code>` passes a code of an authenticator app instead.
import { execFile, spawn } from 'node:child_process'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const SEMVER = /^(?<core>\d+\.\d+\.\d+)(?:-(?<prerelease>[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/

/**
 * Checks a release tag against the package version and chooses the dist-tag.
 * @param {{ tag: string | undefined, version: string }} release
 * @returns {{ version: string, distTag: 'latest' | 'next' }}
 */
export function resolveRelease({ tag, version }) {
  if (!tag) {
    throw new Error('Publishing is only allowed from a release tag (no tag in RELEASE_TAG or GITHUB_REF_NAME).')
  }

  const match = SEMVER.exec(version)
  if (!match) {
    throw new Error(`package.json version "${version}" is not a valid semantic version.`)
  }

  if (tag !== `v${version}`) {
    throw new Error(`Tag "${tag}" does not match package.json version "${version}": expected "v${version}".`)
  }

  return { version, distTag: match.groups.prerelease ? 'next' : 'latest' }
}

/**
 * The release tag: `RELEASE_TAG` when set (manual publishing), otherwise the tag that
 * started the GitHub Actions workflow. A branch run has no tag.
 * @param {Record<string, string | undefined>} env
 * @returns {string | undefined}
 */
export function releaseTag(env) {
  if (env.RELEASE_TAG) {
    return env.RELEASE_TAG
  }

  return env.GITHUB_REF_TYPE === 'tag' ? env.GITHUB_REF_NAME : undefined
}

/**
 * The npm arguments that publish the archive: staged by default, direct on request.
 * @param {{ archive: string, distTag: string, direct?: boolean, dryRun?: boolean }} options
 * @returns {string[]}
 */
export function publishArguments({ archive, distTag, direct = false, dryRun = false, otp = null }) {
  return [
    ...(direct ? ['publish'] : ['stage', 'publish']),
    archive, '--tag', distTag, '--access', 'public', '--ignore-scripts',
    ...(otp ? [`--otp=${otp}`] : []),
    ...(dryRun ? ['--dry-run'] : [])
  ]
}

/**
 * Runs npm attached to the terminal: a manual publication needs the 2FA of the owner,
 * which npm asks for interactively (a link to open in the browser, or a code).
 */
const runInteractive = args => new Promise((resolve, reject) => {
  const child = spawn('npm', args, { stdio: 'inherit' })
  child.on('error', reject)
  child.on('exit', code => code === 0 ? resolve() : reject(new Error(`npm ${args[0]} exited with code ${code}.`)))
})

/**
 * Fails when the version is already in the registry.
 * @param {string[]} publishedVersions
 * @param {string} name
 * @param {string} version
 */
export function assertNotPublished(publishedVersions, name, version) {
  if (publishedVersions.includes(version)) {
    throw new Error(`${name}@${version} is already published. Bump the version with "npm version" and push a new tag.`)
  }
}

async function publishedVersions(name) {
  try {
    const { stdout } = await run('npm', ['view', name, 'versions', '--json'])
    const versions = JSON.parse(stdout || '[]')
    return Array.isArray(versions) ? versions : [versions]
  } catch (error) {
    // A package that has never been published answers 404.
    if (/E404|404 Not Found/.test(`${error.stdout}${error.stderr}`)) {
      return []
    }

    throw error
  }
}

async function main() {
  const root = join(fileURLToPath(import.meta.url), '../..')
  const metadata = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  const { version, distTag } = resolveRelease({ tag: releaseTag(process.env), version: metadata.version })

  const directory = join(root, '.cache/packages')
  const archives = (await readdir(directory)).filter(file => file.endsWith('.tgz'))
  const expected = `${metadata.name.replace(/^@/, '').replace('/', '-')}-${version}.tgz`
  if (archives.length !== 1 || archives[0] !== expected) {
    throw new Error(`Expected exactly the verified archive ${expected} in .cache/packages, found: ${archives.join(', ') || 'none'}.`)
  }

  assertNotPublished(await publishedVersions(metadata.name), metadata.name, version)

  // `--dry-run` runs every check and lets npm report the archive without uploading it.
  const dryRun = process.argv.includes('--dry-run')
  const direct = process.argv.includes('--direct')
  const otp = process.argv.find(argument => argument.startsWith('--otp='))?.slice('--otp='.length) || null
  const action = direct ? 'publish' : 'stage for approval'
  console.log(`${dryRun ? 'Dry run: would ' : ''}${action} ${metadata.name}@${version} with dist-tag "${distTag}".`)
  const args = publishArguments({ archive: join(directory, expected), distTag, direct, dryRun, otp })
  if (direct) {
    // The maintainer's terminal: npm can ask for the 2FA and wait for it.
    await runInteractive(args)
    return
  }
  const { stdout, stderr } = await run('npm', args)
  process.stdout.write(stdout)
  process.stderr.write(stderr)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await main()
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}

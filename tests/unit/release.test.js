import { describe, expect, it } from 'vitest'
import { assertNotPublished, publishArguments, releaseTag, resolveRelease } from '../../build/release.mjs'

describe('release tag checks', () => {
  it('publishes stable versions with the latest dist-tag', () => {
    expect(resolveRelease({ tag: 'v1.2.3', version: '1.2.3' })).toEqual({ version: '1.2.3', distTag: 'latest' })
  })

  it('publishes prereleases with the next dist-tag', () => {
    expect(resolveRelease({ tag: 'v0.1.0-rc.0', version: '0.1.0-rc.0' })).toEqual({ version: '0.1.0-rc.0', distTag: 'next' })
    expect(resolveRelease({ tag: 'v2.0.0-beta.1', version: '2.0.0-beta.1' }).distTag).toBe('next')
  })

  it('refuses to publish without a tag, as on a branch run', () => {
    expect(() => resolveRelease({ tag: undefined, version: '1.2.3' })).toThrow(/only allowed from a release tag/)
    expect(() => resolveRelease({ tag: '', version: '1.2.3' })).toThrow(/only allowed from a release tag/)
  })

  it('refuses a tag that does not match the package version', () => {
    expect(() => resolveRelease({ tag: 'v1.2.4', version: '1.2.3' })).toThrow('expected "v1.2.3"')
    expect(() => resolveRelease({ tag: '1.2.3', version: '1.2.3' })).toThrow('expected "v1.2.3"')
    expect(() => resolveRelease({ tag: 'v1.2.3-rc.0', version: '1.2.3' })).toThrow('expected "v1.2.3"')
  })

  it('refuses an invalid package version', () => {
    expect(() => resolveRelease({ tag: 'v1.2', version: '1.2' })).toThrow('not a valid semantic version')
  })

  it('stops when the version already exists in the registry', () => {
    expect(() => assertNotPublished(['0.1.0-rc.0', '0.1.0'], '@shellrent/tick-tock-picker', '0.1.0'))
      .toThrow('@shellrent/tick-tock-picker@0.1.0 is already published')
    expect(() => assertNotPublished(['0.1.0-rc.0'], '@shellrent/tick-tock-picker', '0.1.0')).not.toThrow()
    expect(() => assertNotPublished([], '@shellrent/tick-tock-picker', '0.1.0')).not.toThrow()
  })

  it('reads the tag of a GitHub Actions tag run, or RELEASE_TAG for a manual release', () => {
    expect(releaseTag({ GITHUB_REF_TYPE: 'tag', GITHUB_REF_NAME: 'v1.2.3' })).toBe('v1.2.3')
    expect(releaseTag({ GITHUB_REF_TYPE: 'branch', GITHUB_REF_NAME: 'main' })).toBeUndefined()
    expect(releaseTag({})).toBeUndefined()
    expect(releaseTag({ RELEASE_TAG: 'v0.1.0-rc.0', GITHUB_REF_TYPE: 'branch', GITHUB_REF_NAME: 'main' })).toBe('v0.1.0-rc.0')
  })

  it('stages the archive by default and publishes it directly only on request', () => {
    expect(publishArguments({ archive: 'a.tgz', distTag: 'next' }))
      .toEqual(['stage', 'publish', 'a.tgz', '--tag', 'next', '--access', 'public', '--ignore-scripts'])
    expect(publishArguments({ archive: 'a.tgz', distTag: 'latest', direct: true, dryRun: true }))
      .toEqual(['publish', 'a.tgz', '--tag', 'latest', '--access', 'public', '--ignore-scripts', '--dry-run'])
    expect(publishArguments({ archive: 'a.tgz', distTag: 'next', direct: true, otp: '123456' }))
      .toEqual(['publish', 'a.tgz', '--tag', 'next', '--access', 'public', '--ignore-scripts', '--otp=123456'])
  })
})

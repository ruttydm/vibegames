import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'

// This repository is public, so it can't use the shared CI policy action, which is private. These are the rules that matter here.
const folder = new URL('../.github/workflows/', import.meta.url)
const files = readdirSync(folder).filter(name => /\.ya?ml$/.test(name)).map(name => ({ name, text: readFileSync(new URL(name, folder), 'utf8') }))
const all = (text: string, key: string) => [...text.matchAll(new RegExp(`^[ \\t-]*["']?${key}["']?[ \\t]*:[ \\t]*(.*?)[ \\t]*$`, 'gm'))].map(([, value]) => value!)

test('every job runs on a Bowerbird runner, with a time limit', () => {
  expect(files.length).toBeGreaterThan(0)
  for (const { name, text } of files) {
    const runners = all(text, 'runs-on')
    expect(runners.length, name).toBeGreaterThan(0)
    for (const runner of runners) expect(runner, name).toMatch(/^bowerbird-ubuntu-24\.04(-[148]cpu)?$/)
    expect(all(text, 'timeout-minutes').length, name).toBeGreaterThanOrEqual(runners.length)
  }
})
test('actions and images are pinned, and no workflow has secrets', () => {
  for (const { name, text } of files) {
    for (const action of all(text, 'uses')) expect(action, name).toMatch(/^[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/)
    for (const image of all(text, 'image')) expect(image, name).toMatch(/@sha256:[0-9a-f]{64}$/)
    expect(text, name).not.toMatch(/\$\{\{[^}]*\bsecrets\b|pull_request_target|continue-on-error:\s*true/)
  }
})

import { spawnSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { listRepoPaths, listStagedPaths, readStagedText, REPO_ROOT } from './guards/repo-files'
import { findSecretsInText, isForbiddenSecretFile, isScannablePath, type SecretFinding } from './guards/secrets'

const MAX_SCAN_BYTES = 2 * 1024 * 1024

function readWorkingText(path: string): string | null {
  const abs = resolve(REPO_ROOT, path)
  try {
    const st = statSync(abs)
    if (!st.isFile() || st.size > MAX_SCAN_BYTES) return null
    const buf = readFileSync(abs)
    if (buf.includes(0)) return null
    return buf.toString('utf8')
  } catch {
    return null
  }
}

function runGitleaksIfInstalled(staged: boolean, stdinPayload?: string): boolean {
  const config = resolve(REPO_ROOT, '.gitleaks.toml')
  const args = staged
    ? ['protect', '--staged', '--no-banner', '--redact', '--config', config]
    : ['stdin', '--no-banner', '--redact', '--config', config]
  const res = spawnSync('gitleaks', args, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    input: staged ? undefined : (stdinPayload ?? ''),
    maxBuffer: 16 * 1024 * 1024
  })
  if (res.error) {
    if ((res.error as NodeJS.ErrnoException).code === 'ENOENT') return true
    process.stderr.write(`gitleaks error: ${res.error.message}\n`)
    return false
  }
  if (res.signal) {
    process.stderr.write(`gitleaks terminated by signal ${res.signal}\n`)
    return false
  }
  if (res.status === 0) return true
  process.stderr.write(`gitleaks failed:\n${res.stderr || res.stdout}\n`)
  return false
}

if (import.meta.main) {
  const staged = process.argv.includes('--staged')
  const paths = staged ? listStagedPaths() : listRepoPaths()
  const findings: SecretFinding[] = []
  const scannedChunks: string[] = []

  for (const path of paths) {
    if (!isScannablePath(path)) continue
    const text = staged ? readStagedText(path, MAX_SCAN_BYTES) : readWorkingText(path)
    if (text === null) {
      if (isForbiddenSecretFile(path)) findings.push({ file: path, line: 1, rule: 'tracked-env-file' })
      continue
    }
    findings.push(...findSecretsInText(path, text))
    if (!staged) scannedChunks.push(text)
  }

  const gitleaksOk = runGitleaksIfInstalled(staged, staged ? undefined : scannedChunks.join('\n'))

  if (findings.length > 0 || !gitleaksOk) {
    if (findings.length > 0) {
      process.stderr.write('Secret scan failed:\n')
      for (const f of findings) {
        process.stderr.write(`- ${f.file}:${f.line} matched ${f.rule} (this repository is public; never commit secrets).\n`)
      }
    }
    process.exit(1)
  }

  process.stdout.write(`Secret scan passed (${paths.length} ${staged ? 'staged' : 'repo'} files checked).\n`)
}

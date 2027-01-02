import { spawnSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import { extname, resolve } from 'node:path'
import { listRepoPaths, listStagedPaths, readStagedText, REPO_ROOT } from './guards/repo-files'
import { findSecretsInText, isForbiddenSecretFile, type SecretFinding } from './guards/secrets'

const TEXT_EXTS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.vue', '.css', '.scss', '.html',
  '.json', '.yml', '.yaml', '.toml', '.md', '.txt', '.sh', '.env', '.sql', '.rs', '.py', '.svg'
])
const MAX_SCAN_BYTES = 2 * 1024 * 1024

function isScannablePath(path: string): boolean {
  if (isForbiddenSecretFile(path)) return true
  const ext = extname(path).toLowerCase()
  if (TEXT_EXTS.has(ext)) return true
  const base = path.split('/').at(-1) ?? ''
  return base === 'Dockerfile' || base === 'Makefile' || base.startsWith('.env')
}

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

function runGitleaksIfInstalled(staged: boolean): boolean {
  const config = resolve(REPO_ROOT, '.gitleaks.toml')
  const args = staged
    ? ['protect', '--staged', '--no-banner', '--redact', '--config', config]
    : ['dir', '--no-banner', '--redact', '--config', config, '.']
  const res = spawnSync('gitleaks', args, { cwd: REPO_ROOT, encoding: 'utf8' })
  if (res.error && (res.error as NodeJS.ErrnoException).code === 'ENOENT') return true
  if (res.status === 0) return true
  process.stderr.write(`gitleaks failed:\n${res.stderr || res.stdout}\n`)
  return false
}

const staged = process.argv.includes('--staged')
const paths = staged ? listStagedPaths() : listRepoPaths()
const findings: SecretFinding[] = []

for (const path of paths) {
  if (!isScannablePath(path)) continue
  const text = staged ? readStagedText(path, MAX_SCAN_BYTES) : readWorkingText(path)
  if (text === null) {
    if (isForbiddenSecretFile(path)) findings.push({ file: path, line: 1, rule: 'tracked-env-file' })
    continue
  }
  findings.push(...findSecretsInText(path, text))
}

const gitleaksOk = runGitleaksIfInstalled(staged)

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

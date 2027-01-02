import { extname } from 'node:path'
import { lineAt } from './repo-files'

export interface SecretFinding {
  file: string
  line: number
  rule: string
}

const SECRET_RULES: ReadonlyArray<{ name: string, pattern: RegExp }> = [
  { name: 'private-key', pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/g },
  { name: 'aws-access-key', pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { name: 'github-token', pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{22,}\b/g },
  { name: 'anthropic-key', pattern: /\bsk-ant-(?:api\d{2}|admin\d{2})-[A-Za-z0-9_-]{20,}\b/g },
  { name: 'openai-key', pattern: /\bsk-(?:proj|svcacct)-[A-Za-z0-9_-]{20,}\b/g },
  { name: 'stripe-key', pattern: /\b(?:sk|rk)_(?:live|test)_[0-9a-zA-Z]{24,}\b/g },
  { name: 'slack-token', pattern: /\bxox[baprs]-[0-9a-zA-Z-]{10,}\b/g },
  { name: 'npm-token', pattern: /\bnpm_[A-Za-z0-9]{36}\b/g },
  { name: 'google-api-key', pattern: /\bAIza[0-9A-Za-z\-_]{35}\b/g },
  { name: 'remote-db-credential', pattern: /\bpostgres(?:ql)?:\/\/[^:@/\s'"`]+:(?!\$\{|%|\*)[^@/\s'"`]+@(?!(?:localhost|127\.0\.0\.1|\[::1\]|postgres|db)(?:[:/\s'"`,)]|$))[a-zA-Z0-9.-]+/gi }
]

const FORBIDDEN_ENV_FILE_RE = /(?:^|\/)\.env(?:\.(?!example$|sample$|template$).+)?$/i

const BINARY_EXTS = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.bmp', '.avif',
  '.wasm', '.woff', '.woff2', '.ttf', '.otf', '.eot',
  '.mp3', '.ogg', '.wav', '.flac', '.m4a', '.mp4', '.webm', '.mov',
  '.zip', '.gz', '.tar', '.tgz', '.bz2', '.xz', '.7z', '.pdf', '.bin', '.lockb', '.sqlite', '.db'
])

export function isForbiddenSecretFile(path: string): boolean {
  return FORBIDDEN_ENV_FILE_RE.test(path)
}

export function isScannablePath(path: string): boolean {
  if (isForbiddenSecretFile(path)) return true
  return !BINARY_EXTS.has(extname(path).toLowerCase())
}

export function findSecretsInText(path: string, text: string): SecretFinding[] {
  const findings: SecretFinding[] = []
  if (isForbiddenSecretFile(path)) {
    findings.push({ file: path, line: 1, rule: 'tracked-env-file' })
  }
  for (const { name, pattern } of SECRET_RULES) {
    pattern.lastIndex = 0
    for (const match of text.matchAll(pattern)) {
      findings.push({
        file: path,
        line: lineAt(text, match.index ?? 0),
        rule: name
      })
    }
  }
  return findings
}
